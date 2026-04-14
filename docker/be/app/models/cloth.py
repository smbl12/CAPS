from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Cloth(Base):
    __tablename__ = "clothes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    crop_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    category: Mapped[str | None] = mapped_column(String(50), nullable=True)
    subcategory: Mapped[str | None] = mapped_column(String(50), nullable=True)
    detail_tag: Mapped[str | None] = mapped_column(String(50), nullable=True)
    color: Mapped[str | None] = mapped_column(String(50), nullable=True)
    season: Mapped[str | None] = mapped_column(String(20), nullable=True)
    style_tag: Mapped[str | None] = mapped_column(String(50), nullable=True)
    thickness_level: Mapped[int | None] = mapped_column(Integer, nullable=True)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    predicted_category: Mapped[str | None] = mapped_column(String(50), nullable=True)
    predicted_subcategory: Mapped[str | None] = mapped_column(String(50), nullable=True)
    predicted_detail_tag: Mapped[str | None] = mapped_column(String(50), nullable=True)
    predicted_color: Mapped[str | None] = mapped_column(String(50), nullable=True)
    predicted_season: Mapped[str | None] = mapped_column(String(20), nullable=True)
    predicted_style_tag: Mapped[str | None] = mapped_column(String(50), nullable=True)
    embedding_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    user = relationship("User", back_populates="clothes")
    wear_logs = relationship("WearLog", back_populates="cloth", cascade="all, delete-orphan")
