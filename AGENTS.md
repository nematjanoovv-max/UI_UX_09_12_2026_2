# Loyiha 14: dori qutisi OCR lug‘ati

## Manbalar
Ishni boshlashdan oldin `docs/spec_14.md` va `docs/plan_14.md`ni o‘qing.

## Majburiy talablar
- 512 MB Render RAM: `easyocr`, `torch`, `torchvision`, `paddleocr`, Playwright ishlatilmaydi. OCR faqat Tesseract (`rus+eng`), pytesseract va opencv-python-headless.
- Tibbiy javoblar va natija kartasida doim: “Ushbu ma’lumot faqat umumiy tanishish uchun. Shifokor yoki farmatsevt maslahati o‘rnini bosmaydi.”
- `dosage` yoki shaxsiy davolash maydoni bo‘lmasin. Ishonch: HIGH >=85%, MEDIUM 60–84%, LOW <60%; 60% dan pastda dori taxmin qilinmaydi.
- Yuklangan tasvir faqat xotirada ishlanadi. 5 MB limit; MIME va magic bytes bilan JPEG/PNG/WEBP qabul qilinadi, qolganlari rad etiladi.
- SQLite/aiosqlite va PostgreSQL/asyncpg; `postgres://` va oddiy `postgresql://` avtomatik moslashtiriladi.
- Barcha foydalanuvchi interfeysi o‘zbek lotin yozuvida.

## Tekshiruv
`cd backend && ruff check .`; `pytest tests/`; `python ml/eval/evaluate_ocr.py`; `cd frontend && npm run build`.
