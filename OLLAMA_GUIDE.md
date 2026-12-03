# MediScan AI — Ollama Local GPU Setup & RTX 3050 Guide

This guide explains how to install, configure, and operate local LLM inference for MediScan AI using an NVIDIA RTX 3050 GPU (6 GB VRAM) on Windows.

---

## 1. Hardware Profile & Model Selection

During hardware detection, the host environment was verified:
- **GPU:** NVIDIA GeForce RTX 3050 Laptop GPU
- **Total Dedicated VRAM:** 6144 MiB (~6.0 GB)
- **Driver Version:** 581.83
- **CUDA Runtime:** 13.0

### Recommended Model: `llama3.2:3b-instruct-q4_K_M`

| Metric | `llama3.2:3b` (Recommended) | `llama3.1:8b` (Not Recommended) |
|---|---|---|
| **Quantization** | Q4_K_M | Q4_K_M |
| **Model Weights Size** | ~2.0 GB VRAM | ~4.7 GB VRAM |
| **KV Cache & Context (4k)** | ~0.9 GB VRAM | ~1.6 GB VRAM |
| **Total Memory Required** | **~2.9 GB VRAM** | **~6.3 GB VRAM (Exceeds 6GB!)** |
| **Headroom on RTX 3050** | **~3.1 GB Free (Smooth)** | **0 GB (Spills to CPU / OOM)** |
| **Inference Speed** | **45–60 tokens/sec** | **5–12 tokens/sec (CPU bottleneck)** |

---

## 2. Installing Ollama on Windows

### Option A: Via Windows Package Manager (PowerShell)
```powershell
winget install Ollama.Ollama
```

### Option B: Direct Installer
Download the Windows installer directly from the official website:
[https://ollama.com/download/windows](https://ollama.com/download/windows) and run `OllamaSetup.exe`.

---

## 3. Pulling and Running the Model

1. Open PowerShell and start Ollama:
   ```powershell
   ollama serve
   ```
2. In a second PowerShell window, pull the recommended 3B parameter model:
   ```powershell
   ollama pull llama3.2:3b
   ```
3. Test a quick prompt in the command line:
   ```powershell
   ollama run llama3.2:3b "Explain in 2 sentences what paracetamol does."
   ```

---

## 4. Verifying GPU Acceleration

To confirm that the model is loaded entirely in GPU VRAM (not system RAM / CPU):

```powershell
ollama ps
```

You should see output similar to:
```
NAME           ID              SIZE      PROCESSOR    UNTIL
llama3.2:3b    a80c4f17acd5    2.0 GB    100% GPU     4 minutes from now
```

Notice `100% GPU`. If it indicates `CPU` or partial GPU, ensure NVIDIA drivers and CUDA are detected by checking `nvidia-smi`.

---

## 5. Connecting Ollama to MediScan AI

1. Open your `.env` file (or set environment variables in your terminal):
   ```env
   AI_PROVIDER=ollama
   OLLAMA_BASE_URL=http://localhost:11434
   OLLAMA_MODEL=llama3.2:3b
   MAX_CONCURRENT_INFERENCE=1
   ```

2. Restart the FastAPI backend server:
   ```powershell
   cd backend
   .\venv\Scripts\Activate.ps1
   uvicorn backend.app.main:app --reload --port 8000
   ```

3. Open the frontend at [http://localhost:3000/assistant](http://localhost:3000/assistant) and send a query, or upload a prescription at [http://localhost:3000/prescriptions/new](http://localhost:3000/prescriptions/new). The backend will automatically route inference to your local GPU through Ollama.

---

## Prescription OCR Setup

Prescription text extraction uses Tesseract OCR; Ollama does not read prescription images in this application.
Install the Tesseract Windows application and the backend Python requirements:

```powershell
winget install --id UB-Mannheim.TesseractOCR
.\backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

If Tesseract is not on `PATH`, set `TESSERACT_CMD` in the project `.env` file to the full path of
`tesseract.exe` (commonly `C:\Program Files\Tesseract-OCR\tesseract.exe`), then restart the backend.
OCR suggests medicines when a name or a close text match is found in the supported catalog. Close matches
are labelled as possible matches and are never considered verified. A medicine and its directions must still
be confirmed with the prescribing doctor or pharmacist before use.

---

## 6. Safety & Concurrency Throttling

MediScan AI wraps all Ollama calls with:
1. **Concurrency Semaphore (`MAX_CONCURRENT_INFERENCE=1`):** Limits simultaneous inference requests to help avoid exhausting GPU memory.
2. **60-Second Request Timeout:** If a generation request hangs, the request fails gracefully and reverts to structured catalog data rather than blocking the worker thread.
3. **Emergency Interception:** Queries containing medical emergency triggers (e.g., severe chest pain, suicidal ideation, anaphylaxis) are intercepted before reaching the LLM and return urgent emergency hotline instructions.
