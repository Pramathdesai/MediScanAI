# MediScan AI — Intelligent Prescription Analyzer & Smart Healthcare Assistant

MediScan AI reads tablet-name text from handwritten and printed prescriptions for professional review. Its reference catalog uses the Kaggle India medicine dataset; it is not a clinically verified formulary and is not used to guess prescription names. Built with a FastAPI backend, an asynchronous OCR pipeline, and a responsive Next.js frontend with accessibility features for elderly and low-vision patients.

> [!IMPORTANT]
> **Mandatory Healthcare Prototype Disclaimer:** MediScan AI is an educational technology prototype and assistive decision-support research application. It is **not** a certified medical device (SaMD) and does **not** provide professional medical diagnosis, prescription advice, or treatment plans. Prescription OCR displays recognized text only; it does not identify medicines or provide dosages. OCR may misread text, so always compare it with the original and consult a licensed healthcare professional.

---

## Architecture Overview

```
                                      ┌────────────────────────────────────────────────┐
                                      │              Next.js 16 (App Router)           │
                                      │  - Responsive & High-Contrast Display         │
                                      │  - Patient & Doctor Role Workflows             │
                                      │  - Real-time Polling & OCR Progress Tracker    │
                                      └───────────────────────┬────────────────────────┘
                                                              │ HTTP / JSON
                                                              ▼
                                      ┌────────────────────────────────────────────────┐
                                      │               FastAPI API Gateway              │
                                      │  - Argon2id Auth & Short-lived JWTs            │
                                      │  - Refresh Session Rotation                    │
                                      │  - Magic Byte Validation (JPEG/PNG/WebP/PDF)   │
                                      └───────┬────────────────┬───────────────┬───────┘
                                              │                │               │
                         ┌────────────────────┘                │               └───────────────────┐
                         ▼                                     ▼                                   ▼
          ┌─────────────────────────────┐        ┌───────────────────────────┐       ┌───────────────────────────┐
          │   Async Pipeline Manager    │        │    Relational Database    │       │  Private Object Storage   │
          │  - Multi-pass Image Filters │        │  - SQLite (Dev/Testing)   │       │  - Encrypted File Store   │
          │  - Tesseract Engine / PyOCR │        │  - PostgreSQL (Cloud/Prod)│       │  - Controlled Auth Proxy  │
          │  - Bounded AI Worker Queue  │        │  - Full Alembic Migrations│       │  - Prevents Public Leaks  │
          └──────────────┬──────────────┘        └───────────────────────────┘       └───────────────────────────┘
                         │
                         ▼
          ┌─────────────────────────────┐
          │     Medical AI Engine       │
          │  - Strict Safety Policy     │
          │  - Emergency Interception   │
          │  - Ollama (RTX 3050 GPU)    │
          │    or Hosted LLM Fallback   │
          └─────────────────────────────┘
```

---

## Hardware Profile & LLM Recommendation

- **Tested GPU:** NVIDIA GeForce RTX 3050 Laptop GPU (6144 MiB / 6.0 GB Total VRAM).
- **Driver / CUDA:** Driver `581.83` / CUDA `13.0`.
- **Recommended Model:** `llama3.2:3b-instruct-q4_K_M`
  - Weight footprint: ~2.0 GB VRAM.
  - Context & KV cache: ~1.0 GB.
  - Headroom remaining: ~3.0 GB free VRAM (safe for multitasking and desktop display).
- **Out-of-the-Box Operation:** The backend ships with `AI_PROVIDER=mock` enabled by default, allowing 100% of workflows, authentication, async extraction jobs, and tests to function immediately without requiring GPU or Ollama installation. Setting `AI_PROVIDER=ollama` enables GPU acceleration automatically.
- **Prescription OCR:** Install the Tesseract OCR application and the backend Python requirements to read uploaded prescription images. For printed prescription tables, OCR uses the medicine column and quantity rows to display tablet names only; it does not search the medicine catalog or show dosage/composition. For unstructured prescriptions, only lines clearly labelled with a medicine form (such as `Tab.` or `Cap.`) are treated as medicine names. Unclear handwriting is left unclassified rather than guessed; verify every result against the original image.

## Medicine Reference Dataset

The backend imports the bundled `backend/data/medicine_dataset.zip` on first startup and uses it only for the medicine directory. It contains 256,476 entries from Kaggle's [Extensive A-Z Medicines Dataset of India](https://www.kaggle.com/datasets/riturajsingh2004/extensive-a-z-medicines-dataset-of-india), provided under the MIT license. The backend stores the source archive unchanged and imports it into the configured database in batches; later startups skip the import unless the archive changes. Set `MEDICINE_DATASET_ZIP` to use a different archive path.

Dataset prices are historical reference values, not live pharmacy quotes. Dataset-listed substitutes have not been clinically checked for equivalence. Dataset medicine records are explicitly marked as unverified and are not used to interpret prescriptions.

---

## Demo Accounts

The database comes pre-seeded with test accounts for immediate verification:

| Role | Email | Password | Details |
|---|---|---|---|
| **Patient** | `anil.kumar@example.com` | `Patient@123` | Anil Kumar (Age 68), Active prescriptions & reminders |
| **Doctor** | `dr.patel@mediscan.ai` | `Doctor@123` | Dr. Rahul Patel (Reg #MCI-2018-98421), Verified practitioner |

---

## Quickstart Guide (Windows PowerShell)

### Prerequisites
- Node.js 20+ and npm installed
- Python 3.11+ (Python 3.14 supported)
- Windows PowerShell

### 1. Backend Setup

Open a PowerShell terminal in the repository root:

```powershell
# 1. Navigate to the backend directory and activate the virtual environment
cd backend
.\venv\Scripts\Activate.ps1

# (Optional: If creating a fresh virtual environment)
# python -m venv venv
# .\venv\Scripts\Activate.ps1
# pip install -r requirements.txt

# 2. Run database migrations to apply the initial schema
alembic upgrade head

# 3. Seed demo accounts and import the bundled medicine dataset
python scripts/seed.py

# 4. Start the FastAPI development server (also imports the dataset on first startup)
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

The backend API will be available at [http://127.0.0.1:8000](http://127.0.0.1:8000).
Interactive Swagger API documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Frontend Setup

Open a second PowerShell terminal in the repository root:

```powershell
# 1. Install frontend dependencies (if not already installed)
npm install

# 2. Run the Next.js development server (the backend is already running above)
npm run dev:frontend
```

The frontend application will be available at [http://localhost:3000](http://localhost:3000).
The frontend calls the backend through the same-origin `/api/v1` route, which Next.js rewrites to `http://127.0.0.1:8000` by default. To start both servers together instead, use `npm run dev` from the repository root and do not start a separate backend process.

---

## Running Automated Backend Tests

The test suite validates authentication, security policies, token rotation, prescription uploads, verbatim OCR text display, dataset import, AI safety interceptors, dosage schedules, adherence streaks, and doctor review auditing.

```powershell
# From the repository root with the backend venv:
.\backend\venv\Scripts\pytest.exe backend/tests -v
```

---

## Verifying Next.js Production Build

To verify that all TypeScript types, App Router layouts, and dynamic route parameters compile cleanly:

```powershell
npm run build
```

---

## Docker Compose Deployment

For containerized evaluation with PostgreSQL 16:

```powershell
# Build and spin up PostgreSQL, FastAPI backend, and Next.js frontend
docker compose up --build
```

---

## Comprehensive Technical Documentation

- **Cloud Deployment & Production Architecture:** [`DEPLOYMENT.md`](file:///c:/Users/Darsh/OneDrive/Pictures/Desktop/Sem-5sgp/DEPLOYMENT.md)
- **Local Ollama & RTX 3050 GPU Acceleration:** [`OLLAMA_GUIDE.md`](file:///c:/Users/Darsh/OneDrive/Pictures/Desktop/Sem-5sgp/OLLAMA_GUIDE.md)
- **Database Backup, Recovery & Maintenance:** [`BACKUP_AND_RECOVERY.md`](file:///c:/Users/Darsh/OneDrive/Pictures/Desktop/Sem-5sgp/BACKUP_AND_RECOVERY.md)
