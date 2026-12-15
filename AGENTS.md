# AGENTS.md — Kinet

Reglas de arquitectura, diseño, redacción, integridad científica y calidad para todo agente que trabaje en este repositorio.

---

## 1. Arquitectura e ingeniería vigente

- **Aplicación frontend:** `apps/web` construida con React 19, TypeScript, Vite, Tailwind CSS v4 y Oxlint. No migrar a Next.js ni reemplazar este stack.
- **Feature-Sliced Design (FSD v2.1):**
  - Jerarquía unidireccional estricta: `app` → `pages` → `widgets` → `features` → `entities` → `shared`.
  - Importar siempre mediante el alias `@/*` (mapeado a `apps/web/src/*`) y exclusivamente a través de la Public API (`index.ts`) de cada slice.
  - No introducir dependencias circulares ni importaciones entre slices hermanos (salvo cross-imports explícitos `@x` en `entities` cuando esté justificado).
  - No convertir `shared` en un contenedor de lógica de negocio ni crear slices, adaptadores o abstracciones especulativas.
- **Separación de responsabilidades:**
  - Mantener desacoplados el motor estadístico/de simulación, el renderizado gráfico (SVG / Canvas 2D / ECharts) y el estado de interfaz.
  - React es dueño del DOM; los módulos `d3-*` se usan únicamente para cálculo matemático, física de fuerzas, escalas e indexación espacial (`d3-quadtree`), nunca para mutar nodos DOM controlados por React.
  - El entrenamiento de modelos de Machine Learning pertenece al futuro backend en Python y Scikit-learn; no reimplementar Scikit-learn en JavaScript.
- **Calidad de código:**
  - Reutilizar componentes, tokens de diseño y APIs públicas existentes.
  - Todo control interactivo debe tener comportamiento real; no introducir botones sin funcionalidad, éxitos simulados ni placeholders sin identificarlos claramente.
  - Los comentarios de código deben explicar decisiones o restricciones no obvias, sin narrar detalles evidentes.
  - Eliminar código sin uso, placeholders obsoletos y comentarios engañosos antes de cerrar una tarea.
  - Mantener la documentación específica, concisa y alineada con el comportamiento implementado.

---

## 2. Identidad del producto y diseño visual intencional

- **Identidad:** Kinet es un laboratorio interactivo de investigación de mercado y simulación comercial para el sector del calzado. Su experiencia central es la experimentación, observación, exploración de datos y análisis estadístico.
- **Qué evitar:** No debe parecer un ERP, CRM, tienda virtual ni plantilla genérica de administración SaaS. Aunque es un proyecto académico, la interfaz debe comunicar la identidad y utilidad del producto sin mencionar constantemente su origen académico.
- **Tono visual:** Exploratorio, preciso, interactivo y atractivo sin resultar infantil.
- **Consistencia:** Antes de implementar una interfaz nueva, consultar `PRODUCT.md`, `DESIGN.md` (cuando esté aprobado), la documentación en `docs/research/` y las skills de diseño aplicables. Mantener coherencia visual en toda la aplicación; no inventar una estética distinta por pantalla.
- **No definir identidad sin aprobación:** No fijar unilateralmente paleta definitiva, tipografía, logotipo ni sistema visual cerrado mientras existan decisiones pendientes en `DESIGN.md`.

### Anti-patrones contextuales a evitar
Evitar convenciones genéricas sin función específica en el sistema de diseño:
- Gradientes decorativos púrpura-azul, fondos con brillo artificial, orbes difuminados o mesh gradients arbitrarios.
- Glassmorphism sin propósito funcional.
- Exceso de contenedores redondeados, controles tipo píldora y bordes innecesarios.
- Interfaces compuestas únicamente por tarjetas intercambiables o tarjetas anidadas sin agrupación significativa.
- Contenedores repetitivos de iconos encima de cada título, exceso de badges o etiquetas decorativas.
- Bento grids genéricos aplicados sin relación con el contenido.
- Encabezados sobredimensionados que restan espacio al contenido funcional, etiquetas eyebrow en mayúsculas innecesarias o numeraciones arbitrarias donde no existe secuencia.
- Flechas decorativas en cada enlace o botón, sombras excesivas, ilustraciones genéricas, interfaces basadas en emojis o imágenes de stock sin relación.
- Layouts idénticos para flujos fundamentalmente distintos.
- Fondos oscuros con acentos neón usados solo para aparentar sofisticación tecnológica.
- Tipografías por defecto elegidas sin relación con la identidad visual aprobada.

Estos criterios son anti-patrones contextuales, no prohibiciones absolutas; un recurso visual puede emplearse si cumple una función clara y es coherente con el sistema de diseño aprobado.

---

## 3. Layout y jerarquía visual

- Priorizar la tarea principal de cada laboratorio sin forzar todas las vistas al mismo layout de dashboard:
  - **Laboratorio de población:** prioriza la visualización de la población.
  - **Laboratorio de productos:** prioriza atributos del calzado y comparaciones.
  - **Simulador de mercado:** prioriza el entorno de simulación en tiempo real.
  - **Laboratorio de análisis y ML:** prioriza evidencia, métricas e interpretación.
- Usar espacio en blanco, alineación, tipografía, agrupación y escala antes de añadir contenedores o tarjetas adicionales.
- Usar tarjetas solo cuando el contenido represente una entidad independiente o requiera separación visual clara.
- Evitar títulos y descripciones redundantes.
- Aplicar revelación progresiva (*progressive disclosure*) para configuraciones avanzadas en lugar de mostrar todos los controles a la vez.
- Mantener densidad cómoda de información y comportamiento responsivo en escritorio y móvil.

---

## 4. Animación e interacción

- Toda animación debe comunicar cambios reales de estado: movimiento y agrupación de consumidores, cambios en distribuciones demográficas, transiciones entre estados de experimento, selección y filtrado, cambios en preferencias de calzado, etapas de conversión, comparación de escenarios y respuesta directa a acciones del usuario.
- Evitar entradas repetitivas tipo fade-and-slide, elementos flotantes decorativos, transformaciones excesivas en hover, animaciones en cada componente, retrasos artificiales de carga, movimiento que dificulte leer o interactuar, y repetición de animaciones ante cambios de estado no relacionados.
- Respetar siempre `prefers-reduced-motion` (en CSS y mediante `<MotionConfig reducedMotion="user">`).
- La animación debe reflejar el estado real de la simulación; nunca fabricar actividad visual solo para aparentar funcionamiento.

---

## 5. Redacción UX e idioma de interfaz

- Escribir todo texto orientado al usuario en **español natural y neutro apropiado para Perú**.
- Usar lenguaje directo, conciso y descriptivo, con verbos de acción claros y terminología consistente del dominio (sin alternar sinónimos por variedad estilística).
- Usar **sentence case** (mayúscula solo al inicio) en títulos, etiquetas y botones, salvo que el sistema de diseño aprobado indique lo contrario.
- Evitar lenguaje promocional, relleno de espacio vacío y textos que repitan lo que ya comunican títulos, controles, iconos o gráficos.
- Adaptar los principios de Humanizer al español funcional (evaluando significado, contexto y repetición, sin aplicar mecánicamente listas de palabras prohibidas del inglés). Evitar:
  - Contrastes artificiales («no solo X, sino también Y»).
  - Grupos innecesarios de tres adjetivos o verbos.
  - Introducciones o conclusiones genéricas y afirmaciones infladas sobre funciones ordinarias.
  - Frases motivacionales, exceso de adjetivos/adverbios, preguntas retóricas innecesarias y abuso de rayas (`—`), exclamaciones o emojis.
  - Expresiones de marketing genérico («revoluciona», «potencia», «desbloquea», «lleva al siguiente nivel», «experiencia sin precedentes») y calcos innecesarios del inglés cuando existe un equivalente claro en español.
- **Estados de interfaz:**
  - *Errores:* describir el problema real y ofrecer una acción útil de recuperación.
  - *Estados vacíos:* explicar qué falta y cómo continuar.
  - *Éxitos:* confirmar la acción completada sin entusiasmo excesivo.
- Nunca introducir errores gramaticales intencionales ni informalidad artificial.
- **Terminología de referencia:** *Generar población*, *Consumidores*, *Distribución por edad*, *Preferencias de calzado*, *Ejecutar simulación*, *Pausar simulación*, *Comparar escenarios*, *Entrenar modelo*, *Exportar datos*, *Resultados del experimento*.

---

## 6. Integridad de datos y comunicación científica

- Distinguir explícitamente **datos sintéticos**, **resultados simulados**, **datos observados** y **predicciones de modelos**.
- Nunca presentar resultados ilustrativos o aleatorios como evidencia empírica, ni inventar métricas, comportamientos, hallazgos, referencias o conclusiones comerciales.
- Toda métrica mostrada debe provenir de un dataset identificable, un cálculo verificable o una demostración marcada explícitamente como tal.
- Usar semillas aleatorias reproducibles cuando corresponda y mostrar unidades, tamaños muestrales, denominadores y definiciones de variables.
- Nunca implicar que modelos entrenados únicamente con datos sintéticos tengan validez predictiva demostrada en mercados reales.
- No manipular ejes, escalas, proporciones ni colores para exagerar resultados estadísticos.

---

## 7. Revisión de diseño obligatoria

Para cambios sustanciales de interfaz, seguir este flujo antes de dar la tarea por terminada:

1. Revisar `PRODUCT.md`, `DESIGN.md` y la documentación relevante del producto.
2. Identificar la tarea principal del usuario y la jerarquía de información.
3. Consultar las Agent Skills de diseño y calidad aplicables.
4. Implementar respetando la arquitectura FSD y el sistema de diseño vigente.
5. Renderizar la interfaz real en el navegador.
6. Inspeccionar capturas en viewports representativos de escritorio y móvil.
7. Revisar consistencia visual, accesibilidad, interacción y redacción UX.
8. Corregir decoración innecesaria, composiciones genéricas y contenido redundante.
9. Verificar estados de carga, vacío, error y éxito.
10. Ejecutar compilación (`npm run build`), linter (`npm run lint`), tipado, pruebas (`npm test`) y, cuando aplique, `npx impeccable detect`.

Una interfaz no está completa solo porque compila. Las herramientas automáticas de auditoría son evidencia de apoyo, nunca sustitutos del criterio contextual de diseño.

---

## 8. Agent Skills y precedencia

Utilizar las skills instaladas cuando correspondan a la tarea:
- **Impeccable** (`.agent/skills/impeccable/`): dirección visual, crítica de UX, auditoría técnica, refinamiento y detección determinista (`npx impeccable detect`).
- **Web Design Guidelines** (`.agents/skills/web-design-guidelines/`): revisión de accesibilidad y cumplimiento de guías de interfaz web.
- **Humanizer** (`.agents/skills/humanizer/`): revisión estructural de redacción, adaptada al español funcional.
- **Feature-Sliced Design, React Best Practices, Composition Patterns, Data Visualization, D3 Viz, Vitest, Playwright Best Practices** (`.agents/skills/`): apoyo técnico específico por dominio.

**Precedencia:** Los requisitos específicos de este proyecto, `AGENTS.md`, `PRODUCT.md` y `DESIGN.md` prevalecen sobre cualquier recomendación estética genérica de skills externas. No ejecutar scripts no revisados ni instalar nuevas skills sin una necesidad justificada del proyecto.
