# AGENTS.md — Medical Dictionary from Medicine Box OCR (Project 14)

## Source of Truth
Always read `docs/spec_14.md` and `docs/plan_14.md` before making changes. Follow every architectural, security, and medical safety constraint strictly.

## Non-Negotiable Constraints
1. **Render 512 MB RAM Limit:** NEVER install or use `easyocr`, `torch`, `torchvision`, `paddleocr`, or Playwright. Use ONLY `tesseract-ocr` (`rus+eng`), `pytesseract`, and `opencv-python-headless`.
2. **Medical Safety Guardrails:**
   - NEVER add a `dosage` or personal treatment column/field to the database, API, or UI.
   - ALWAYS include the medical disclaimer in every drug API response and UI result card: *"Ushbu ma’lumot faqat umumiy tanishish uchun. Shifokor yoki farmatsevt maslahati o‘rnini bosmaydi."*
   - Enforce 3-tier confidence (`HIGH >= 85%`, `MEDIUM 60-84%`, `LOW < 60%`). Never return a guessed drug when confidence `< 60%`.
3. **Privacy & File Security:**
   - NEVER save uploaded images to disk or database. Process strictly in-memory (`bytes` / `numpy.frombuffer`).
   - Validate max file size (`5 MB`) and both MIME type + magic bytes (`JPEG`, `PNG`, `WEBP` only; reject `HEIC`, `PDF`, etc.).
4. **Database & Deployment:**
   - Support SQLite (`aiosqlite`) locally and PostgreSQL (`asyncpg`) in production (auto-convert `postgres://` or `postgresql://` to `postgresql+asyncpg://`).
   - Keep `backend/Dockerfile` lightweight (`python:3.12-slim` + `tesseract-ocr`, `tesseract-ocr-rus`, `tesseract-ocr-eng`).
5. **UI Language:** All user-facing UI labels, disclaimers, and messages must be in **Uzbek (Latin)**.

## Repository Structure
Maintain the exact required directory layout:
- `frontend/` (React 19, TypeScript strict, Vite 6, Tailwind CSS v4, shadcn/ui, TanStack Query v5)
- `backend/` (FastAPI Async, SQLAlchemy 2.0, Alembic, Pydantic v2, Loguru, SlowAPI)
- `ml/inference/` (`ocr_pipeline.py`) and `ml/eval/` (`evaluate_ocr.py`)
- `data/processed/drugs_catalog.json` (60–100 verified local + international drugs with source URL & `last_verified_at`)
- `database/` (`schema.sql`, `er_diagram.md`)
- `tests/` (minimum 8 `pytest-asyncio` functional tests)
- `docs/` (`spec_14.md`, `plan_14.md`)

## Verification Commands
Run these after completing each phase and fix all errors before finishing:
- Backend lint: `cd backend && ruff check .`
- Backend tests: `pytest tests/`
- ML evaluation: `python ml/eval/evaluate_ocr.py`
- Frontend build: `cd frontend && npm run build`