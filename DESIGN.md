---
name: Kinet
description: Laboratorio interactivo de simulación comercial e investigación de mercado para el sector del calzado
colors:
  studio-bg: "#eef1f4"
  surface: "#f6f8fa"
  panel: "#ffffff"
  stage-dark: "#16191d"
  stage-grid: "#252a32"
  ink: "#17181a"
  ink-muted: "#4b5563"
  rule: "#cfd7e0"
  terracotta: "#b93e18"
  terracotta-deep: "#993111"
  forest: "#1f6f50"
  sand: "#9a5b13"
  cobalt: "#1d4ed8"
  plum: "#6d28d9"
  slate: "#475569"
typography:
  display:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0em"
rounded:
  sm: "4px"
  md: "8px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
---

# Design System: Kinet (Dirección Artística Provisional v2)

> **Estado:** Dirección artística provisional revisada para eliminar la apariencia administrativa/ERP y consolidar un entorno de laboratorio visual interactivo.

## Overview

**Creative North Star: "Mesa de Experimentación y Atlas de Población"**

El Laboratorio de Población utiliza una superficie clara y cálida de laboratorio editorial (`#f7f8fa` con retícula geométrica sutil `#dce1e8` sobre marco exterior `#eef1f4`), donde figuras humanas vectoriales de alta legibilidad, colores armónicos sin estereotipos demográficos y paneles contextuales animados (`Motion`) flotan sobre un espacio de trabajo ajustado a `100dvh` sin scroll vertical en escritorio.

La navegación usa una barra superior compacta con la identidad del producto y enlaces de ruta a los seis módulos. En `/poblaciones`, el lienzo ocupa toda la superficie disponible y los paneles de configuración, inspección/edición y análisis estadístico se superponen sin redimensionar el `<canvas>` ni provocar parpadeos.

## Colors

- **Exteriores cálidos:** Studio Canvas (`#efece6`), Paper Surface (`#f8f6f1`), Elevated White (`#ffffff`), Hairline Rule (`#d8d2c7`).
- **Lienzo de simulación:** Stage Charcoal (`#16191d`), Stage Grid (`#252a32`), Stage Ink (`#f1f5f9`), Stage Muted (`#94a3b8`).
- **Acento principal:** Terracotta (`#d95328`, hover `#b8401b`) para acciones de ejecución y compras confirmadas.
- **Paleta de datos (alto contraste sobre lienzo oscuro y claro):**
  - Verde natural (`#2f7d57` / `#34d399` en lienzo oscuro): datos sintéticos, interés y población.
  - Arena / Ámbar (`#c2872e` / `#f59e0b`): sensibilidad al precio, abandono y advertencias.
  - Cobalto (`#2b6cb0` / `#60a5fa`): resultados simulados y consideración.
  - Ciruela (`#7c3aed` / `#c084fc`): modelos y predicciones de Machine Learning.
  - Terracota (`#d95328` / `#fb7145`): compras concretadas y énfasis activo.

## Typography

- `Space Grotesk` para títulos concisos y etiquetas de marca.
- `IBM Plex Sans` para controles, etiquetas de interfaz y lectura general (mínimo `12px` en toda la aplicación).
- `IBM Plex Mono` con `tabular-nums` exclusivamente para datos, métricas, semillas, precios en `S/` y tablas.

## Layout

- **Barra superior compacta:** marca y enlaces activos de los seis módulos mediante rutas del navegador. La marca abre Inicio; filtros y selecciones compartibles se reflejan en la URL.
- **Inicio:** continuación de poblaciones y escenarios existentes, accesos a los módulos, creación de población y carga de demostración con confirmación cuando ya hay datos.
- **Superficie protagonista sin encabezados redundantes:** cada laboratorio abre directamente en su herramienta central con paneles laterales colapsables y controles al alcance sin scroll vertical innecesario.
- **Composiciones diferenciadas por actividad:**
  - *Población:* lienzo oscuro interactivo con zoom/pan, glifos humanos/puntos/agregado, barra inferior de agrupación e inspector plegable.
  - *Productos:* galería visual con 10 ilustraciones SVG propias por categoría, inspector/editor contextual y vista tabla alternativa.
  - *Mercado:* escenario espacial por etapas del embudo con siluetas de productos, línea de tiempo y reproducción real de eventos.
  - *Experimentos:* doble lienzo sincronizado A vs B clasificando compradores (Ambos / Solo A / Solo B / Ninguno) más análisis de margen.
  - *Datos:* tabla investigativa con columna ID fija, selector compacto de columnas y panel de vista previa estadística por columna.
  - *Modelos:* diagrama visual interactivo del pipeline real (Datos → Preprocesamiento → División → Algoritmos → Evaluación) antes y después de entrenar.
- **Productos:** catálogo de ancho completo con galería o tabla. La comparación se inicia desde los productos seleccionados, ocupa una ruta propia y conserva selección y filtros al volver.
- **Rutas de entidad:** `/productos/:id` muestra el detalle del producto, `/mercado/:id` abre un escenario guardado y `/experimentos/:id` abre una variante para analizarla frente a su referencia.
- **Persistencia de contexto:** React Router contiene navegación; TanStack Query conserva el estado remoto y Zustand persiste solo las selecciones de población y escenarios entre páginas y recargas. La ruta no se guarda en el store.

## Elevation & Depth

Superficies planas con contraste tonal y bordes finos de 1 px. Sin glassmorphism decorativo ni sombras excesivas.

## Shapes

Radios sobrios (`4px`–`8px`). Sin tarjetas anidadas ni badges decorativos.

## Components

Controles compactos personalizados, sliders táctiles, barras de herramientas flotantes sobre el lienzo y paneles colapsables.

## Do's and Don'ts

- **Do:** Mantener simulación D3, ResizeObserver y estado de hover completamente desacoplados del re-render de React para garantizar 0 parpadeos.
- **Do:** Diferenciar siempre datos sintéticos, resultados simulados y predicciones de ML.
- **Don't:** No volver a layouts tipo ERP con barras laterales pesadas, tablas como experiencia única de productos ni rectángulos vacíos previos al entrenamiento ML.
