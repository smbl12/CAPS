from __future__ import annotations

from app.core.config import settings
from app.schemas.inference import EmbeddingPayload
from app.services.model_runtime import registry


def embed_image(image) -> EmbeddingPayload | None:
    if not settings.ENABLE_EMBEDDINGS:
        return None

    registry.ensure_embedding_ready()
    torch = registry.torch
    processor = registry.embedding_processor or registry.clip_processor
    model = registry.embedding_model or registry.clip_model
    device = registry.torch_device

    inputs = processor(images=image, return_tensors='pt')
    pixel_values = inputs['pixel_values'].to(device)

    with torch.inference_mode():
        features = model.get_image_features(pixel_values=pixel_values)
        features = features / features.norm(dim=-1, keepdim=True)

    vector = features[0].detach().cpu().tolist()
    return EmbeddingPayload(
        vector=[float(x) for x in vector],
        dimension=len(vector),
        model_id=settings.EMBEDDING_MODEL_ID,
    )
