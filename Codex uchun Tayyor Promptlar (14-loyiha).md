# Codex uchun bosqichma-bosqich promptlar (14-loyiha)

> **Ishlatish tartibi:** Loyiha papkasiga `AGENTS.md`, `docs/spec_14.md` va `docs/plan_14.md` fayllarini joylashtiring. Keyin Codex'ga quyidagi promptlarni ketma-ket (1-dan 5-gacha) bering. Har bir bosqich tugagach natijani tekshirib, keyingisiga o‘ting.

---

### 1-prompt: Loyiha strukturasi, Docker, DB va Backend poydevori (1–2-bosqichlar)
```text
Read AGENTS.md, docs/spec_14.md, and docs/plan_14.md carefully.
Execute Phase 1 and Phase 2 of docs/plan_14.md:
1. Create the full required directory structure, .gitignore, .env.example, backend/Dockerfile (with tesseract-ocr, tesseract-ocr-rus, tesseract-ocr-eng), render.yaml, frontend/vercel.json, docker-compose.yml, and .github/workflows/ci.yml.
2. Create database/schema.sql and database/er_diagram.md (strictly NO dosage column).
3. Build the FastAPI async backend foundation (config, database with aiosqlite/asyncpg conversion, security with 5MB + MIME/magic-bytes validation, Loguru logging, standard error handler, SQLAlchemy 2.0 models, Alembic setup, and Pydantic v2 schemas with mandatory medical disclaimer).
Run `ruff check` and verify the backend starts cleanly.
```

---

### 2-prompt: 60+ dorilik baza, OpenFDA fallback va ML OCR Pipeline (3–4-bosqichlar)
```text
Now execute Phase 3 and Phase 4 of docs/plan_14.md:
1. Create data/processed/drugs_catalog.json with at least 60 common Uzbekistan/CIS & international drugs (Trimol, Sitramon, Nimesil, Analgin, Paratsetamol, Ibuprofen, Nurofen, Amoksitsillin, Noshpa, Loratadin, etc.) including Uzbek/Russian/Latin alt_names, INN active_ingredient, pharmacological_group, general_indications, contraindications_summary, storage_conditions, source_name, source_url, and last_verified_at.
2. Implement backend/app/services/openfda_client.py as a safe fallback with 5s timeout.
3. Implement ml/inference/ocr_pipeline.py (OpenCV CLAHE/bilateralFilter/adaptiveThreshold, orientation check, pytesseract rus+eng with bounding-box height priority, stop-word regex filter, Cyrillic<->Latin transliteration, RapidFuzz Brand+INN matching, and 3-tier confidence: HIGH >= 85%, MEDIUM 60-84%, LOW < 60%).
4. Implement ml/eval/evaluate_ocr.py to measure Top-1 and Top-3 accuracy on synthetic/test drug box samples.
5. Implement all /api/v1 endpoints (health, ocr/scan in-memory only, ocr/confirm, drugs, drugs/{id}, drugs/seed, history) with SlowAPI rate limiting.
Verify with `ruff check` and test `/api/v1/health` and `/api/v1/drugs/seed`.
```

---

### 3-prompt: Mobil-birinchi Frontend UI/UX (5-bosqich)
```text
Now execute Phase 5 of docs/plan_14.md:
1. Scaffold frontend/ with React 19, TypeScript (strict), Vite 6, Tailwind CSS v4, shadcn/ui, Lucide React, TanStack Query v5, Framer Motion, and Sonner.
2. Build a Mobile-First Uzbek (Latin) UI:
   - Sticky Navbar with Ctrl+K search modal, Dark/Light theme toggle, and Scan History drawer.
   - Scan Zone with rear camera support (capture="environment"), Drag & Drop, client-side crop + max 1600px image compression, and a "Namuna rasm bilan sinash" demo button.
   - Step-by-step progress indicator ("Rasm siqilmoqda -> Matn o'qilmoqda -> Bazadan izlanmoqda").
   - 3-tier result UI: HIGH (Drug Info Card + compare reminder), MEDIUM (editable OCR text + Top-3/5 candidate confirmation), LOW (retry / manual search).
   - Drug Info Card with prominent Medical Disclaimer banner, INN, pharmacological group, general indications, contraindications, storage, source link, and last_verified_at date.
   - Skeleton loaders, Empty/Error states, and Render cold-start ("Server uyg'onmoqda...") banner.
Run `cd frontend && npm run build` and fix all TypeScript or build errors.
```

---

### 4-prompt: Funksional testlar va ML baholash (6-bosqich)
```text
Now execute Phase 6 of docs/plan_14.md:
1. Write at least 8 pytest-asyncio functional tests in tests/ covering all 8 scenarios listed in docs/plan_14.md (health & tesseract rus+eng, seed & search/transliteration, invalid HEIC/PDF/oversized file rejection, stop-words & Cyrillic/Latin normalization, HIGH/MEDIUM/LOW confidence tiers, confirm returns source/date/disclaimer, uploaded image not saved to disk, scan history logging).
2. Run `ruff check`, `pytest tests/`, `python ml/eval/evaluate_ocr.py`, and `cd frontend && npm run build`.
Fix any failing tests or lint issues until everything passes 100%.
```

---

### 5-prompt: Yakuniy README va Topshirish hujjatlari (7-bosqich)
```text
Now execute the documentation part of Phase 7 of docs/plan_14.md:
Write a comprehensive, clean README.md in Uzbek covering:
- Project goal, medical safety disclaimer, and limitations
- Architecture & tech stack
- Local setup & Docker instructions
- Deployment guide for Neon/Supabase + Render (Docker) + Vercel
- Full API endpoints table
- Test results summary and ML Top-1/Top-3 evaluation results
Double-check that no secrets or temporary files are committed.
```