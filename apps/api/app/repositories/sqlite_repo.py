from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.core.config import DB_PATH, SIMULATION_MODEL_VERSION
from app.core.db import obtener_conexion
from app.schemas.models import (
    ConfiguracionPoblacion,
    Consumidor,
    DetalleEscenario,
    DetallePoblacion,
    ElementoEscenario,
    ElementoPoblacion,
    EntradaProducto,
    EventoSimulacion,
    MetricasModeloML,
    MetricasSimulacion,
    Producto,
    ResultadoConsumidor,
    ResumenPoblacion,
    SolicitudSimulacion,
)
from app.services.catalog import CATALOGO_INICIAL
from app.services.population import generar_identidad_ficticia
import numpy as np


def _ahora_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class RepositorioSQLite:
    def __init__(self, ruta_bd: Path = DB_PATH) -> None:
        self.ruta_bd = ruta_bd

    def sembrar_catalogo_inicial(self) -> None:
        with obtener_conexion(self.ruta_bd) as conn:
            fila = conn.execute("SELECT COUNT(*) AS cnt FROM productos").fetchone()
            if fila and fila["cnt"] > 0:
                return
            ahora = _ahora_iso()
            for pid, p_in in CATALOGO_INICIAL:
                rec = Producto(
                    id=pid,
                    activo=True,
                    creado_en=ahora,
                    actualizado_en=ahora,
                    **p_in.model_dump(),
                )
                conn.execute(
                    """
                    INSERT INTO productos (id, nombre, categoria, marca, precio, costo_unitario, activo, datos_json, creado_en, actualizado_en)
                    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
                    """,
                    (
                        rec.id,
                        rec.nombre,
                        rec.categoria,
                        rec.marca,
                        rec.precio,
                        rec.costo_unitario,
                        rec.model_dump_json(),
                        ahora,
                        ahora,
                    ),
                )

    # --- Poblaciones ---
    def guardar_poblacion(
        self,
        configuracion: ConfiguracionPoblacion,
        consumidores: list[Consumidor],
        resumen: ResumenPoblacion,
    ) -> DetallePoblacion:
        pop_id = f"pop-{uuid.uuid4().hex[:8]}"
        ahora = _ahora_iso()
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                """
                INSERT INTO poblaciones (id, nombre, preset, semilla, tamano, config_json, consumidores_json, resumen_json, creado_en)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    pop_id,
                    configuracion.nombre,
                    configuracion.preset,
                    configuracion.semilla,
                    len(consumidores),
                    configuracion.model_dump_json(),
                    json.dumps([c.model_dump() for c in consumidores]),
                    resumen.model_dump_json(),
                    ahora,
                ),
            )
        return DetallePoblacion(
            id=pop_id,
            nombre=configuracion.nombre,
            preset=configuracion.preset,
            semilla=configuracion.semilla,
            tamano=len(consumidores),
            creado_en=ahora,
            resumen=resumen,
            configuracion=configuracion,
            consumidores=consumidores,
        )

    def listar_poblaciones(self) -> list[ElementoPoblacion]:
        with obtener_conexion(self.ruta_bd) as conn:
            filas = conn.execute(
                "SELECT id, nombre, preset, semilla, tamano, resumen_json, creado_en FROM poblaciones ORDER BY creado_en DESC"
            ).fetchall()
        return [
            ElementoPoblacion(
                id=r["id"],
                nombre=r["nombre"],
                preset=r["preset"],
                semilla=r["semilla"],
                tamano=r["tamano"],
                creado_en=r["creado_en"],
                resumen=ResumenPoblacion.model_validate_json(r["resumen_json"]),
            )
            for r in filas
        ]

    def obtener_poblacion(self, poblacion_id: str) -> DetallePoblacion | None:
        with obtener_conexion(self.ruta_bd) as conn:
            r = conn.execute("SELECT * FROM poblaciones WHERE id = ?", (poblacion_id,)).fetchone()
        if not r:
            return None
        consumidores = [Consumidor.model_validate(item) for item in json.loads(r["consumidores_json"])]
        if any(not c.nombre_completo or not c.dni for c in consumidores):
            rng = np.random.default_rng(int(r["semilla"]) + 991)
            dnis_usados = {c.dni for c in consumidores if c.dni}
            consumidores = [
                c.model_copy(
                    update=dict(zip(("nombre_completo", "dni"), generar_identidad_ficticia(rng, c.genero, dnis_usados)))
                )
                if (not c.nombre_completo or not c.dni)
                else c
                for c in consumidores
            ]
        return DetallePoblacion(
            id=r["id"],
            nombre=r["nombre"],
            preset=r["preset"],
            semilla=r["semilla"],
            tamano=r["tamano"],
            creado_en=r["creado_en"],
            resumen=ResumenPoblacion.model_validate_json(r["resumen_json"]),
            configuracion=ConfiguracionPoblacion.model_validate_json(r["config_json"]),
            consumidores=consumidores,
        )

    def eliminar_poblacion(self, poblacion_id: str) -> bool:
        with obtener_conexion(self.ruta_bd) as conn:
            cur = conn.execute("DELETE FROM poblaciones WHERE id = ?", (poblacion_id,))
            return cur.rowcount > 0

    def poblacion_tiene_escenarios(self, poblacion_id: str) -> bool:
        with obtener_conexion(self.ruta_bd) as conn:
            fila = conn.execute(
                "SELECT COUNT(*) AS cnt FROM escenarios WHERE poblacion_id = ?",
                (poblacion_id,),
            ).fetchone()
            return bool(fila and fila["cnt"] > 0)

    def actualizar_consumidores_poblacion(
        self,
        poblacion_id: str,
        consumidores: list[Consumidor],
        resumen: ResumenPoblacion,
    ) -> DetallePoblacion | None:
        existente = self.obtener_poblacion(poblacion_id)
        if not existente:
            return None
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                """
                UPDATE poblaciones
                SET consumidores_json = ?, resumen_json = ?
                WHERE id = ?
                """,
                (
                    json.dumps([c.model_dump() for c in consumidores]),
                    resumen.model_dump_json(),
                    poblacion_id,
                ),
            )
        return DetallePoblacion(
            id=existente.id,
            nombre=existente.nombre,
            preset=existente.preset,
            semilla=existente.semilla,
            tamano=len(consumidores),
            creado_en=existente.creado_en,
            resumen=resumen,
            configuracion=existente.configuracion,
            consumidores=consumidores,
        )

    # --- Productos ---
    def listar_productos(self, incluir_inactivos: bool = False) -> list[Producto]:
        with obtener_conexion(self.ruta_bd) as conn:
            consulta = "SELECT datos_json FROM productos"
            if not incluir_inactivos:
                consulta += " WHERE activo = 1"
            consulta += " ORDER BY creado_en ASC"
            filas = conn.execute(consulta).fetchall()
        return [Producto.model_validate_json(r["datos_json"]) for r in filas]

    def obtener_producto(self, producto_id: str) -> Producto | None:
        with obtener_conexion(self.ruta_bd) as conn:
            r = conn.execute("SELECT datos_json FROM productos WHERE id = ?", (producto_id,)).fetchone()
        return Producto.model_validate_json(r["datos_json"]) if r else None

    def crear_producto(self, p_in: EntradaProducto) -> Producto:
        pid = f"prod-{uuid.uuid4().hex[:8]}"
        ahora = _ahora_iso()
        rec = Producto(id=pid, activo=True, creado_en=ahora, actualizado_en=ahora, **p_in.model_dump())
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                """
                INSERT INTO productos (id, nombre, categoria, marca, precio, costo_unitario, activo, datos_json, creado_en, actualizado_en)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
                """,
                (
                    rec.id,
                    rec.nombre,
                    rec.categoria,
                    rec.marca,
                    rec.precio,
                    rec.costo_unitario,
                    rec.model_dump_json(),
                    ahora,
                    ahora,
                ),
            )
        return rec

    def actualizar_producto(self, producto_id: str, p_in: EntradaProducto) -> Producto | None:
        existente = self.obtener_producto(producto_id)
        if not existente:
            return None
        ahora = _ahora_iso()
        actualizado = Producto(
            id=existente.id,
            activo=existente.activo,
            creado_en=existente.creado_en,
            actualizado_en=ahora,
            **p_in.model_dump(),
        )
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                """
                UPDATE productos
                SET nombre=?, categoria=?, marca=?, precio=?, costo_unitario=?, datos_json=?, actualizado_en=?
                WHERE id=?
                """,
                (
                    actualizado.nombre,
                    actualizado.categoria,
                    actualizado.marca,
                    actualizado.precio,
                    actualizado.costo_unitario,
                    actualizado.model_dump_json(),
                    ahora,
                    producto_id,
                ),
            )
        return actualizado

    def duplicar_producto(self, producto_id: str) -> Producto | None:
        existente = self.obtener_producto(producto_id)
        if not existente:
            return None
        datos = existente.model_dump(exclude={"id", "activo", "creado_en", "actualizado_en"})
        datos["nombre"] = f"{existente.nombre} (copia)"
        return self.crear_producto(EntradaProducto.model_validate(datos))

    def desactivar_producto(self, producto_id: str) -> bool:
        existente = self.obtener_producto(producto_id)
        if not existente:
            return False
        ahora = _ahora_iso()
        archivado = existente.model_copy(update={"activo": False, "actualizado_en": ahora})
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                "UPDATE productos SET activo=0, datos_json=?, actualizado_en=? WHERE id=?",
                (archivado.model_dump_json(), ahora, producto_id),
            )
        return True

    # --- Escenarios / Simulaciones ---
    def guardar_escenario(
        self,
        solicitud: SolicitudSimulacion,
        eventos: list[EventoSimulacion],
        resultados: list[ResultadoConsumidor],
        metricas: MetricasSimulacion,
    ) -> DetalleEscenario:
        sid = f"esc-{uuid.uuid4().hex[:8]}"
        ahora = _ahora_iso()
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                """
                INSERT INTO escenarios (
                    id, nombre, poblacion_id, escenario_padre_id, tipo_experimento,
                    semilla, version_modelo, config_json, metricas_json, eventos_json, resultados_json, creado_en
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    sid,
                    solicitud.nombre,
                    solicitud.poblacion_id,
                    solicitud.escenario_padre_id,
                    solicitud.tipo_experimento,
                    solicitud.semilla,
                    SIMULATION_MODEL_VERSION,
                    solicitud.model_dump_json(),
                    metricas.model_dump_json(),
                    json.dumps([e.model_dump() for e in eventos]),
                    json.dumps([o.model_dump() for o in resultados]),
                    ahora,
                ),
            )
        return DetalleEscenario(
            id=sid,
            nombre=solicitud.nombre,
            poblacion_id=solicitud.poblacion_id,
            escenario_padre_id=solicitud.escenario_padre_id,
            tipo_experimento=solicitud.tipo_experimento,
            semilla=solicitud.semilla,
            version_modelo=SIMULATION_MODEL_VERSION,
            creado_en=ahora,
            metricas=metricas,
            configuracion=solicitud,
            eventos=eventos,
            resultados=resultados,
        )

    def listar_escenarios(self, poblacion_id: str | None = None) -> list[ElementoEscenario]:
        with obtener_conexion(self.ruta_bd) as conn:
            if poblacion_id:
                filas = conn.execute(
                    """
                    SELECT id, nombre, poblacion_id, escenario_padre_id, tipo_experimento,
                           semilla, version_modelo, metricas_json, creado_en
                    FROM escenarios WHERE poblacion_id = ? ORDER BY creado_en DESC
                    """,
                    (poblacion_id,),
                ).fetchall()
            else:
                filas = conn.execute(
                    """
                    SELECT id, nombre, poblacion_id, escenario_padre_id, tipo_experimento,
                           semilla, version_modelo, metricas_json, creado_en
                    FROM escenarios ORDER BY creado_en DESC
                    """
                ).fetchall()
        return [
            ElementoEscenario(
                id=r["id"],
                nombre=r["nombre"],
                poblacion_id=r["poblacion_id"],
                escenario_padre_id=r["escenario_padre_id"],
                tipo_experimento=r["tipo_experimento"],
                semilla=r["semilla"],
                version_modelo=r["version_modelo"],
                creado_en=r["creado_en"],
                metricas=MetricasSimulacion.model_validate_json(r["metricas_json"]),
            )
            for r in filas
        ]

    def obtener_escenario(self, escenario_id: str) -> DetalleEscenario | None:
        with obtener_conexion(self.ruta_bd) as conn:
            r = conn.execute("SELECT * FROM escenarios WHERE id = ?", (escenario_id,)).fetchone()
        if not r:
            return None
        return DetalleEscenario(
            id=r["id"],
            nombre=r["nombre"],
            poblacion_id=r["poblacion_id"],
            escenario_padre_id=r["escenario_padre_id"],
            tipo_experimento=r["tipo_experimento"],
            semilla=r["semilla"],
            version_modelo=r["version_modelo"],
            creado_en=r["creado_en"],
            metricas=MetricasSimulacion.model_validate_json(r["metricas_json"]),
            configuracion=SolicitudSimulacion.model_validate_json(r["config_json"]),
            eventos=[EventoSimulacion.model_validate(item) for item in json.loads(r["eventos_json"])],
            resultados=[ResultadoConsumidor.model_validate(item) for item in json.loads(r["resultados_json"])],
        )

    def eliminar_escenario(self, escenario_id: str) -> bool:
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                "UPDATE escenarios SET escenario_padre_id = NULL WHERE escenario_padre_id = ?",
                (escenario_id,),
            )
            cur = conn.execute("DELETE FROM escenarios WHERE id = ?", (escenario_id,))
        return cur.rowcount > 0

    # --- Ejecuciones ML ---
    def guardar_ejecucion_ml(
        self,
        metricas: MetricasModeloML,
        poblacion_id: str,
        escenario_id: str | None,
        config_dict: dict[str, Any],
        modelo_binario: bytes,
    ) -> None:
        with obtener_conexion(self.ruta_bd) as conn:
            conn.execute(
                """
                INSERT INTO ejecuciones_ml (
                    id, estudio, poblacion_id, escenario_id, algoritmo, config_json,
                    metricas_json, advertencias_json, columnas_variables_json, columnas_excluidas_json,
                    modelo_binario, creado_en
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    metricas.modelo_id,
                    metricas.estudio,
                    poblacion_id,
                    escenario_id,
                    metricas.algoritmo,
                    json.dumps(config_dict),
                    metricas.model_dump_json(),
                    json.dumps(metricas.advertencias),
                    json.dumps(metricas.columnas_variables),
                    json.dumps(metricas.columnas_excluidas),
                    modelo_binario,
                    metricas.creado_en,
                ),
            )

    def listar_ejecuciones_ml(self) -> list[dict[str, Any]]:
        with obtener_conexion(self.ruta_bd) as conn:
            filas = conn.execute(
                "SELECT id, estudio, poblacion_id, escenario_id, algoritmo, metricas_json, creado_en FROM ejecuciones_ml ORDER BY creado_en DESC LIMIT 40"
            ).fetchall()
        return [
            {
                "id": r["id"],
                "estudio": r["estudio"],
                "poblacion_id": r["poblacion_id"],
                "escenario_id": r["escenario_id"],
                "algoritmo": r["algoritmo"],
                "metricas": MetricasModeloML.model_validate_json(r["metricas_json"]).model_dump(),
                "creado_en": r["creado_en"],
            }
            for r in filas
        ]

    def obtener_ejecucion_ml(self, modelo_id: str) -> dict[str, Any] | None:
        with obtener_conexion(self.ruta_bd) as conn:
            r = conn.execute("SELECT * FROM ejecuciones_ml WHERE id = ?", (modelo_id,)).fetchone()
        if not r:
            return None
        return {
            "id": r["id"],
            "estudio": r["estudio"],
            "poblacion_id": r["poblacion_id"],
            "escenario_id": r["escenario_id"],
            "algoritmo": r["algoritmo"],
            "configuracion": json.loads(r["config_json"]),
            "metricas": MetricasModeloML.model_validate_json(r["metricas_json"]),
            "modelo_binario": bytes(r["modelo_binario"]),
            "creado_en": r["creado_en"],
        }
