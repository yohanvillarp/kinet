# Evaluación de Dependencias — Fase 01

**Proyecto:** Kinet (`apps/web`)  
**Stack base:** React `19.3.1`, TypeScript `~7.0.2`, Vite `8.4.3`, Tailwind CSS `4.3.5`, Oxlint `1.97.0`, Node.js `v24.21.0`, npm `11.19.0`.

Este documento registra la evaluación técnica de las dependencias seleccionadas, diferidas y descartadas para el laboratorio interactivo de investigación de mercado en el sector del calzado.

---

## 1. Dependencias instaladas (Producción)

| Paquete | Versión instalada | Licencia | Compatibilidad React 19 / Vite 8 | Responsabilidad principal | Documentación oficial |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `motion` | `^15.0.2` | MIT | `react: ^18 \|\| ^19` | Animaciones de layout, gestos, microinteracciones y transiciones de entrada/salida (`motion/react`). | https://motion.dev/docs/react |
| `d3-force` | `^3.0.1` | ISC | Independiente (ESM puro) | Simulación física de fuerzas, colisiones y agrupaciones de consumidores sintéticos. | https://d3js.org/d3-force |
| `d3-scale` | `^4.0.3` | ISC | Independiente (ESM puro) | Escalas cuantitativas, ordinales y de color para mapeo de atributos. | https://d3js.org/d3-scale |
| `d3-array` | `^3.2.5` | ISC | Independiente (ESM puro) | Agregaciones estadísticas, cuantiles, histogramas (`bin`) y estadísticas descriptivas. | https://d3js.org/d3-array |
| `d3-quadtree` | `^3.0.2` | ISC | Independiente (ESM puro) | Indexación espacial rápida (hit-testing y búsqueda de vecinos cercanos en Canvas/SVG). | https://d3js.org/d3-quadtree |
| `d3-shape` | `^3.2.1` | ISC | Independiente (ESM puro) | Generadores geométricos puros (arcos, curvas, áreas) para visualizaciones personalizadas. | https://d3js.org/d3-shape |
| `d3-interpolate` | `^3.0.2` | ISC | Independiente (ESM puro) | Interpolación numérica y cromática para transiciones suaves entre distribuciones. | https://d3js.org/d3-interpolate |
| `d3-random` | `^3.0.2` | ISC | Independiente (ESM puro) | Distribuciones probabilísticas (`normal`, `logNormal`, `beta`, `binomial`) con soporte de PRNG con semilla (`source(d3.randomLcg(seed))`). | https://d3js.org/d3-random |
| `echarts` | `^6.1.0` | Apache-2.0 | Independiente (ESM modular) | Gráficos estadísticos (histogramas, dispersión, líneas/áreas, barras apiladas, Sankey, heatmaps, matrices de confusión, embudos, radar). | https://echarts.apache.org/en/index.html |
| `lucide-react` | `^1.91.0` | ISC | `react: ^16.5 \|\| ^17 \|\| ^18 \|\| ^19` | Iconografía SVG tree-shakable y consistente. | https://lucide.dev/guide/packages/lucide-react |
| `clsx` | `^2.1.1` | MIT | Independiente | Composición condicional de nombres de clase CSS. | https://github.com/lukeed/clsx |
| `tailwind-merge` | `^3.7.3` | MIT | Compatible con Tailwind v4 | Resolución determinista de conflictos entre utilidades Tailwind CSS. | https://github.com/dcastil/tailwind-merge |
| `@tanstack/react-table` | `^9.3.1` | MIT | `react: >=18` | Tablas headless para exploración, ordenamiento y filtrado de datasets. | https://tanstack.com/table/latest |
| `@tanstack/react-virtual` | `^3.15.0` | MIT | `react: ^16.8–^19` | Virtualización de filas/listas extensas de consumidores y registros. | https://tanstack.com/virtual/latest |
| `zustand` | `^5.1.0` | MIT | `react: >=18` | Estado compartido ligero para parámetros de simulación, reproducción y escenarios. | https://zustand.docs.pmnd.rs/ |
| `zod` | `^4.6.7` | MIT | Independiente | Validación de esquemas de configuración de experimentos, productos y contratos API. | https://zod.dev/ |
| `react-hook-form` | `^7.93.0` | MIT | `react: ^16.8–^19` | Formularios complejos con validación eficiente y mínimos re-renders. | https://react-hook-form.com/ |
| `@hookform/resolvers` | `^7.0.20` | MIT | Soporta `zod: ^3.25 \|\| ^4.0` | Integración oficial de esquemas Zod v4 con React Hook Form. | https://github.com/react-hook-form/resolvers |
| `@tanstack/react-query` | `^5.108.7` | MIT | `react: ^18 \|\| ^19` | Sincronización, caché y gestión de peticiones hacia el futuro backend Python/Scikit-learn. | https://tanstack.com/query/latest |
| `papaparse` | `^5.7.2` | MIT | Independiente | Importación y exportación CSV eficiente en navegador (incluye soporte de Web Workers). | https://www.papaparse.com/ |

---

## 2. Dependencias instaladas (Desarrollo y Pruebas)

| Paquete | Versión instalada | Licencia | Responsabilidad |
| :--- | :--- | :--- | :--- |
| `vitest` | `^5.1.2` | MIT | Runner de pruebas unitarias e integración nativo para Vite 8 (`vite: ^6.4 \|\| ^7 \|\| ^8`). |
| `jsdom` | `^31.3.0` | MIT | Entorno DOM para pruebas de componentes React. |
| `@testing-library/react` | `^16.3.3` | MIT | Pruebas centradas en comportamiento e interacción de usuario (`react: ^18 \|\| ^19`). |
| `@testing-library/dom` | `^10.4.2` | MIT | Utilidades base de consulta DOM accesibles. |
| `@testing-library/user-event` | `^14.6.15` | MIT | Simulación realista de eventos de usuario (teclado, puntero, formularios). |
| `@testing-library/jest-dom` | `^8.0.0` | MIT | Matchers semánticos de accesibilidad y DOM. |
| `@types/d3-{force,scale,array,quadtree,shape,interpolate,random}` | Ver `package.json` | MIT | Definiciones TypeScript estrictas para los módulos D3 seleccionados. |
| `@types/papaparse` | `^5.5.3` | MIT | Definiciones TypeScript para PapaParse. |

---

## 3. Decisiones técnicas clave

### 3.1. Módulos individuales de D3 vs paquete `d3` completo
Se instalaron **únicamente los 7 módulos matemáticos y físicos de D3** (`d3-force`, `d3-scale`, `d3-array`, `d3-quadtree`, `d3-shape`, `d3-interpolate`, `d3-random`) en lugar del meta-paquete `d3` (`v7.9.2`):
- **Prevención de conflictos con el DOM:** Al omitir `d3-selection` y `d3-transition`, se elimina estructuralmente el riesgo de que D3 y React manipulen simultáneamente los mismos nodos del DOM.
- **Bundle más ligero y explícito:** Cada módulo declara exactamente qué capacidad matemática se usa.
- **Reproducibilidad:** `d3-random` incluye `randomLcg(seed)`, permitiendo distribuciones estadísticas reproducibles sin dependencias extra.

### 3.2. `echarts` directo vs `echarts-for-react`
Se instaló `echarts` (`v6.1.0`) directamente y se **descartó `echarts-for-react`** (`v3.1.0`):
- ECharts 6 soporta importación modular (`echarts/core` + charts/components/renderers específicos), reduciendo drásticamente el tamaño del bundle.
- `echarts-for-react` envuelve la instancia completa por defecto y añade indirección innecesaria con `React.StrictMode` de React 19.
- En fases posteriores se construirá un adaptador ligero (~40 líneas) en `shared/ui` basado en `echarts/core` y `ResizeObserver`.

---

## 4. Dependencias diferidas (No instaladas en Fase 01)

| Paquete | Versión evaluada | Motivo para diferir | Criterio de incorporación |
| :--- | :--- | :--- | :--- |
| `pixi.js` / `@pixi/react` | `8.23.0` / `9.0.0` | No existe necesidad inmediata; Canvas 2D + `d3-force` cubre hasta ~2.000–3.000 agentes con fluidez. | Incorporar cuando se superen los umbrales de rendimiento documentados en `visualization-strategy.md` (>3.000 agentes simultáneos o caída sostenida <45 FPS). |
| `radix-ui` / `@base-ui/react` | `1.8.4` / `1.9.0` | Aún no se definen las primitivas interactivas del sistema de diseño (modales, sliders, popovers). | Seleccionar una sola biblioteca headless accesible al iniciar el sistema de diseño en Fase 02. |
| `@faker-js/faker` | `10.6.0` | Bundle pesado (~3 MB si no se restringe el locale). No debe sustituir el modelado estadístico ni duplicar la generación del backend Python. | Evaluar únicamente si el frontend requiere atributos auxiliares (nombres/etiquetas ficticias) de forma local sin backend. |
| `@playwright/test` | `1.66.0` | Aún no existen flujos de pantalla completos para E2E y descarga binarios de navegadores. | Incorporar al implementar las primeras vistas interactivas de los laboratorios. |
| `msw` | `3.0.11` | Aún no existen contratos HTTP del backend Python/Scikit-learn. | Incorporar al definir las rutas API de entrenamiento y simulación. |
| `rollup-plugin-visualizer` | `7.3.0` | Soporta Rolldown/Vite 8, pero el bundle actual es mínimo. | Incorporar cuando se integren los primeros gráficos ECharts y vistas pesadas para auditar chunks. |
| Exportadores Excel (`exceljs`) | — | CSV (`papaparse`) y JSON nativo cubren exportación/importación inicial. | Incorporar solo si surge requisito explícito de archivos `.xlsx` con formato. |

---

## 5. Dependencias descartadas

| Paquete(s) | Motivo del descarte |
| :--- | :--- |
| `gsap`, `react-spring`, `animejs` | Redundantes frente a `motion` + CSS nativo; evita fragmentación de motores de animación. |
| `recharts`, `chart.js`, `nivo`, `plotly.js` | Redundantes frente a Apache ECharts; ECharts cubre nativamente Sankey, heatmaps, matrices de confusión, embudos y radar en un solo motor. |
| `d3` (paquete completo) | Incluye módulos imperativos de DOM (`d3-selection`, `d3-transition`) que entran en conflicto con React 19. |
| `echarts-for-react` | Indirección innecesaria que dificulta el tree-shaking estricto con `echarts/core`. |
| `redux` / `@reduxjs/toolkit` | Complejidad excesiva frente a `zustand` + estado local de React + `@tanstack/react-query`. |
| Librerías de ML en JS (`ml.js`, `tensorflow.js`) | El entrenamiento y evaluación predictiva se ejecutará en Python + Scikit-learn en un backend independiente. |
| Frameworks UI opinados (MUI, Ant Design, Chakra) | Condicionan la identidad visual del laboratorio y colisionan con Tailwind CSS v4. |

---

## 6. Auditoría de seguridad

Tras la instalación de todas las dependencias de producción y desarrollo en `apps/web` (sin `--force` ni `--legacy-peer-deps`):
- **Paquetes totales auditados:** `212`
- **Vulnerabilidades detectadas (`npm audit`):** `0` (0 info, 0 low, 0 moderate, 0 high, 0 critical).
