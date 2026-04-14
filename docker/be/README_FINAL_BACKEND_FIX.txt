Apply these files into your backend root (C:\CAPSTONE\docker\be\wardrobe_backend) with the same relative paths.

Files included:
- app/api/auth.py
- app/core/deps.py
- app/core/config.py
- app/services/image_analysis_service.py
- app/services/human_parsing_service.py
- app/services/recommendation_service.py
- requirements.txt
- .env.example

What is fixed:
1. Swagger Authorize now uses /auth/token (form login).
2. /auth/login JSON login still works.
3. clothes/analyze is compatible with current human parsing service.
4. settings now include ENABLE_HUMAN_PARSING and model IDs.
5. human_parsing_service lazily imports transformers and falls back safely if model load fails.
6. confidence scores are no longer hard-coded for all categories.
7. recommendation logic prioritizes real weather (temperature/feels_like/rain/wind) over clothing season labels.
