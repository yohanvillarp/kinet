# Revisión de Arquitectura Frontend (FSD) — Fase 01

Este documento audita la implementación actual de **Feature-Sliced Design (FSD v2.1)** en `apps/web` y establece las directrices para integrar las dependencias recién instaladas y las futuras capacidades del laboratorio comercial sin degradar la arquitectura.

**Referencia oficial:** https://feature-sliced.design/docs

---

## 1. Estado actual de FSD en `apps/web`

### Estructura verificada
```text
apps/web/src/
├── app/
│   ├── providers/        # Providers globales (QueryClientProvider, MotionConfig, Router)
│   ├── styles/index.css  # Punto de entrada Tailwind CSS v4 (@import "tailwindcss";)
│   ├── App.tsx           # Componente raíz
│   └── main.tsx          # Entry point referenciado desde index.html
├── pages/
│   └── home/
│       ├── ui/HomePage.tsx
│       └── index.ts      # Public API del slice
├── widgets/              # Vacío (.gitkeep) — reservado para bloques compuestos reutilizables
├── features/             # Vacío (.gitkeep) — reservado para interacciones de usuario
├── entities/             # Vacío (.gitkeep) — reservado para modelos de dominio
└── shared/
    ├── api/              # Cliente HTTP base y configuración de fetch
    ├── assets/           # Recursos estáticos compartidos
    ├── config/           # Constantes y variables de entorno
    ├── lib/              # Utilidades puras (cn, PRNG con semilla, formateadores)
    └── ui/               # Primitivas UI y wrappers base (ej. EChart, CanvasViewport)
```

### Configuración de alias e importaciones
- **Vite (`apps/web/vite.config.ts`):** `resolve.alias['@'] = fileURLToPath(new URL('./src', import.meta.url))`.
- **TypeScript (`apps/web/tsconfig.app.json`):** `"paths": { "@/*": ["./src/*"] }` (compatible con TypeScript 7 sin `baseUrl` deprecado).
- **Entrypoint (`apps/web/index.html`):** `/src/app/main.tsx`.
- **Compilador React:** React Compiler habilitado vía `@rolldown/plugin-babel` + `babel-plugin-react-compiler`.

---

## 2. Reglas de arquitectura y restricciones entre capas

### Jerarquía estricta de importaciones (unidireccional)
```text
app  ──▶  pages  ──▶  widgets  ──▶  features  ──▶  entities  ──▶  shared
```

1. **Dirección de dependencias:** Un módulo solo puede importar de capas estrictamente inferiores. Nunca se permiten importaciones hacia arriba ni entre slices hermanos de la misma capa (salvo cross-imports explícitos y excepcionales en `entities` mediante la notación `@x` de FSD v2.1).
2. **Public API obligatoria:** Todo slice en `pages`, `widgets`, `features` y `entities` expone su interfaz pública a través de `index.ts`. Queda prohibido importar archivos internos de otro slice (por ejemplo, `@/entities/consumer/model/store` es inválido; debe ser `@/entities/consumer`).
3. **Protección de `shared`:** `shared` contiene únicamente infraestructura agnóstica al dominio (componentes UI base, wrapper ligero de ECharts, utilidad `cn` con `clsx` + `tailwind-merge`, utilidades de exportación CSV con `papaparse`, PRNG determinista con `d3-random`). **Nunca** debe almacenar lógica de negocio del sector calzado ni estado de simulaciones.
4. **Desacoplamiento entre motor y presentación:**
   - La lógica matemática/estadística y las reglas de simulación viven en módulos puros (`model/` o `lib/`), sin dependencias de React ni del DOM.
   - El renderizado Canvas/SVG consume snapshots o suscripciones imperativas desde el controlador de simulación.
   - Los componentes React gestionan controles, accesibilidad, layout y lectura de métricas agregadas.

---

## 3. Mapa tentativo de ubicación FSD para futuras capacidades

*(Referencia orientativa para Fase 02+; no crear estos slices prematuramente hasta iniciar su implementación).*

| Capa | Ejemplos de slices futuros | Dependencias principales usadas |
| :--- | :--- | :--- |
| `app` | `providers/QueryProvider`, `providers/MotionProvider`, `routes/` | `@tanstack/react-query`, `motion` |
| `pages` | `population-lab`, `product-lab`, `market-simulator`, `marketing-lab`, `ml-lab` | Composición de `widgets` y `features` |
| `widgets` | `population-canvas`, `simulation-stage`, `scenario-comparison-board`, `ml-metrics-panel` | `d3-force`, `d3-quadtree`, `echarts`, `motion` |
| `features` | `generate-population`, `filter-consumers`, `configure-product`, `control-simulation`, `run-campaign`, `export-dataset` | `react-hook-form`, `zod`, `@hookform/resolvers`, `papaparse` |
| `entities` | `consumer`, `footwear-product`, `market-scenario`, `campaign`, `ml-experiment` | `zustand`, `zod`, `d3-array`, `d3-random` |
| `shared` | `ui/EChart`, `ui/DataTable`, `lib/cn`, `lib/prng`, `lib/csv`, `api/client` | `echarts/core`, `@tanstack/react-table`, `@tanstack/react-virtual`, `clsx`, `tailwind-merge`, `lucide-react` |

---

## 4. Recomendaciones de integración para Fase 02

1. **Mantener estado local primero:** Usar `useState` / `useReducer` para estado efímero de UI (tabs, tooltips, filtros locales). Reservar `zustand` para estado compartido entre paneles (población activa, semilla, estado de reproducción del simulador, escenarios comparados).
2. **Alineación con React Compiler:** Aprovechar el React Compiler ya configurado; evitar optimizaciones manuales prematuras (`useMemo`/`useCallback`) salvo en límites imperativos (refs de Canvas, instancias de ECharts o motores `d3-force`).
3. **Contratos con el backend Python/Scikit-learn:** Validar todas las respuestas del futuro backend mediante esquemas `zod` en la capa de `entities/*/api` o `features/*/api`, integrados con `@tanstack/react-query`.
4. **Linter y fronteras de arquitectura:** En Fase 02, evaluar reglas adicionales de `oxlint` (o validación de imports) para detectar automáticamente violaciones de fronteras entre capas FSD y dependencias circulares.
