import sys
from datetime import UTC, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from ml.inference.ocr_pipeline import installed_languages, read_text, tier
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import limiter
from app.db.session import get_session
from app.models.drug import Drug, ScanHistory
from app.schemas.drug import DISCLAIMER, DrugOut
from app.services.catalog import find_matches, seed

router = APIRouter(prefix="/api/v1")
ALLOWED = {
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/webp": (b"RIFF",),
}


@router.get("/health")
async def health():
    languages = installed_languages()
    return {
        "status": "ok",
        "ocr": "tesseract",
        "languages": languages,
        "ready": {"rus", "eng"}.issubset(languages),
    }


async def validate_upload(file: UploadFile) -> bytes:
    if file.content_type not in ALLOWED:
        raise HTTPException(415, "Faqat JPEG, PNG yoki WEBP rasm qabul qilinadi.")
    data = await file.read(5 * 1024 * 1024 + 1)
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(413, "Rasm hajmi 5 MB dan oshmasligi kerak.")
    if not any(data.startswith(magic) for magic in ALLOWED[file.content_type]):
        raise HTTPException(415, "Rasm formati tekshiruvdan o‘tmadi.")
    if file.content_type == "image/webp" and data[8:12] != b"WEBP":
        raise HTTPException(415, "WEBP formati noto‘g‘ri.")
    return data


@router.post("/ocr/scan")
@limiter.limit("20/minute")
async def scan(
    request: Request, file: UploadFile = File(...), session: AsyncSession = Depends(get_session)
):
    data = await validate_upload(file)
    text = read_text(data)
    matches = await find_matches(session, text) if text else []
    drug, score = matches[0] if matches else (None, 0)
    level = tier(score)
    safe_drug = DrugOut.model_validate(drug).model_dump() if drug and score >= 85 else None
    history = ScanHistory(
        recognized_text=text[:500],
        drug_id=drug.id if safe_drug else None,
        confidence=score,
        created_at=datetime.now(UTC).isoformat(),
    )
    session.add(history)
    await session.commit()
    return {
        "recognized_text": text,
        "confidence": score,
        "tier": level,
        "drug": safe_drug,
        "candidates": [DrugOut.model_validate(d).model_dump() for d, _ in matches[:3]]
        if 60 <= score < 85
        else [],
        "disclaimer": DISCLAIMER,
    }


@router.post("/ocr/confirm", response_model=DrugOut)
async def confirm(drug_id: str, session: AsyncSession = Depends(get_session)):
    drug = await session.get(Drug, drug_id)
    if not drug:
        raise HTTPException(404, "Dori topilmadi.")
    return drug


@router.get("/drugs", response_model=list[DrugOut])
async def drugs(q: str = "", session: AsyncSession = Depends(get_session)):
    rows = list((await session.scalars(select(Drug).order_by(Drug.name))).all())
    query = q.casefold().strip()
    return [
        d
        for d in rows
        if not query
        or query in d.name.casefold()
        or any(query in n.casefold() for n in d.alt_names)
    ][:100]


@router.get("/drugs/{drug_id}", response_model=DrugOut)
async def drug_detail(drug_id: str, session: AsyncSession = Depends(get_session)):
    drug = await session.get(Drug, drug_id)
    if not drug:
        raise HTTPException(404, "Dori topilmadi.")
    return drug


@router.post("/drugs/seed")
async def seed_drugs(session: AsyncSession = Depends(get_session)):
    return {"added": await seed(session)}


@router.get("/history")
async def history(session: AsyncSession = Depends(get_session)):
    rows = await session.scalars(select(ScanHistory).order_by(ScanHistory.id.desc()).limit(50))
    return list(rows.all())
