from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.config import settings
from app.core.security import verify_shared_secret
from app.schemas.inference import AnalyzeBatchResponse, AnalyzeClothResponse, BatchInputPayload, HealthResponse, InputImagePayload, ParsePersonBatchResponse, ParsePersonResponse
from app.services.image_io import read_payload_path, save_upload
from app.services.pipeline_service import analyze_cloth_batch, analyze_person, analyze_person_batch, analyze_single_cloth
from app.services.runtime import health_snapshot

router = APIRouter()


@router.get('/health', response_model=HealthResponse)
async def health() -> HealthResponse:
    return health_snapshot()


@router.post('/analyze-cloth', response_model=AnalyzeClothResponse, dependencies=[Depends(verify_shared_secret)])
async def analyze_cloth(file: UploadFile = File(...)) -> AnalyzeClothResponse:
    path = save_upload(file, prefix='cloth')
    return analyze_single_cloth(path=path, filename_hint=file.filename)


@router.post('/analyze-cloth-from-path', response_model=AnalyzeClothResponse, dependencies=[Depends(verify_shared_secret)])
async def analyze_cloth_from_path(payload: InputImagePayload) -> AnalyzeClothResponse:
    path = read_payload_path(payload)
    return analyze_single_cloth(path=path, filename_hint=payload.filename_hint or Path(path).name)


@router.post('/analyze-cloth-batch', response_model=AnalyzeBatchResponse, dependencies=[Depends(verify_shared_secret)])
async def analyze_cloth_batch_endpoint(payload: BatchInputPayload) -> AnalyzeBatchResponse:
    if not settings.ENABLE_BATCH_ENDPOINTS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Batch endpoints disabled')
    if len(payload.items) > settings.MAX_BATCH_SIZE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f'Max batch size is {settings.MAX_BATCH_SIZE}')
    return analyze_cloth_batch(payload)


@router.post('/parse-person', response_model=ParsePersonResponse, dependencies=[Depends(verify_shared_secret)])
async def parse_person(file: UploadFile = File(...)) -> ParsePersonResponse:
    path = save_upload(file, prefix='person')
    return analyze_person(path=path, filename_hint=file.filename)


@router.post('/parse-person-from-path', response_model=ParsePersonResponse, dependencies=[Depends(verify_shared_secret)])
async def parse_person_from_path(payload: InputImagePayload) -> ParsePersonResponse:
    path = read_payload_path(payload)
    return analyze_person(path=path, filename_hint=payload.filename_hint or Path(path).name)


@router.post('/parse-person-batch', response_model=ParsePersonBatchResponse, dependencies=[Depends(verify_shared_secret)])
async def parse_person_batch_endpoint(payload: BatchInputPayload) -> ParsePersonBatchResponse:
    if not settings.ENABLE_BATCH_ENDPOINTS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Batch endpoints disabled')
    if len(payload.items) > settings.MAX_BATCH_SIZE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f'Max batch size is {settings.MAX_BATCH_SIZE}')
    return analyze_person_batch(payload)
