Apply target:
C:\CAPSTONE\docker\be

Overwrite these files/folders into the same relative paths:
- app/api/auth.py
- app/core/deps.py
- app/core/config.py
- app/services/human_parsing_service.py
- app/services/image_analysis_service.py
- app/services/recommendation_service.py
- requirements.txt
- .env.example

Then run:
1) pip install -r requirements.txt
2) uvicorn app.main:app --reload

Key improvements:
- Swagger Authorize uses /auth/token
- /auth/login JSON login still works
- Human parsing uses lazy-loaded HF pipelines and safe fallback
- captures/analyze-person and clothes/analyze return compatible formats
- Recommendation scoring uses feels_like_temperature, rain, and wind more strongly
