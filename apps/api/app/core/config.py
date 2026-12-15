import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"
DB_PATH = Path(os.getenv("KINET_DB_PATH", str(DATA_DIR / "kinet.db")))
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
SIMULATION_MODEL_VERSION = "kinet-sim-v1.0"

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://kinet.nikelyh.com",
]


def obtener_origenes_cors() -> list[str]:
    extra = os.getenv("CORS_ORIGINS", "")
    origenes = list(DEFAULT_CORS_ORIGINS)
    for item in extra.split(","):
        limpio = item.strip().rstrip("/")
        if limpio and limpio not in origenes:
            origenes.append(limpio)
    return origenes
