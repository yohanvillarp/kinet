from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from app.core.config import DB_PATH

ESQUEMA_SQLITE = """
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS poblaciones (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    preset TEXT NOT NULL,
    semilla INTEGER NOT NULL,
    tamano INTEGER NOT NULL,
    config_json TEXT NOT NULL,
    consumidores_json TEXT NOT NULL,
    resumen_json TEXT NOT NULL,
    creado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS productos (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    categoria TEXT NOT NULL,
    marca TEXT NOT NULL,
    precio REAL NOT NULL,
    costo_unitario REAL NOT NULL,
    activo INTEGER NOT NULL DEFAULT 1,
    datos_json TEXT NOT NULL,
    creado_en TEXT NOT NULL,
    actualizado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS escenarios (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    poblacion_id TEXT NOT NULL,
    escenario_padre_id TEXT,
    tipo_experimento TEXT NOT NULL,
    semilla INTEGER NOT NULL,
    version_modelo TEXT NOT NULL,
    config_json TEXT NOT NULL,
    metricas_json TEXT NOT NULL,
    eventos_json TEXT NOT NULL,
    resultados_json TEXT NOT NULL,
    creado_en TEXT NOT NULL,
    FOREIGN KEY (poblacion_id) REFERENCES poblaciones(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ejecuciones_ml (
    id TEXT PRIMARY KEY,
    estudio TEXT NOT NULL,
    poblacion_id TEXT NOT NULL,
    escenario_id TEXT,
    algoritmo TEXT NOT NULL,
    config_json TEXT NOT NULL,
    metricas_json TEXT NOT NULL,
    advertencias_json TEXT NOT NULL,
    columnas_variables_json TEXT NOT NULL,
    columnas_excluidas_json TEXT NOT NULL,
    modelo_binario BLOB NOT NULL,
    creado_en TEXT NOT NULL
);
"""

ESQUEMA_POSTGRES = [
    """
    CREATE TABLE IF NOT EXISTS poblaciones (
        id TEXT PRIMARY KEY,
        nombre TEXT NOT NULL,
        preset TEXT NOT NULL,
        semilla INTEGER NOT NULL,
        tamano INTEGER NOT NULL,
        config_json TEXT NOT NULL,
        consumidores_json TEXT NOT NULL,
        resumen_json TEXT NOT NULL,
        creado_en TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS productos (
        id TEXT PRIMARY KEY,
        nombre TEXT NOT NULL,
        categoria TEXT NOT NULL,
        marca TEXT NOT NULL,
        precio DOUBLE PRECISION NOT NULL,
        costo_unitario DOUBLE PRECISION NOT NULL,
        activo INTEGER NOT NULL DEFAULT 1,
        datos_json TEXT NOT NULL,
        creado_en TEXT NOT NULL,
        actualizado_en TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS escenarios (
        id TEXT PRIMARY KEY,
        nombre TEXT NOT NULL,
        poblacion_id TEXT NOT NULL,
        escenario_padre_id TEXT,
        tipo_experimento TEXT NOT NULL,
        semilla INTEGER NOT NULL,
        version_modelo TEXT NOT NULL,
        config_json TEXT NOT NULL,
        metricas_json TEXT NOT NULL,
        eventos_json TEXT NOT NULL,
        resultados_json TEXT NOT NULL,
        creado_en TEXT NOT NULL,
        FOREIGN KEY (poblacion_id) REFERENCES poblaciones(id) ON DELETE CASCADE
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS ejecuciones_ml (
        id TEXT PRIMARY KEY,
        estudio TEXT NOT NULL,
        poblacion_id TEXT NOT NULL,
        escenario_id TEXT,
        algoritmo TEXT NOT NULL,
        config_json TEXT NOT NULL,
        metricas_json TEXT NOT NULL,
        advertencias_json TEXT NOT NULL,
        columnas_variables_json TEXT NOT NULL,
        columnas_excluidas_json TEXT NOT NULL,
        modelo_binario BYTEA NOT NULL,
        creado_en TEXT NOT NULL
    )
    """,
]


def _url_postgres_activa(ruta_bd: Path) -> str | None:
    """Usa PostgreSQL cuando DATABASE_URL está definida y no se solicitó una ruta SQLite de prueba."""
    if ruta_bd != DB_PATH:
        return None
    url = os.getenv("DATABASE_URL", "").strip()
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return url
    return None


class ConexionPostgres:
    """Adaptador ligero sobre psycopg para compartir las mismas consultas SQL que SQLite."""

    def __init__(self, conn: Any) -> None:
        self._conn = conn

    def execute(self, consulta: str, params: tuple[Any, ...] = ()) -> Any:
        consulta_pg = consulta.replace("?", "%s")
        return self._conn.execute(consulta_pg, params)

    def commit(self) -> None:
        self._conn.commit()

    def close(self) -> None:
        self._conn.close()


def inicializar_base_datos(ruta_bd: Path = DB_PATH) -> None:
    url_pg = _url_postgres_activa(ruta_bd)
    if url_pg:
        import psycopg

        with psycopg.connect(url_pg) as conn:
            for sentencia in ESQUEMA_POSTGRES:
                conn.execute(sentencia)
            conn.commit()
        return

    ruta_bd.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(ruta_bd) as conn:
        conn.executescript(ESQUEMA_SQLITE)


@contextmanager
def obtener_conexion(ruta_bd: Path = DB_PATH) -> Iterator[Any]:
    url_pg = _url_postgres_activa(ruta_bd)
    if url_pg:
        import psycopg
        from psycopg.rows import dict_row

        conn_pg = psycopg.connect(url_pg, row_factory=dict_row)
        adaptada = ConexionPostgres(conn_pg)
        try:
            yield adaptada
            adaptada.commit()
        finally:
            adaptada.close()
        return

    conn = sqlite3.connect(ruta_bd)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON;")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()
