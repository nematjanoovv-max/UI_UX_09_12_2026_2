from sqlalchemy import JSON, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Drug(Base):
    __tablename__ = "drugs"
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    name: Mapped[str] = mapped_column(String(180), index=True)
    alt_names: Mapped[list] = mapped_column(JSON, default=list)
    active_ingredient: Mapped[str] = mapped_column(String(180))
    pharmacological_group: Mapped[str] = mapped_column(String(180))
    general_indications: Mapped[str] = mapped_column(Text)
    contraindications_summary: Mapped[str] = mapped_column(Text)
    storage_conditions: Mapped[str] = mapped_column(Text)
    source_name: Mapped[str] = mapped_column(String(120))
    source_url: Mapped[str] = mapped_column(Text)
    last_verified_at: Mapped[str] = mapped_column(String(20))


class ScanHistory(Base):
    __tablename__ = "scan_history"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    recognized_text: Mapped[str] = mapped_column(Text, default="")
    drug_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    confidence: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[str] = mapped_column(String(32))
    client_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
