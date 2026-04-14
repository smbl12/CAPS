
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.cloth import ClothAnalyzeResponse, ClothCreate, ClothResponse, ClothUpdate
from app.services.cloth_service import create_cloth, delete_cloth, get_cloth_or_404, get_clothes, update_cloth
from app.services.image_analysis_service import analyze_image_url
from app.utils.file_handler import save_upload_file

router = APIRouter()


@router.post("/analyze", response_model=ClothAnalyzeResponse)
def analyze_cloth_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    try:
        image_url = save_upload_file(file)
        analysis = analyze_image_url(image_url)
        return {"image_url": image_url, **analysis}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("", response_model=ClothResponse)
def create_cloth_api(
    payload: ClothCreate,
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    return create_cloth(db, current_user, payload)


@router.get("", response_model=list[ClothResponse])
def list_clothes(
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    return get_clothes(db, current_user)


@router.get("/{cloth_id}", response_model=ClothResponse)
def get_cloth_api(
    cloth_id: int,
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    return get_cloth_or_404(db, current_user, cloth_id)


@router.patch("/{cloth_id}", response_model=ClothResponse)
def update_cloth_api(
    cloth_id: int,
    payload: ClothUpdate,
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    cloth = get_cloth_or_404(db, current_user, cloth_id)
    return update_cloth(db, cloth, payload)


@router.delete("/{cloth_id}")
def delete_cloth_api(
    cloth_id: int,
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    cloth = get_cloth_or_404(db, current_user, cloth_id)
    delete_cloth(db, cloth)
    return {"message": "Deleted successfully"}
