import os
import uuid
import io
from typing import Tuple, Optional
from PIL import Image
from fastapi import HTTPException, UploadFile, status
from backend.app.core.config import settings

# Supported magic bytes
MAGIC_NUMBERS = {
    b"\xff\xd8\xff": "image/jpeg",
    b"\x89PNG\r\n\x1a\n": "image/png",
    b"RIFF": "image/webp",
    b"%PDF": "application/pdf",
}


class StorageService:
    def __init__(self, upload_dir: str = settings.UPLOAD_DIR):
        self.upload_dir = upload_dir
        self.prescription_dir = os.path.join(upload_dir, "prescriptions")
        os.makedirs(self.prescription_dir, exist_ok=True)

    def validate_file(self, file_bytes: bytes, filename: str, content_type: Optional[str]) -> Tuple[str, str]:
        """
        Validate file content, check size limits, and verify magic header bytes.
        Returns: (safe_filename, detected_mime_type)
        """
        if len(file_bytes) > settings.MAX_UPLOAD_SIZE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_BYTES // (1024 * 1024)} MB."
            )

        # Detect mime type from header bytes
        detected_mime = None
        for magic, mime in MAGIC_NUMBERS.items():
            if file_bytes.startswith(magic):
                detected_mime = mime
                break

        if not detected_mime:
            # Check for webp after RIFF
            if len(file_bytes) >= 12 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WEBP":
                detected_mime = "image/webp"

        if not detected_mime or detected_mime not in settings.ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid file type. Only JPEG, PNG, WebP and PDF prescription documents are accepted."
            )

        # If it's an image, validate image decoding and reasonable dimensions
        if detected_mime.startswith("image/"):
            try:
                img = Image.open(io.BytesIO(file_bytes))
                img.verify()
                # Re-open for dimensions check since verify() closes image
                img = Image.open(io.BytesIO(file_bytes))
                width, height = img.size
                if width > 8000 or height > 8000:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Image dimensions exceed maximum allowed resolution (8000x8000)."
                    )
            except Exception as e:
                if isinstance(e, HTTPException):
                    raise e
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Malformed or corrupt image file."
                )

        # Generate non-colliding safe storage key
        ext = os.path.splitext(filename)[1].lower()
        if not ext:
            ext = ".jpg" if detected_mime == "image/jpeg" else ".png"
        safe_key = f"{uuid.uuid4().hex}{ext}"
        return safe_key, detected_mime

    async def save_prescription_file(self, file: UploadFile) -> Tuple[str, str, int, str]:
        """
        Reads, validates, and stores a prescription file privately.
        Returns: (storage_key, original_filename, file_size, mime_type)
        """
        file_bytes = await file.read()
        safe_key, mime_type = self.validate_file(file_bytes, file.filename or "prescription.jpg", file.content_type)
        
        file_path = os.path.join(self.prescription_dir, safe_key)
        with open(file_path, "wb") as f:
            f.write(file_bytes)

        return safe_key, file.filename or "prescription.jpg", len(file_bytes), mime_type

    def save_bytes(self, file_bytes: bytes, original_filename: str) -> Tuple[str, str, int, str]:
        safe_key, mime_type = self.validate_file(file_bytes, original_filename, None)
        file_path = os.path.join(self.prescription_dir, safe_key)
        with open(file_path, "wb") as f:
            f.write(file_bytes)
        return safe_key, original_filename, len(file_bytes), mime_type

    def get_file_path(self, storage_key: str) -> Optional[str]:
        # Path traversal guard
        safe_filename = os.path.basename(storage_key)
        file_path = os.path.join(self.prescription_dir, safe_filename)
        if os.path.exists(file_path):
            return file_path
        return None

    def read_file(self, storage_key: str) -> Optional[bytes]:
        path = self.get_file_path(storage_key)
        if path and os.path.exists(path):
            with open(path, "rb") as f:
                return f.read()
        return None


storage_service = StorageService()
