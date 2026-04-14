This patch is for your existing ai_server project.

Replace these files:
- ai_server/app/core/config.py
- ai_server/app/services/model_runtime.py
- ai_server/app/services/detector_service.py
- ai_server/app/services/parser_service.py
- ai_server/app/services/pipeline_service.py

Why:
1. Fix SAM checkpoint path from broken absolute /models/... to ai_server/models/... default.
2. Keep current endpoint/schema compatibility.
3. Improve detector label mapping and switch default detector to yolo11x.pt for accuracy.
4. Split person regions into hat / top / bottom / shoes / socks / accessory.
5. Preserve pipeline shape:
   YOLO -> Parsing -> SAM -> CLIP -> GPT(HOOK)

Important:
- Place SAM checkpoint at:
  ai_server/models/sam_vit_b_01ec64.pth
  or override SAM_CHECKPOINT_PATH in .env

- setup_ai_server.bat should install GPU torch first.
- run_ai_server.bat can stay as-is.
