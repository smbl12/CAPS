1) .env 파일에서 KMA_SERVICE_KEY 와 SECRET_KEY 를 채우세요.
2) pip install -r requirements.txt
3) pip install torch
4) uvicorn app.main:app --reload
5) /docs 에서 /captures/analyze-person, /weather/current, /recommendations/today 테스트

주의:
- 처음 human parsing 실행 시 Hugging Face 모델 다운로드가 필요합니다.
- 단일 인물 전신/반신 사진에서 가장 잘 동작합니다.
