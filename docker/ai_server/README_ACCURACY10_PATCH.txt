Accuracy-focused patch.

Replace these files in your existing ai_server project:
- ai_server/app/core/config.py
- ai_server/app/services/detector_service.py
- ai_server/app/services/segmentation_service.py
- ai_server/app/services/classifier_service.py
- ai_server/app/services/parser_service.py
- ai_server/app/services/pipeline_service.py

What changed:
1. Detector:
   - stricter coarse routing
   - dedupe
   - better hat/socks/accessory filtering
2. SAM:
   - quality check
   - retry with expanded box when mask looks bad
3. CLIP:
   - narrower candidate labels by part
   - two-pass scoring (original + centered padded)
   - second pass retry when confidence/margin is weak
4. Parser:
   - stronger part-specific bands
   - socks fallback using shoe boxes
5. Pipeline:
   - updated debug string to reflect retries

Keep:
- setup_ai_server.bat
- run_ai_server.bat
- app/api/*
- app/schemas/*
- gpt_service.py (empty hook)

Important:
- Put SAM checkpoint at:
  ai_server/models/sam_vit_b_01ec64.pth
