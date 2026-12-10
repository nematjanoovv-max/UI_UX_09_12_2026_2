from pydantic import BaseModel, ConfigDict

DISCLAIMER = (
    "Ushbu ma’lumot faqat umumiy tanishish uchun. "
    "Shifokor yoki farmatsevt maslahati o‘rnini bosmaydi."
)


class DrugOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    alt_names: list[str]
    active_ingredient: str
    pharmacological_group: str
    general_indications: str
    contraindications_summary: str
    storage_conditions: str
    source_name: str
    source_url: str
    last_verified_at: str
    disclaimer: str = DISCLAIMER
