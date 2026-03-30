import base64
import os
import time

import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# ─────────────────────────────────────────────────────────────────────────────
# App setup
# ─────────────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Text to Image Studio",
    description="API FastAPI pour génération d'images via Stable Diffusion (HF Inference API)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────────────────────────────────────
# Config
# ─────────────────────────────────────────────────────────────────────────────

HF_TOKEN = os.environ.get("HF_TOKEN", "")

AVAILABLE_MODELS = {
    "flux-schnell": {
        "id": "black-forest-labs/FLUX.1-schnell",
        "label": "FLUX.1 Schnell",
        "description": "Rapide, très bonne qualité",
    },
    "flux-dev": {
        "id": "black-forest-labs/FLUX.1-dev",
        "label": "FLUX.1 Dev",
        "description": "Meilleure qualité, plus lent",
    },
}

HF_INFERENCE_URL = "https://router.huggingface.co/hf-inference/models/{model_id}"

# ─────────────────────────────────────────────────────────────────────────────
# Schemas
# ─────────────────────────────────────────────────────────────────────────────


class GenerateRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=500, description="Prompt de génération")
    negative_prompt: str = Field(
        default="blurry, bad quality, distorted, low resolution, ugly, watermark",
        description="Ce qu'on veut éviter dans l'image",
    )
    model: str = Field(default="flux-schnell", description="Modèle à utiliser")
    steps: int = Field(default=30, ge=10, le=50, description="Nombre d'étapes de débruitage")
    guidance_scale: float = Field(
        default=7.5, ge=1.0, le=20.0, description="Fidélité au prompt (CFG scale)"
    )


class GenerateResponse(BaseModel):
    image: str  # data URI base64
    model_used: str
    prompt: str
    generation_time: float


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────


@app.get("/api/health")
async def health():
    """Healthcheck — utilisé par HF Spaces pour vérifier que l'app tourne."""
    return {
        "status": "ok",
        "hf_token_configured": bool(HF_TOKEN),
        "available_models": len(AVAILABLE_MODELS),
    }


@app.get("/api/models")
async def get_models():
    """Retourne les modèles disponibles avec leurs métadonnées."""
    return {
        "models": [
            {"key": key, **meta} for key, meta in AVAILABLE_MODELS.items()
        ]
    }


@app.post("/api/generate", response_model=GenerateResponse)
async def generate_image(req: GenerateRequest):
    """
    Génère une image à partir d'un prompt texte via l'HF Inference API.
    Retourne l'image encodée en base64 (data URI).
    """
    if not HF_TOKEN:
        raise HTTPException(
            status_code=500,
            detail="HF_TOKEN non configuré. Ajoutez-le dans les Secrets du Space.",
        )

    if req.model not in AVAILABLE_MODELS:
        raise HTTPException(
            status_code=400,
            detail=f"Modèle inconnu. Choix valides : {list(AVAILABLE_MODELS.keys())}",
        )

    model_info = AVAILABLE_MODELS[req.model]
    api_url = HF_INFERENCE_URL.format(model_id=model_info["id"])

    headers = {
        "Authorization": f"Bearer {HF_TOKEN}",
        "Content-Type": "application/json",
    }
    payload = {
        "inputs": req.prompt,
    }

    start = time.time()
    try:
        response = requests.post(api_url, headers=headers, json=payload, timeout=120)
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=504, detail="Timeout : le modèle met trop de temps à répondre.")
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=502, detail=f"Erreur réseau : {str(e)}")

    generation_time = round(time.time() - start, 2)

    if response.status_code != 200:
        raise HTTPException(
            status_code=response.status_code,
            detail=f"HF API error ({response.status_code}): {response.text[:300]}",
        )

    # Encode les bytes en data URI
    image_bytes = response.content
    image_b64 = base64.b64encode(image_bytes).decode("utf-8")
    data_uri = f"data:image/png;base64,{image_b64}"

    return GenerateResponse(
        image=data_uri,
        model_used=model_info["label"],
        prompt=req.prompt,
        generation_time=generation_time,
    )


# ─────────────────────────────────────────────────────────────────────────────
# Servir le frontend React (doit être EN DERNIER)
# ─────────────────────────────────────────────────────────────────────────────

STATIC_DIR = os.path.join(os.path.dirname(__file__), "..", "static")

if os.path.exists(STATIC_DIR):
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
else:
    # En dev local (sans le build React), rediriger vers l'API docs
    @app.get("/")
    async def root():
        return RedirectResponse(url="/docs")
