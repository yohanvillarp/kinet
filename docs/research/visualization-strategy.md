# Estrategia de Visualización, Animación y Simulación — Fase 01

Este documento define cómo se integrarán Motion, D3, Apache ECharts, SVG, Canvas 2D y (eventualmente) PixiJS y Web Workers en Kinet, así como los principios de diseño que guiarán las futuras interfaces.

---

## 1. Principios de diseño del laboratorio

1. **Identidad de laboratorio interactivo, no ERP:** Las pantallas deben invitar a experimentar, ajustar parámetros y observar efectos en tiempo real, evitando formularios administrativos rígidos o dashboards estáticos.
2. **Visualizaciones reactivas:** Cada filtro, slider o cambio de escenario debe reflejarse visualmente sobre la población y las métricas.
3. **Movimiento con función informativa:** Las animaciones deben comunicar transiciones reales de estado (reagrupación de segmentos, flujo de agentes del embudo, cambio de distribución), nunca ser ruido decorativo.
4. **Lúdico sin ser infantil:** Estética científica, precisa, dinámica y táctil, con identidad visual propia y sin saturación de tarjetas, gradientes genéricos ni sombras excesivas.
5. **Accesibilidad y movimiento reducido:** Respetar estrictamente `prefers-reduced-motion` (tanto en CSS como mediante `<MotionConfig reducedMotion="user">` de Motion). Utilizar paletas accesibles (contraste WCAG AA, diferenciación apta para daltonismo) y reforzar siempre el color con forma, posición, patrón o etiqueta.
6. **Transparencia epistemológica de los datos:** Diferenciar visualmente en toda la interfaz:
   - **Datos sintéticos** (perfiles generados por distribuciones configurables).
   - **Resultados simulados** (comportamiento emergente del motor de agentes).
   - **Predicciones de ML** (probabilidades y clasificaciones provenientes de Scikit-learn).

---

## 2. Matriz de responsabilidades por tecnología

| Capa visual / Capacidad | Tecnología principal | Cuándo usarla | Qué evitar |
| :--- | :--- | :--- | :--- |
| Microtransiciones simples (hover, focus, colores, opacidad) | **CSS / Tailwind CSS v4** | Estados de botones, badges, paneles simples. | Usar JS/Motion para transiciones triviales de color o borde. |
| Transiciones de layout, gestos, paneles y entrada/salida | **Motion (`motion/react`)** | Cambios de vista, paneles inspectores, reordenamiento de controles, tarjetas comparativas con `layoutId`. | Animar cientos de nodos de simulación con componentes `<motion.circle>`. |
| Física espacial, escalas y estadística en cliente | **D3 modular (`d3-force`, `d3-scale`, `d3-array`, `d3-quadtree`, `d3-shape`, `d3-interpolate`, `d3-random`)** | Cálculo de posiciones de consumidores, fuerzas de agrupación por atributo, colisiones, binning, hit-testing espacial y PRNG con semilla. | Instalar `d3-selection`/`d3-transition` o mutar nodos DOM gestionados por React. |
| Gráficos estadísticos y de ML | **Apache ECharts (`echarts/core`)** | Histogramas, scatter plots, líneas/áreas, barras apiladas, diagramas de Sankey, heatmaps, matrices de confusión, embudos de conversión y radar. | Importar el bundle monolítico completo `import * as echarts from 'echarts'`; usar siempre registro modular + carga diferida (`React.lazy`). |
| Renderizado de población pequeña/media (< 300 nodos) | **SVG controlado por React** | Vistas exploratorias donde cada nodo requiere foco por teclado, tooltips nativos y máxima nitidez vectorial. | Renderizar > 500–800 nodos animados por frame en SVG (cuello de botella de DOM/layout). |
| Renderizado de simulaciones activas (300 – 3.000 agentes) | **HTML5 Canvas 2D + `d3-quadtree`** | Simulador de mercado en tiempo real con movimiento continuo, agrupaciones dinámicas y selección por puntero vía quadtree. | Re-renderizar el árbol React en cada tick de `requestAnimationFrame`. |
| Renderizado masivo (> 3.000 agentes / efectos de partículas) | **PixiJS (`pixi.js` v8) — Diferido** | Simulaciones de alta densidad que excedan el presupuesto de frame de Canvas 2D. | Introducir WebGL/WebGPU prematuramente antes de medir cuellos de botella reales. |

---

## 3. Comparativa: SVG vs Canvas 2D vs PixiJS (WebGL/WebGPU)

| Criterio | SVG (React) | HTML5 Canvas 2D | PixiJS v8 (WebGL / WebGPU) |
| :--- | :--- | :--- | :--- |
| Capacidad fluida a 60 FPS (animación continua) | ~100 – 300 elementos | ~500 – 3.000 agentes | 10.000 – 100.000+ sprites/partículas |
| Accesibilidad nativa y DOM | Excelente (ARIA, foco por nodo) | Requiere capa semántica paralela / tabla alternativa | Requiere capa semántica paralela |
| Hit-testing e interacción | Nativo del navegador | Manual eficiente con `d3-quadtree` | Nativo de escena (event system de PixiJS) |
| Integración con `d3-force` | Directa (React lee coordenadas o refs) | Directa (loop `requestAnimationFrame` dibuja posiciones) | Directa (actualización de sprites/ParticleContainer por tick) |
| Consumo de memoria / GPU | Alto con muchos nodos DOM | Bajo y predecible | Requiere contexto WebGL/WebGPU; cuidado en móviles de gama baja |
| Costo de mantenimiento / bundle | Muy bajo (0 KB extra) | Muy bajo (0 KB extra) | Medio-alto (~150–250 KB gzip + gestión de texturas/context loss) |

### Criterios objetivos para incorporar PixiJS en el futuro
PixiJS **no se instala en Fase 01**. Su incorporación solo se justificará si en pruebas reales con datos del simulador ocurre al menos uno de los siguientes escenarios:
1. Se requiere simular y renderizar simultáneamente **> 3.000 agentes activos** con movimiento continuo.
2. El tiempo de pintado en Canvas 2D supera consistentemente **8 ms por frame** (poniendo en riesgo el presupuesto de 16.6 ms / 60 FPS en escritorio o 30–60 FPS en móvil).
3. Se requieren sistemas de partículas complejos, shaders personalizados o zoom/pan masivo sobre decenas de miles de puntos que Canvas 2D no sostenga sin degradación.

---

## 4. Estrategia de integración de D3 + React sin conflictos de DOM

- **Regla de oro:** React es dueño del DOM; D3 es un motor matemático puro.
- Para vistas **SVG** (< 300 nodos): React calcula coordenadas/paths mediante funciones puras (`d3-scale`, `d3-shape`, `d3-array`) y renderiza los elementos `<svg>` de forma declarativa.
- Para simulaciones **Canvas 2D** (300 – 3.000 agentes):
  - React monta el `<canvas>` mediante `useRef` y gestiona controles UI (play, pause, velocidad, semilla).
  - La instancia de `d3-force` vive fuera del estado de React (en un controlador/engine desacoplado) y dibuja en el contexto 2D dentro de `requestAnimationFrame`.
  - La interacción (hover/click sobre un consumidor) consulta un `d3-quadtree` reconstruido solo cuando cambia la posición o al pausar, evitando re-renders de React a 60 Hz.

---

## 5. Estrategia de Apache ECharts modular y carga diferida

Para mantener el bundle inicial liviano:
1. Registrar únicamente los módulos necesarios desde `echarts/core` (`CanvasRenderer`, `BarChart`, `ScatterChart`, `LineChart`, `SankeyChart`, `HeatmapChart`, `FunnelChart`, `RadarChart`, `TooltipComponent`, `GridComponent`, `VisualMapComponent`, `LegendComponent`).
2. Cargar los widgets de visualización estadística mediante `React.lazy` + `Suspense` por laboratorio/ruta.
3. Envolver ECharts en un componente base ligero en `shared/ui` que gestione inicialización segura bajo React 19 `StrictMode`, `ResizeObserver` y limpieza (`chart.dispose()`).

---

## 6. Uso futuro de Web Workers

Cuando la simulación comercial incorpore reglas de decisión complejas o poblaciones grandes:
- **Separación de hilos:** Mover el loop de cómputo de `d3-force` y las transiciones probabilísticas de estado (conocimiento → interés → consideración → compra/abandono) a un **Web Worker** nativo de Vite (`new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`).
- **Transferencia eficiente:** Intercambiar posiciones (`Float32Array`) y estados (`Uint8Array`) mediante `Transferable` (`ArrayBuffer`) para evitar serialización JSON costosa en cada tick.
- **CSV grandes:** `papaparse` ya soporta `worker: true` nativamente para parsear datasets extensos sin bloquear la interfaz.

---

## 7. Fuentes oficiales consultadas

- Motion for React: https://motion.dev/docs/react
- D3.js (Force, Scale, Array, Quadtree, Random): https://d3js.org/
- Apache ECharts (Tree-shaking / Core): https://echarts.apache.org/handbook/en/basics/import/
- PixiJS v8: https://pixijs.com/8.x/guides
- Vite Web Workers: https://vite.dev/guide/features.html#web-workers
