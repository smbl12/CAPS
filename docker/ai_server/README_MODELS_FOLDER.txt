This build expects local model weights in ai_server/models/

Required local files:
- ai_server/models/yolo11l.pt
- ai_server/models/sam_vit_b_01ec64.pth

Behavior:
- Detector defaults to yolo11l.pt
- Runtime will also auto-upgrade to yolo11x.pt if that file is present in ai_server/models/
- SAM checkpoint defaults to ai_server/models/sam_vit_b_01ec64.pth
