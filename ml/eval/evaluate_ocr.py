"""Katalog nomlari ustida kichik tekstli OCR matching sanity bahosi."""
import json
from difflib import SequenceMatcher
from pathlib import Path

catalog = json.loads((Path(__file__).resolve().parents[2] / "data/processed/drugs_catalog.json").read_text())
samples = [("paratsetamol", "Paratsetamol"), ("nimesil", "Nimesil"), ("amoksitsillin", "Amoksitsillin")]
names = [item["name"] for item in catalog]
top1 = top3 = 0
for text, expected in samples:
    ranked = sorted(
        names,
        key=lambda name: SequenceMatcher(None, text.casefold(), name.casefold()).ratio(),
        reverse=True,
    )
    top1 += ranked[0].casefold() == expected.casefold()
    top3 += expected.casefold() in [name.casefold() for name in ranked[:3]]
print(f"Namuna to‘plami: {len(samples)} | Top-1: {top1 / len(samples):.0%} | Top-3: {top3 / len(samples):.0%}")
print("Izoh: bu sintetik matnli sanity-check; haqiqiy rasm OCR aniqligi emas.")
