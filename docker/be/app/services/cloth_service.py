
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.cloth import Cloth
from app.models.user import User
from app.schemas.cloth import ClothCreate, ClothUpdate


def create_cloth(db: Session, user: User, payload: ClothCreate) -> Cloth:
    cloth = Cloth(user_id=user.id, **payload.model_dump())
    db.add(cloth)
    db.commit()
    db.refresh(cloth)
    return cloth


def get_clothes(db: Session, user: User) -> list[Cloth]:
    return (
        db.query(Cloth)
        .filter(Cloth.user_id == user.id)
        .order_by(Cloth.created_at.desc())
        .all()
    )


def get_cloth_or_404(db: Session, user: User, cloth_id: int) -> Cloth:
    cloth = db.query(Cloth).filter(Cloth.id == cloth_id, Cloth.user_id == user.id).first()
    if not cloth:
        raise HTTPException(status_code=404, detail="Cloth not found")
    return cloth


def update_cloth(db: Session, cloth: Cloth, payload: ClothUpdate) -> Cloth:
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(cloth, key, value)
    db.commit()
    db.refresh(cloth)
    return cloth


def delete_cloth(db: Session, cloth: Cloth) -> None:
    db.delete(cloth)
    db.commit()
