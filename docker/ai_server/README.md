# 빠른 실행

상위 `docker` 폴더의 `README_LOCAL_ALL_IN_ONE.md` 와 `RUN_ALL_LOCAL.bat` 를 먼저 보세요.

가장 쉬운 실행:
```bat
cd docker
RUN_ALL_LOCAL.bat
```

---

# Wardrobe AI Server (real-model build)

This build uses actual model inference instead of heuristics:
- **YOLO via Ultralytics** for detection (`DETECTOR_MODEL_ID`)
- **SegFormer human/clothes parsing** for part masks (`PARSER_MODEL_ID`)
- **CLIP** for zero-shot subcategory classification and embeddings

## Defaults
- Detector: `yolo11n.pt`
- Parser: `mattmdjaga/segformer_b2_clothes`
- CLIP: `openai/clip-vit-base-patch32`

## Important
1. Install a PyTorch build manually for your environment before installing the rest.
2. If you have a **custom fashion YOLO checkpoint**, point `DETECTOR_MODEL_ID` to that `.pt` file.
3. With the default YOLO model, person parsing works like this:
   - YOLO finds **person** boxes.
   - The parser extracts **top / bottom / dress / shoes / accessory** masks inside the person crop.

## Install
```bash
python -m venv .venv
# Windows
.venv\Scriptsctivate
# Linux/macOS
# source .venv/bin/activate

pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 9000 --reload
```

## Recommended upgrade
For better clothing detection than generic COCO person detection, train or acquire a custom YOLO weights file with categories such as `top`, `bottom`, `outer`, `dress`, and `shoes`, then set `DETECTOR_MODEL_ID=/absolute/path/to/your-fashion-yolo.pt`.
