# MediScan AI — Cloud Deployment & Production Engineering Guide

This guide details the architectural requirements, infrastructure configuration, security measures, and deployment procedures for running MediScan AI in a production cloud environment.

---

## 1. Production Architecture Overview

```
                                          Internet / Patients & Doctors
                                                        │
                                                        ▼
                                       ┌──────────────────────────────────┐
                                       │   Cloudflare / Edge CDN (TLS)    │
                                       │  - DDoS Protection & SSL Term.   │
                                       │  - WAF & Rate Limiting (100 req) │
                                       └────────────────┬─────────────────┘
                                                        │
                                                        ▼
                                       ┌──────────────────────────────────┐
                                       │     NGINX / Caddy Reverse Proxy  │
                                       │  - Strict Security Headers       │
                                       │  - Compression & Request Routing │
                                       └───────┬──────────────────┬───────┘
                                               │                  │
                         /api/v1/*, /health/*  │                  │  /* (SSR & Static)
                                               ▼                  ▼
                                     ┌──────────────────┐   ┌──────────────────┐
                                     │ FastAPI Backend  │   │ Next.js Frontend │
                                     │ (Uvicorn Workers)│   │ (Node.js SSR)    │
                                     └────────┬─────────┘   └──────────────────┘
                                              │
                 ┌────────────────────────────┼────────────────────────────┐
                 ▼                            ▼                            ▼
      ┌──────────────────────┐   ┌─────────────────────────┐   ┌──────────────────────┐
      │ Managed PostgreSQL   │   │ Private Object Store    │   │ AI Inference Node    │
      │ (AWS RDS / Supabase) │   │ (AWS S3 / Cloudflare R2)│   │ (GPU Host or Hosted) │
      │ - Automated Backups  │   │ - Server-Side Encryption│   │ - Semaphore Throttled│
      │ - Connection Pooling │   │ - Signed URLs / Proxy   │   │ - Emergency Policy   │
      └──────────────────────┘   └─────────────────────────┘   └──────────────────────┘
```

---

## 2. Infrastructure Prerequisites

| Component | Minimum Specification | Recommended Production Spec |
|---|---|---|
| **API Backend** | 2 vCPU, 4 GB RAM | 4 vCPU, 8 GB RAM (Auto-scaling 2–8 instances) |
| **Frontend SSR** | 1 vCPU, 2 GB RAM | 2 vCPU, 4 GB RAM (or Vercel Edge / Serverless) |
| **Database** | PostgreSQL 15+, 2 vCPU, 4 GB RAM | AWS RDS PostgreSQL 16 Multi-AZ with read replica |
| **Object Store** | 50 GB S3-compatible | AWS S3 / Cloudflare R2 with lifecycle transitions |
| **AI Inference** | CPU fallback / Hosted API | Dedicated GPU instance (NVIDIA T4 / A10G / RTX 3050+) |

---

## 3. Production Environment Configuration

Create a secure `.env` file on your production host (or inject via Kubernetes Secrets / AWS Secrets Manager):

```env
# Core Settings
ENVIRONMENT=production
DEBUG=false
PORT=8000

# PostgreSQL Connection (Use connection pooling URL)
DATABASE_URL=postgresql+psycopg://mediscan_admin:STRONG_GENERATED_PASSWORD@db-cluster.internal:5432/mediscan_production?sslmode=require

# Authentication Security (Generate with: openssl rand -hex 32)
JWT_SECRET_KEY=b7e289c4d9a101f3e82845c2fa12984ef23b093a105943de0429f621a50c82de
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30

# CORS Allowed Origins
CORS_ORIGINS=["https://app.mediscan.ai","https://doctor.mediscan.ai"]

# Private Object Storage
STORAGE_BACKEND=s3
S3_BUCKET_NAME=mediscan-prod-prescriptions-private
S3_REGION=ap-south-1
AWS_ACCESS_KEY_ID=AKIA...PROD_STORAGE_USER
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY

# AI Inference Pipeline
AI_PROVIDER=hosted
HOSTED_AI_API_URL=https://api.openai.com/v1/chat/completions
HOSTED_AI_API_KEY=sk-proj-prod-inference-key-here
HOSTED_AI_MODEL=gpt-4o-mini
MAX_CONCURRENT_AI_JOBS=4
```

---

## 4. Step-by-Step Deployment Procedure

### Step 1: Database Provisioning & Migration

1. Provision a managed PostgreSQL instance with TLS required (`sslmode=require`).
2. Run database migrations from an administrative migration container:
   ```bash
   alembic upgrade head
   ```
3. Verify that all 16 tables exist:
   ```sql
   \dt
   -- users, refresh_sessions, patient_profiles, doctor_profiles,
   -- prescriptions, prescription_analyses, prescription_medicines,
   -- medicines, medicine_prices, medicine_alternatives,
   -- medication_reminders, medication_dose_events, doctor_verifications,
   -- patient_consents, audit_events, processing_jobs
   ```

### Step 2: Object Storage Bucket Setup

1. Create a dedicated private bucket:
   ```bash
   aws s3 mb s3://mediscan-prod-prescriptions-private --region ap-south-1
   ```
2. Enable Default Server-Side Encryption (SSE-S3 or AWS KMS):
   ```bash
   aws s3api put-bucket-encryption \
     --bucket mediscan-prod-prescriptions-private \
     --server-side-encryption-configuration '{"Rules": [{"ApplyServerSideEncryptionByDefault": {"SSEAlgorithm": "AES256"}}]}'
   ```
3. Block ALL public access on the bucket:
   ```bash
   aws s3api put-public-access-block \
     --bucket mediscan-prod-prescriptions-private \
     --public-access-block-configuration "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
   ```

### Step 3: Backend Container Deployment

Run the backend container with non-root security contexts:

```bash
docker run -d \
  --name mediscan-backend \
  --restart always \
  --user 1001:1001 \
  --read-only \
  --tmpfs /tmp \
  --env-file .env.production \
  -p 8000:8000 \
  mediscan-ai-backend:latest
```

### Step 4: NGINX Reverse Proxy & SSL Configuration

```nginx
# /etc/nginx/sites-available/mediscan.conf

server {
    listen 80;
    server_name app.mediscan.ai api.mediscan.ai;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name app.mediscan.ai;

    ssl_certificate /etc/letsencrypt/live/app.mediscan.ai/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.mediscan.ai/privkey.pem;

    # Security Headers
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://images.unsplash.com; connect-src 'self' https://api.mediscan.ai;" always;

    # Frontend SSR Application
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # API Proxy
    location /api/ {
        proxy_pass http://127.0.0.1:8000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        client_max_body_size 12M;
    }

    # Health Check
    location /health/ {
        proxy_pass http://127.0.0.1:8000/health/;
    }
}
```

---

## 5. Security & Compliance Checklist

- [x] **Argon2id Password Hashing:** 64 MB memory cost, 3 iterations, 4 parallel lanes.
- [x] **Token Rotation:** Cryptographically random refresh tokens rotated on every renewal; revoked tokens rejected immediately.
- [x] **Magic Byte Validation:** File uploads inspected at header level (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF...WEBP`, PDF `%PDF`).
- [x] **Private Prescription Delivery:** Original prescription images never made publicly readable; accessed strictly via authenticated endpoints.
- [x] **Audit Logging:** Every doctor verification decision, field correction, and user authentication attempt is recorded in the `audit_events` ledger.
- [x] **Healthcare Disclaimer:** UI displays permanent prototype safety notices preventing misrepresentation as a certified medical device.
- [x] **Emergency Interception:** Prompt and query interceptors recognize life-threatening keywords (chest pain, anaphylaxis, overdose) and direct users to call emergency services.
