# Evaluación e Inventario de Agent Skills — Fase 01

Este documento registra la investigación, auditoría de seguridad, instalación y verificación de Agent Skills adquiridas con alcance de proyecto en `.agents/skills/` y fijadas mediante `skills-lock.json`.

**Fuentes consultadas:**
- Directorio Skills: https://skills.sh/
- CLI oficial de Agent Skills (`skills@1.11.0`): https://github.com/vercel-labs/skills
- Vercel Agent Skills: https://github.com/vercel-labs/agent-skills
- Anthropic Skills: https://github.com/anthropics/skills y https://github.com/anthropics/knowledge-work-plugins
- Feature-Sliced Design Skills: https://github.com/feature-sliced/skills
- Documentación de personalización de Antigravity (skill interna `agy-customizations`).

---

## 1. Skills instaladas y verificadas en el proyecto

Todas las skills fueron instaladas con:
`npx skills add <owner/repo> --skill <name> -p -a antigravity --copy --audit -y`

Ubicación local: `.agents/skills/<nombre>/`  
Lockfile de integridad: [skills-lock.json](file:///c:/Users/yohan/myspace/lab/active/kinet/skills-lock.json)

| Skill | Repositorio fuente | Commit (lockfile) | Licencia / Estrellas | Auditoría de seguridad (Gen / Socket / Snyk) | Categoría y utilidad para Kinet | Estado en Antigravity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `feature-sliced-design` | `feature-sliced/skills` | `0707f9e` | Org. oficial FSD (127 ★) | Safe / 0 alerts / Low Risk | Arquitectura FSD v2.1: reglas de capas, slices, Public API, `@x` cross-imports y ubicación de estado/assets. | Instalada y descubierta |
| `vercel-react-best-practices` | `vercel-labs/agent-skills` | `18e8440` | Vercel Labs (35.9K ★) | Safe / 0 alerts / Low Risk | Rendimiento en React 19: eliminación de waterfalls, re-renders, bundle size y memoización. | Instalada y descubierta |
| `vercel-composition-patterns` | `vercel-labs/agent-skills` | `18e8440` | Vercel Labs (35.9K ★) | Safe / 0 alerts / Low Risk | Composición de componentes escalables (compound components, evitar explosión de props booleanas). | Instalada y descubierta |
| `web-design-guidelines` | `vercel-labs/agent-skills` | `18e8440` | Vercel Labs (35.9K ★) | Safe / 0 alerts / Low Risk | Auditoría de interfaz web, accesibilidad, contraste, foco y ergonomía UI/UX. | Instalada y descubierta |
| `frontend-design` | `anthropics/skills` | `c82f95b` | Anthropic (208K ★, ver `LICENSE.txt`) | Safe / 0 alerts / Low Risk | Dirección visual distintiva e intencional; evita estéticas genéricas de plantilla. | Instalada y descubierta |
| `data-visualization` | `anthropics/knowledge-work-plugins` | `f25a35d` | Apache-2.0 (38K ★) | Safe / 0 alerts / Low Risk | Selección de gráficos, teoría del color accesible y buenas prácticas de visualización científica/estadística. | Instalada y descubierta |
| `d3-viz` | `chrisvoncsefalvay/claude-d3js-skill` | `e198c87` | Comunidad (263 ★) | Safe / 0 alerts / Med Risk (0 issues; revisado manualmente) | Patrones de D3.js (escalas, paletas, layouts). **Nota de integración:** en Kinet se usará estrictamente el *Pattern B* (cálculo declarativo) y módulos `d3-*`, nunca manipulación imperativa del DOM ni `import * as d3`. | Instalada y descubierta |
| `vitest` | `antfu/skills` | `33347c7` | MIT (6.1K ★, Anthony Fu) | Safe / 0 alerts / Low Risk | Configuración y patrones de pruebas unitarias, mocks, benchmarks y cobertura en Vitest. | Instalada y descubierta |
| `playwright-best-practices` | `currents-dev/playwright-best-practices-skill` | `0b75b58` | Comunidad consolidada (120.7K installs) | Safe / 0 alerts / Low Risk | Buenas prácticas E2E, pruebas de accesibilidad (`axe-core`), Canvas/WebGL y control de flakiness para Fase 02+. | Instalada y descubierta |

---

## 2. Skills evaluadas y descartadas o diferidas

| Skill candidata | Repositorio | Motivo de descarte / diferimiento |
| :--- | :--- | :--- |
| `echarts` | `sentimony/skills` | **Descartada por baja reputación del repositorio:** únicamente 8 estrellas en GitHub pese a 5.2K descargas en skills.sh. Se prefiere consultar la documentación oficial de Apache ECharts 6 directamente. |
| `d3-visualization` | `nexu-io/open-design` | **Diferida (fallo de clonado):** el repositorio completo excedió el timeout de 300s (`SKILLS_GIT_CLONE_TIMEOUT`) debido a su tamaño. Cubierto por `d3-viz` + documentación oficial de D3. |
| `scikit-learn` | `k-dense-ai/scientific-agent-skills` | **Diferida (fallo de clonado):** excedió el timeout de 300s por tamaño del monorepo científico. Se recomienda instalar en la fase de backend Python aumentando `SKILLS_CLONE_TIMEOUT_MS=600000` o mediante clonado parcial. |
| `tailwind-design-system` / `tailwind-v4-shadcn` | Varios (`wshobson/agents`, `secondsky/claude-skills`) | **Descartadas:** varias asumen `shadcn/ui` o sistemas de diseño predefinidos que condicionarían la identidad propia de Kinet; `frontend-design` + `web-design-guidelines` cubren mejor el enfoque libre. |
| `framer-motion-animator` | `patricio0312rev/skills` | **Descartada:** referencia APIs legadas de `framer-motion` en lugar de `motion/react` v15. Se usará la documentación oficial vigente de Motion. |

---

## 3. Revisión de seguridad y compatibilidad con FSD

- **Verificación automatizada:** Todas las skills instaladas pasaron la auditoría integrada de `skills.sh` (Gen, Socket y Snyk) sin desactivar controles (`--audit`).
- **Revisión manual de `d3-viz`:** Aunque Snyk marcó nivel informativo `MEDIUM` con `No issues`, se inspeccionó el directorio `.agents/skills/d3-viz/`: contiene exclusivamente Markdown (`SKILL.md`, `references/*.md`), dos plantillas JSX de ejemplo y un JSON de muestra; no contiene scripts ejecutables ni llamadas de red.
- **Conflictos potenciales con FSD identificados:**
  - `vercel-react-best-practices` incluye reglas orientadas a Next.js App Router (Server Components, Server Actions). En Kinet (`apps/web` es Vite SPA), deben aplicarse únicamente las reglas aplicables a React cliente (re-renders, bundle, memoización, waterfalls en cliente) y **nunca** migrar a Next.js.
  - `d3-viz` muestra ejemplos con `import * as d3 from 'd3'` y manipulación directa del DOM (`d3.select`). En Kinet se restringe a módulos `d3-*` puros y renderizado controlado por React/Canvas.
- **Verificación de descubrimiento en Antigravity:** Se confirmó que Antigravity detecta automáticamente las 9 skills ubicadas en `.agents/skills/*/SKILL.md` con prioridad de espacio de trabajo (superior a skills globales).
