# Dori qutisi lug‘ati

Mobilga mos, o‘zbek tilidagi dori qutisi OCR ilovasi. Rasm ichidagi nom Tesseract orqali o‘qiladi va katalogdagi umumiy ma’lumot bilan solishtiriladi.

> **Tibbiy eslatma:** Ushbu ma’lumot faqat umumiy tanishish uchun. Shifokor yoki farmatsevt maslahati o‘rnini bosmaydi. Ilova tashxis qo‘ymaydi va doza yoki davolash tavsiyasi bermaydi. Dori qutisidagi rasmiy yo‘riqnomaga amal qiling.

## Texnologiyalar

- Backend: FastAPI, SQLAlchemy 2 async, SQLite/aiosqlite yoki PostgreSQL/asyncpg, OpenCV, Tesseract rus+ingliz, RapidFuzz.
- Frontend: React 19, TypeScript strict, Vite 6, Tailwind CSS 4, TanStack Query, Framer Motion, Lucide va Sonner.
- Deployment: Docker + Render; frontend Vercel.

## Lokal ishga tushirish

1. `cp .env.example .env` buyrug‘i bilan sozlamalarni tayyorlang.
2. Tesseract va rus/ingliz til paketlarini o‘rnating.
3. Backend: `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload`.
4. Boshqa terminalda: `cd frontend && npm install && npm run dev`.
5. Backend ishga tushganda 60 ta katalog yozuvi avtomatik yuklanadi.

Docker uchun loyiha ildizida `docker compose up --build` ishlating.

## Deploy

Render’da Docker service yarating va `DATABASE_URL` ga Neon/Supabase PostgreSQL URL, `FRONTEND_ORIGIN` ga Vercel domenini bering. Health check: `/api/v1/health`. Vercel’da `frontend/` ni root papka qilib, `VITE_API_URL` ni Render API manziliga o‘rnating.

## API

| Method | Yo‘l | Vazifasi |
|---|---|---|
| GET | `/api/v1/health` | Holat tekshiruvi |
| POST | `/api/v1/ocr/scan` | Xotirada OCR; JPEG/PNG/WEBP, 5 MB gacha |
| POST | `/api/v1/ocr/confirm?drug_id=...` | Dori ma’lumotini tasdiqlash |
| GET | `/api/v1/drugs?q=...` | Katalog qidiruvi |
| GET | `/api/v1/drugs/{id}` | Bitta dori |
| POST | `/api/v1/drugs/seed` | Katalogni DBga joylash |
| GET | `/api/v1/history` | So‘nggi skanlar tarixi |

## Cheklovlar va tekshiruv

Katalogdagi ma’lumot orientir: dori tarkibi va savdo nomlari ishlab chiqaruvchi/mamlakatga qarab farq qilishi mumkin. OCR sifati rasmga bog‘liq; 60% dan past ishonchda dori qaytarilmaydi. Tarixda rasm saqlanmaydi, faqat OCR matni va mos dori qayd etiladi.

## Tekshiruv natijalari

- Backend: `ruff check .` — muvaffaqiyatli; `python -m pytest -q tests` — 13 test muvaffaqiyatli.
- ML sanity-check: sintetik 3 ta matn namunasi; Top-1 100%, Top-3 100%. Bu haqiqiy quti rasmlaridagi OCR aniqligi emas.
- Frontend: TypeScript strict tekshiruvi muvaffaqiyatli. `npm run build` ushbu ish muhitida Rollup native modulining fayl tizimidan yuklanish cheklovi sabab yakunlanmadi; odatiy Linux/CI build’da qayta tekshirilishi kerak.

Qayta tekshirish buyruqlari: `cd backend && ruff check .`; `python -m pytest -q tests`; `python ml/eval/evaluate_ocr.py`; `cd frontend && npm run build`.
