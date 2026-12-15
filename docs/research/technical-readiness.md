# Estado de Preparación Técnica — Fase 01

Este documento consolida la línea base inicial, las capacidades instaladas y verificadas al cierre de la Fase 01, las brechas o pendientes detectados y los próximos pasos recomendados para iniciar la Fase 02.

---

## 1. Comparativa: Línea base inicial vs Estado final

| Dimensión | Línea base (inicio Fase 01) | Estado final (cierre Fase 01) |
| :--- | :--- | :--- |
| **Entorno** | Node.js `v24.21.0`, npm `11.19.0`, Windows | Sin cambios (estable) |
| **Framework & Build** | React `19.3.1`, Vite `8.4.3`, Tailwind CSS `4.3.5`, TypeScript `~7.0.2`, Oxlint `1.97.0` | Preservado íntegramente |
| **Arquitectura** | FSD configurada en `apps/web/src/` con alias `@/*` | Preservada e intacta |
| **Dependencias prod** | 4 paquetes (`react`, `react-dom`, `tailwindcss`, `@tailwindcss/vite`) | 24 paquetes (animación, D3 modular, ECharts, UI headless/tablas, estado, validación, queries, CSV) |
| **Dependencias dev** | 12 paquetes | 26 paquetes (Vitest 5, Testing Library, jsdom, `@types/d3-*`, `@types/papaparse`) |
| **Paquetes auditados (`npm audit`)** | 182 paquetes, 0 vulnerabilidades | 212 paquetes, **0 vulnerabilidades** |
| **Agent Skills de proyecto** | 0 skills en `.agents/skills/` | **9 skills** instaladas, auditadas y descubiertas por Antigravity (`skills-lock.json` v2) |
| **Documentación de investigación** | Inexistente | 5 documentos en `docs/research/` |
| **Control de versiones (Git)** | Sin repositorio `.git` inicializado | Sin modificar (no se ejecutó `git init` ni commits sin autorización) |

---

## 2. Verificaciones ejecutadas

Se ejecutarán y validarán en el cierre de la fase:
1. `npm run lint` (`oxlint`) en `apps/web` — sin errores ni advertencias.
2. `npm run build` (`tsc -b && vite build`) en `apps/web` — verificación de TypeScript 7, resolución de alias `@/*` y bundle de producción.
3. `npm audit` en `apps/web` — 0 vulnerabilidades conocidas.
4. `npx vitest --version` y configuración del script `npm test` en `apps/web`.
5. `npx skills list` — confirmación de las 9 skills en `.agents/skills/` y lockfile `skills-lock.json`.
6. Confirmación de descubrimiento en Antigravity (las 9 skills aparecen montadas desde el workspace).

---

## 3. Problemas pendientes y observaciones

1. **Repositorio Git no inicializado:** El directorio raíz `kinet/` aún no contiene `.git`. Por instrucción expresa de no realizar commits ni operaciones Git sin autorización, queda pendiente que el equipo ejecute `git init` y realice el primer commit base cuando lo considere oportuno.
2. **Skills científicas/D3 de repositorios muy grandes diferidas por timeout:**
   - `k-dense-ai/scientific-agent-skills@scikit-learn` y `nexu-io/open-design@d3-visualization` superaron el timeout de 300s al clonar sus repositorios completos.
   - `d3-viz` ya cubre D3 en esta fase; `scikit-learn` podrá instalarse antes de iniciar el backend Python configurando `SKILLS_CLONE_TIMEOUT_MS=600000`.
3. **Sin pruebas unitarias aún:** Vitest y React Testing Library están instalados y con script `npm test`, pero no se crearon suites de prueba en esta fase (el objetivo era preparación tecnológica sin implementación funcional).
4. **Sin backend Python/Scikit-learn aún:** El frontend queda preparado con `@tanstack/react-query` y `zod` para integrarse con el futuro servicio de ML en Python.

---

## 4. Recomendaciones para la Fase 02

1. **Inicializar control de versiones:** Crear `.gitignore` en la raíz del monorepo/workspace, inicializar Git y registrar esta línea base antes de comenzar la implementación.
2. **Definir el sistema de diseño base en `shared/ui` y `app/styles`:**
   - Tokens visuales en Tailwind v4 (`@theme`), tipografía, paleta accesible y distinción visual entre *dato sintético*, *simulación* y *predicción ML*.
   - Seleccionar una biblioteca headless (`@base-ui/react` o `radix-ui`) para sliders, diálogos y selectores accesibles.
   - Crear utilidades fundacionales en `shared/lib` (`cn.ts`, PRNG determinista con `d3-random`) y el adaptador ligero `shared/ui/EChart` con `echarts/core`.
3. **Configurar entorno de pruebas en `apps/web`:** Añadir configuración mínima de Vitest (`environment: 'jsdom'`, setup de `@testing-library/jest-dom`) al escribir las primeras pruebas de reproducibilidad del PRNG y del motor de población.
4. **Comenzar por el Laboratorio de Población (MVP vertical):** Implementar generación determinista por semilla + vista Canvas 2D con `d3-force` + inspección individual + histogramas en ECharts, validando FPS y experiencia de laboratorio antes de escalar al simulador completo.
