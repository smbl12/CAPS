from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.capture import CaptureAnalyzeResponse, CaptureSaveSelectedRequest
from app.schemas.cloth import ClothResponse
from app.services.capture_service import analyze_person_capture, save_selected_capture_items
from app.utils.file_handler import save_upload_file

router = APIRouter()


@router.post("/analyze-person", response_model=CaptureAnalyzeResponse)
def analyze_person(
    file: UploadFile = File(...),
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    try:
        image_url = save_upload_file(file)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    session = analyze_person_capture(db, current_user, image_url)
    return {
        "session_id": session.id,
        "original_image_url": session.original_image_url,
        "upload_type": session.upload_type,
        "parsing_status": session.parsing_status,
        "expires_at": session.expires_at,
        "items": session.items,
    }


@router.post("/{session_id}/save-selected", response_model=list[ClothResponse])
def save_selected(
    session_id: int,
    payload: CaptureSaveSelectedRequest,
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    return save_selected_capture_items(db, current_user, session_id, payload)
