# backend_updates_bundle

이 압축은 기존 `wardrobe_backend` 프로젝트에 덮어쓸 파일들만 모아둔 번들입니다.

## 포함 파일
- app/schemas/weather.py
- app/utils/kma_grid.py
- app/services/weather_service.py
- app/api/weather.py
- app/api/recommendations.py
- app/models/cloth.py
- app/schemas/cloth.py
- app/core/config.py
- app/services/human_parsing_service.py
- app/services/color_extraction_service.py
- app/services/image_analysis_service.py
- requirements_additional.txt
- env_additional.txt

## 적용 방법
1. 기존 `wardrobe_backend` 폴더에 같은 경로로 덮어쓰기
2. `requirements_additional.txt` 내용을 기존 requirements.txt에 추가
3. `env_additional.txt` 내용을 기존 `.env`, `.env.example`에 추가
4. 개발 중이면 `wardrobe.db` 삭제 후 서버 재실행 권장

## 서버 재실행
python -m uvicorn app.main:app --reload
