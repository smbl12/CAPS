SAM refinement patch

1. Install requirements.txt again.
2. Download a SAM checkpoint, for example sam_vit_b_01ec64.pth
3. Put it at /models/sam_vit_b_01ec64.pth or change SAM_CHECKPOINT_PATH in app/core/config.py
4. If you want to disable SAM quickly, set ENABLE_SAM_REFINEMENT = False
