
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.cloth import Cloth
from app.models.user import User
from app.models.wear_log import WearLog


def get_stats_summary(db: Session, user: User) -> dict:
    total_clothes = db.query(Cloth).filter(Cloth.user_id == user.id).count()
    active_clothes = db.query(Cloth).filter(Cloth.user_id == user.id, Cloth.is_active == True).count()
    total_wear_logs = db.query(WearLog).filter(WearLog.user_id == user.id).count()

    category_rows = (
        db.query(Cloth.category, func.count(Cloth.id))
        .filter(Cloth.user_id == user.id)
        .group_by(Cloth.category)
        .all()
    )
    category_counts = {str(category or "unknown"): count for category, count in category_rows}

    most_worn = (
        db.query(WearLog.cloth_id, func.count(WearLog.id).label("cnt"))
        .filter(WearLog.user_id == user.id)
        .group_by(WearLog.cloth_id)
        .order_by(func.count(WearLog.id).desc())
        .first()
    )

    return {
        "total_clothes": total_clothes,
        "active_clothes": active_clothes,
        "total_wear_logs": total_wear_logs,
        "most_worn_cloth_id": most_worn.cloth_id if most_worn else None,
        "category_counts": category_counts,
    }
