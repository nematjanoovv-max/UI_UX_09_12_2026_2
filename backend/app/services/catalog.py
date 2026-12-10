import json
from pathlib import Path

from ml.inference.ocr_pipeline import confidence, normalize
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.drug import Drug

_catalog_candidates = [
    Path(__file__).resolve().parents[3] / "data/processed/drugs_catalog.json",
    Path(__file__).resolve().parents[2] / "data/processed/drugs_catalog.json",
]
CATALOG = next((path for path in _catalog_candidates if path.is_file()), _catalog_candidates[0])


def entries() -> list[dict]:
    return json.loads(CATALOG.read_text(encoding="utf-8"))


async def seed(session: AsyncSession) -> int:
    count = 0
    for item in entries():
        current = await session.get(Drug, item["id"])
        if current is None:
            session.add(Drug(**item))
            count += 1
    await session.commit()
    return count


async def find_matches(session: AsyncSession, text: str) -> list[tuple[Drug, int]]:
    query = normalize(text)
    if not query:
        return []

    drugs = list((await session.scalars(select(Drug))).all())
    ranked: list[tuple[Drug, int]] = []
    query_tokens = query.split()
    for drug in drugs:
        labels = [drug.name, *drug.alt_names]
        normalized_labels = [normalize(label) for label in labels]
        score = max((confidence(query, label) for label in normalized_labels if label), default=0)

        # Quti matnida ko‘p so‘z bo‘ladi. Nomni shu matndagi ketma-ket so‘zlar
        # ichidan ham qidirish OCR shovqinining ta’sirini kamaytiradi.
        if len(query_tokens) > 1:
            for width in range(1, min(4, len(query_tokens)) + 1):
                for start in range(len(query_tokens) - width + 1):
                    phrase = " ".join(query_tokens[start : start + width])
                    score = max(
                        score,
                        *(confidence(phrase, label) for label in normalized_labels if label),
                    )

        ranked.append((drug, int(score)))

    ranked.sort(key=lambda row: (-row[1], row[0].name.casefold()))
    return [(drug, score) for drug, score in ranked[:5] if score >= 40]
