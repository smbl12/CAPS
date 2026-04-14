
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class RecommendationLog(Base):
    __tablename__ = "recommendation_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    weather_summary: Mapped[str | None] = mapped_column(String(255), nullable=True)
    recommended_top_id: Mapped[int | None] = mapped_column(ForeignKey("clothes.id"), nullable=True)
    recommended_bottom_id: Mapped[int | None] = mapped_column(ForeignKey("clothes.id"), nullable=True)
    recommended_outer_id: Mapped[int | None] = mapped_column(ForeignKey("clothes.id"), nullable=True)
    recommended_shoes_id: Mapped[int | None] = mapped_column(ForeignKey("clothes.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", back_populates="recommendation_logs")
