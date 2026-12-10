# 14-loyiha spetsifikatsiyasi — Dori qutisi OCR lug‘ati

## Maqsad
Foydalanuvchi dori qutisi suratidan nomni o‘qiydi va tasdiqlangan katalogdan umumiy ma’lumot oladi. Ilova tashxis, doza yoki davolash ko‘rsatmasi bermaydi.

## Arxitektura
- React 19 + TypeScript strict + Vite 6 + Tailwind 4 interfeys.
- FastAPI async API; SQLAlchemy 2, Alembic, Pydantic 2, Loguru, SlowAPI.
- OCR: OpenCV tasvirni yaxshilash va Tesseract rus/ingliz tillari; RapidFuzz katalog bilan moslash.
- SQLite lokal, PostgreSQL ishlab chiqarishda; tasvir doim xotirada.
- Katalog: 60+ dori, nom variantlari, INN, guruh, umumiy qo‘llanish, qarshi ko‘rsatmalar, saqlash, manba va tekshirilgan sana.

## API
`GET /api/v1/health`; `POST /api/v1/ocr/scan`; `POST /api/v1/ocr/confirm`; `GET /api/v1/drugs`; `GET /api/v1/drugs/{id}`; `POST /api/v1/drugs/seed`; `GET /api/v1/history`.

## Xavfsizlik va tibbiy talablar
5 MB; JPEG/PNG/WEBP MIME+signature tekshiruvi. PDF/HEIC rad etiladi. Scan faylni saqlamaydi. Har bir dori API javobida majburiy disclaimer va manba/sana bo‘ladi. 60% dan past match dori nomini qaytarmaydi.
Skan tarixi brauzer sessiyasi bo‘yicha ajratiladi: OCR scan va history so‘rovlari `X-Client-Id` UUID sarlavhasini talab qiladi. Rasm serverda saqlanmaydi.

## UI
O‘zbek (lotin), mobilga mos, kamera, drag/drop, namuna sinovi, qidiruv, tarix, dark/light, uch darajali OCR natijasi va har bir natijada disclaimer.
