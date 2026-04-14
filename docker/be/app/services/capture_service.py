from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from app.models.cloth import Cloth
from app.models.person_capture_item import PersonCaptureItem
from app.models.person_capture_session import PersonCaptureSession
from app.models.user import User
from app.schemas.capture import CaptureSaveSelectedRequest
from app.services.human_parsing_service import parse_person_image


def analyze_person_capture(db: Session, user: User, image_url: str) -> PersonCaptureSession:
    session = PersonCaptureSession(
        user_id=user.id,
        original_image_url=image_url,
        upload_type="person",
        parsing_status="processing",
        expires_at=datetime.now(timezone.utc) + timedelta(days=1),
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    try:
        parsed_items = parse_person_image(image_url)
    except Exception as exc:
        session.parsing_status = "failed"
        session.error_message = str(exc)
        db.commit()
        raise HTTPException(status_code=500, detail=f"Parsing failed: {exc}") from exc

    for item in parsed_items:
        db.add(
            PersonCaptureItem(
                session_id=session.id,
                crop_image_url=item["crop_image_url"],
                category=item.get("category"),
                subcategory=item.get("subcategory"),
                color=item.get("color"),
                season=item.get("season"),
                style_tag=item.get("style_tag"),
                thickness_level=item.get("thickness_level"),
                confidence_score=item.get("confidence_score"),
                embedding_json=item.get("embedding_json"),
            )
        )

    session.parsing_status = "done"
    session.error_message = None
    db.commit()

    refreshed = (
        db.query(PersonCaptureSession)
        .options(joinedload(PersonCaptureSession.items))
        .filter(PersonCaptureSession.id == session.id)
        .first()
    )
    if refreshed is None:
        raise HTTPException(status_code=404, detail="Capture session not found after creation")
    return refreshed



def save_selected_capture_items(
    db: Session,
    user: User,
    session_id: int,
    payload: CaptureSaveSelectedRequest,
) -> list[Cloth]:
    session = (
        db.query(PersonCaptureSession)
        .options(joinedload(PersonCaptureSession.items))
        .filter(PersonCaptureSession.id == session_id, PersonCaptureSession.user_id == user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Capture session not found")

    item_map = {item.id: item for item in session.items}
    saved_clothes: list[Cloth] = []

    for selected in payload.selected_items:
        item = item_map.get(selected.item_id)
        if not item:
            continue

        final_category = selected.category or item.category
        final_subcategory = selected.subcategory or selected.detail_tag or item.subcategory

        cloth = Cloth(
            user_id=user.id,
            name=selected.name,
            image_url=session.original_image_url,
            crop_image_url=item.crop_image_url,
            category=final_category,
            subcategory=final_subcategory,
            detail_tag=final_subcategory,
            color=selected.color or item.color,
            season=selected.season or item.season,
            style_tag=selected.style_tag or item.style_tag,
            thickness_level=(
                selected.thickness_level
                if selected.thickness_level is not None
                else item.thickness_level
            ),
            predicted_category=item.category,
            predicted_subcategory=item.subcategory,
            predicted_detail_tag=item.subcategory,
            predicted_color=item.color,
            predicted_season=item.season,
            predicted_style_tag=item.style_tag,
            embedding_json=item.embedding_json,
            is_active=True,
        )
        db.add(cloth)
        item.is_selected = True
        saved_clothes.append(cloth)

    db.commit()
    for cloth in saved_clothes:
        db.refresh(cloth)
    return saved_clothes
