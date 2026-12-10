import json
from pathlib import Path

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
    try:
        from rapidfuzz import fuzz, process
    except ImportError:
        from difflib import SequenceMatcher

        class _Fallback:
            @staticmethod
            def WRatio(left: str, right: str) -> int:
                return round(100 * SequenceMatcher(None, left, right).ratio())

        fuzz = _Fallback()

        class _ProcessFallback:
            @staticmethod
            def extract(query, choices, scorer, limit, score_cutoff):
                ranked = [
                    (choice, scorer(query, choice), index) for index, choice in enumerate(choices)
                ]
                return [
                    row
                    for row in sorted(ranked, key=lambda row: row[1], reverse=True)[:limit]
                    if row[1] >= score_cutoff
                ]

        process = _ProcessFallback()
    drugs = list((await session.scalars(select(Drug))).all())
    names = {drug.name: drug for drug in drugs}
    for drug in drugs:
        for alias in drug.alt_names:
            names[alias] = drug
    matches = process.extract(text, names.keys(), scorer=fuzz.WRatio, limit=5, score_cutoff=40)
    result = []
    seen = set()
    for name, score, _ in matches:
        drug = names[name]
        if drug.id not in seen:
            result.append((drug, int(score)))
            seen.add(drug.id)
    return result
