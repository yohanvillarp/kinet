from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import crear_router
from app.core.config import DB_PATH, obtener_origenes_cors
from app.core.db import inicializar_base_datos
from app.repositories.sqlite_repo import RepositorioSQLite


def crear_aplicacion(ruta_bd: Path = DB_PATH) -> FastAPI:
    repositorio = RepositorioSQLite(ruta_bd=ruta_bd)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        inicializar_base_datos(ruta_bd)
        repositorio.sembrar_catalogo_inicial()
        yield

    app = FastAPI(
        title="Kinet API",
        version="0.1.0",
        description="Motor de generación de poblaciones sintéticas, simulación comercial y Machine Learning para Kinet.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=obtener_origenes_cors(),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(crear_router(repositorio))
    return app


app = crear_aplicacion()
