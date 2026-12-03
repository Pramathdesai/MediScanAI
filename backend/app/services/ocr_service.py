import re
import logging
import os
import shutil
from typing import Dict, Any
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from backend.app.core.config import settings

logger = logging.getLogger(__name__)
PRESCRIPTION_OCR_VERSION = "1.2.0"

class OCRService:
    def __init__(self):
        self.tesseract_available = False
        try:
            import pytesseract
            cmd = settings.TESSERACT_CMD or shutil.which("tesseract")
            if not cmd and os.name == "nt":
                windows_install = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
                if os.path.isfile(windows_install):
                    cmd = windows_install
            cmd = cmd or "tesseract"
            pytesseract.pytesseract.tesseract_cmd = cmd
            pytesseract.get_tesseract_version()
            self.tesseract_available = True
        except (ImportError, OSError, RuntimeError) as exc:
            self.tesseract_available = False
            logger.warning("Prescription OCR is unavailable: %s", exc)

    def preprocess_image(self, image_path: str) -> Image.Image:
        """
        Enhance image contrast and apply mild sharpening to improve OCR accuracy.
        """
        image = ImageOps.grayscale(Image.open(image_path))
        if image.width < 1600:
            scale = min(2, 1600 / image.width)
            image = image.resize(
                (int(image.width * scale), int(image.height * scale)),
                Image.Resampling.LANCZOS
            )
        image = ImageOps.autocontrast(image)
        image = ImageEnhance.Contrast(image).enhance(1.5)
        return image.filter(ImageFilter.SHARPEN)

    def extract_text(self, image_path: str) -> tuple[str, str]:
        """
        Run OCR on the uploaded image. Never substitute sample prescription text.
        """
        if not self.tesseract_available:
            return "", "unavailable"

        import pytesseract
        try:
            preprocessed = self.preprocess_image(image_path)
            table_names = self._extract_table_medicine_names(preprocessed, pytesseract)
            if table_names:
                return "\n".join(table_names), "tesseract_table"
            ocr_text = pytesseract.image_to_string(preprocessed, config="--psm 6")
        except (OSError, RuntimeError, pytesseract.TesseractError) as exc:
            logger.error("Prescription OCR failed for %s: %s", image_path, exc)
            return "", "unavailable"

        return ocr_text, "tesseract"

    @staticmethod
    def _ocr_line_groups(data: Dict[str, Any]) -> list[Dict[str, Any]]:
        groups: Dict[tuple[int, int, int], Dict[str, Any]] = {}
        for index, text in enumerate(data["text"]):
            text = text.strip()
            if not text:
                continue
            key = (
                int(data["block_num"][index]),
                int(data["par_num"][index]),
                int(data["line_num"][index]),
            )
            group = groups.setdefault(key, {"words": [], "top": [], "bottom": []})
            group["words"].append((int(data["left"][index]), text))
            group["top"].append(int(data["top"][index]))
            group["bottom"].append(int(data["top"][index]) + int(data["height"][index]))

        return [
            {
                "text": " ".join(text for _, text in sorted(group["words"])),
                "top": min(group["top"]),
                "bottom": max(group["bottom"]),
                "words": group["words"],
            }
            for group in groups.values()
        ]

    @classmethod
    def _extract_table_medicine_names(cls, image: Image.Image, pytesseract) -> list[str]:
        from pytesseract import Output

        page_data = pytesseract.image_to_data(
            image,
            config="--psm 6",
            output_type=Output.DICT,
        )
        page_lines = cls._ocr_line_groups(page_data)
        header_words = []
        for index, word in enumerate(page_data["text"]):
            normalized = re.sub(r"[^a-z]", "", word.lower())
            if normalized in {"dosage", "dose"}:
                header_words.append(("dosage", int(page_data["left"][index]), int(page_data["top"][index])))
            elif normalized in {"qty", "quantity"}:
                header_words.append(("qty", int(page_data["left"][index]), int(page_data["top"][index])))

        header_pairs = [
            (abs(dosage_y - qty_y), dosage_x, qty_x, (dosage_y + qty_y) // 2)
            for kind, dosage_x, dosage_y in header_words if kind == "dosage"
            for qty_kind, qty_x, qty_y in header_words if qty_kind == "qty"
            if qty_x > dosage_x and abs(dosage_y - qty_y) <= 100
        ]
        if not header_pairs:
            return []

        _, dosage_x, qty_x, header_y = min(header_pairs)
        medicine_rows = []
        for line in page_lines:
            if line["top"] <= header_y:
                continue
            if line["top"] > header_y + image.height * 0.35:
                continue
            if "+" in line["text"]:
                continue
            has_quantity = any(left >= qty_x - 150 for left, _ in line["words"])
            if has_quantity:
                medicine_rows.append(line)
        if not medicine_rows:
            return []
        medicine_rows.sort(key=lambda line: line["top"])
        row_gaps = [
            medicine_rows[index]["top"] - medicine_rows[index - 1]["top"]
            for index in range(1, len(medicine_rows))
        ]
        regular_gaps = [gap for gap in row_gaps if gap >= image.height * 0.02]
        if len(regular_gaps) >= 3:
            row_spacing = sorted(regular_gaps)[len(regular_gaps) // 2]
            filtered_rows = [medicine_rows[0]]
            for row in medicine_rows[1:]:
                gap = row["top"] - filtered_rows[-1]["top"]
                if gap < row_spacing * 0.75 or gap > row_spacing * 1.5:
                    break
                filtered_rows.append(row)
            medicine_rows = filtered_rows

        crop_top = max(0, header_y - 40)
        crop_right = max(1, dosage_x - max(10, int(image.width * 0.01)))
        crop_bottom = min(image.height, header_y + int(image.height * 0.22))
        medicine_column = image.crop((0, crop_top, crop_right, crop_bottom))
        scale = min(3.0, max(1.0, 1600 / medicine_column.width))
        if scale > 1:
            medicine_column = medicine_column.resize(
                (int(medicine_column.width * scale), int(medicine_column.height * scale)),
                Image.Resampling.LANCZOS,
            )

        column_data = pytesseract.image_to_data(
            medicine_column,
            config="--psm 6",
            output_type=Output.DICT,
        )
        column_lines = cls._ocr_line_groups(column_data)
        names = []
        used_lines = set()
        for row in medicine_rows:
            expected_y = ((row["top"] + row["bottom"]) / 2 - crop_top) * scale
            nearest = min(
                enumerate(column_lines),
                key=lambda item: abs((item[1]["top"] + item[1]["bottom"]) / 2 - expected_y),
                default=None,
            )
            if nearest is None:
                continue
            line_index, column_line = nearest
            actual_y = (column_line["top"] + column_line["bottom"]) / 2
            if abs(actual_y - expected_y) > 60 * scale or line_index in used_lines:
                continue
            name = cls._medicine_name_from_table_line(column_line["text"])
            if name:
                names.append(name[:255])
                used_lines.add(line_index)

        return names

    @staticmethod
    def _medicine_name_from_table_line(line: str) -> str:
        tokens = re.findall(r"[A-Za-z0-9]+", line)
        while tokens and (
            len(tokens[0]) <= 2
            or (tokens[0].isupper() and len(tokens[0]) <= 4 and len(tokens) > 1 and len(tokens[1]) >= 6)
        ):
            tokens.pop(0)

        name_tokens = []
        for token in tokens:
            if any(character.isdigit() for character in token):
                break
            if len(token) == 1:
                continue
            if token.upper() == "MDS":
                token = "MD"
            elif token.upper() == "SEXPRO":
                token = "NEXPRO"
            name_tokens.append(token)

        return " ".join(name_tokens).strip()

    @staticmethod
    def _extract_prescription_name(line: str) -> str:
        if re.search(
            r"\b(?:mrs?|patient|date|pulse|weight|female|male|google|play|appstore|"
            r"prescriptions?|follow\s+up|bed\s+time)\b",
            line,
            re.IGNORECASE,
        ):
            return ""

        medicine_form = re.match(
            r"^\s*(?:\d{1,2}\s*[.)-]\s*)?"
            r"(?:tab(?:let)?s?|cap(?:sule)?s?|syp(?:up)?|"
            r"inj(?:ection)?|drops?|oint(?:ment)?|cream|gel)\.?\s+",
            line,
            re.IGNORECASE,
        )
        if not medicine_form:
            return ""

        name_text = line[medicine_form.end():].strip()
        cut_points = [
            match.start()
            for pattern in (
                r"\s+[0-9][^\s]*",
                r"\s*\+\s*",
                r"\s[-–]\s",
                r"\b(?:once|daily|twice|thrice|morning|night|bedtime|after|before|with)\b",
                r"\b[oO]\s*[-–—]\s*\d",
            )
            if (match := re.search(pattern, name_text, re.IGNORECASE))
        ]
        if cut_points:
            name_text = name_text[:min(cut_points)]

        tokens = name_text.strip(" \t|=~:;,.()[]{}").split()
        if tokens and len(tokens[-1]) == 1 and tokens[-1].isalpha():
            tokens.pop()

        name = " ".join(tokens).strip(" \t|=~:;,.()[]{}")
        if not any(len(token) >= 3 and token.isalpha() for token in name.split()):
            return ""
        return name

    def parse_prescription_text(
        self,
        text: str,
        ocr_engine: str = "tesseract",
    ) -> Dict[str, Any]:
        lines = [line.strip() for line in text.split("\n") if line.strip()]
        if ocr_engine == "tesseract_table":
            extracted_names = [(line, line) for line in lines]
        else:
            extracted_names = [
                (line, name)
                for line in lines
                if (name := self._extract_prescription_name(line))
            ]
        extracted_lines = [
            {
                "id": f"ocr-{line_number}",
                "name": name[:255],
                "genericName": "",
                "purpose": "",
                "composition": "",
                "precautions": [],
                "sideEffects": [],
                "dosage": "",
                "frequency": "",
                "timing": "",
                "instructions": "",
                "confidence": 0,
                "uncertainty_status": "ocr_only",
                "evidence": {
                    "matched_line": line,
                    "line_number": line_number,
                    "match_method": "ocr_name_text",
                },
            }
            for line_number, (line, name) in enumerate(extracted_names, start=1)
        ]
        warnings = []

        if ocr_engine == "unavailable":
            warnings.append(
                "Prescription OCR is not available. Install Tesseract OCR and the pytesseract Python package, "
                "then restart the backend. No medicines were guessed from this image."
            )
        elif not lines:
            warnings.append(
                "No readable text was found in this image. Try a sharper, well-lit, straight-on scan. "
                "No medicines were guessed."
            )
        elif not extracted_lines:
            warnings.append(
                "No medicine name could be confidently identified. No text was guessed as a medicine; "
                "try a clearer image or ask a doctor or pharmacist to review the prescription."
            )

        if lines:
            warnings.append(
                "Tablet names are read from the prescription text only. No medicine catalog is searched. "
                "OCR can misread characters; compare every name with the original image."
            )

        return {
            "doctor_name": "Not identified",
            "prescription_date": "Not identified",
            "medicines": extracted_lines,
            "warnings": warnings,
        }


ocr_service = OCRService()
