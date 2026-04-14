# Training Guide

## 1. Recommended role split
- YOLO: detect `person`, and later optional garment boxes (`top`, `outer`, `bottom`, `dress`, `shoes`, `accessory`)
- Human parsing: segment clothing pixels inside each detected person region
- CLIP or fine-tuned classifier: classify each cropped item into subcategories such as `hoodie`, `jacket`, `jeans`, `sneakers`

## 2. YOLO dataset
Recommended classes for the first version:

```yaml
names:
  0: person
  1: top
  2: outer
  3: bottom
  4: dress
  5: shoes
  6: accessory
```

Directory structure:

```text
fashion_yolo_dataset/
  images/
    train/
    val/
  labels/
    train/
    val/
  data.yaml
```

Training example:

```python
from ultralytics import YOLO

model = YOLO("yolo11s.pt")
model.train(
    data="fashion_yolo_dataset/data.yaml",
    epochs=100,
    imgsz=960,
    batch=16,
    workers=4,
    device=0,
)
```

## 3. Human parsing labels
Keep the segmentation labels practical:
- background
- hair
- face
- upper_clothes
- outer
- dress
- pants
- skirt
- legs
- left_shoe
- right_shoe
- bag
- hat
- scarf

The objective is not beautiful masks. The objective is reliable item crops.

## 4. Training order
1. YOLO person + garment detection
2. Human parsing fine-tuning
3. Crop classifier fine-tuning
4. Attribute-specific model later if needed

## 5. Common failure modes
- outerwear merged into top
- dress suppressing top/bottom incorrectly
- detector boxes bypassing parser too early
- single-label prompts weakening CLIP zero-shot performance
- mixed taxonomies across detector / parser / classifier / backend


## 학습 결과 연동
학습된 가중치나 체크포인트는 `.env`에서 `DETECTOR_MODEL_ID`, `PARSER_MODEL_ID`, `SEGMENTATION_MODEL_ID`, `ZERO_SHOT_MODEL_ID`, `EMBEDDING_MODEL_ID`를 새 경로나 Hugging Face 모델 ID로 바꾼 뒤 AI 서버를 재시작하면 반영됩니다. 백엔드는 `AI_SERVER_BASE_URL`만 유지하면 별도 코드 변경 없이 같은 AI 서버를 계속 호출합니다.
