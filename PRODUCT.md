# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Investigadores de mercado, estudiantes o analistas de negocio que exploran dinámicas comerciales en el sector del calzado mediante experimentos controlados. *(Perfil de usuario primario inferido a partir del contexto del proyecto; pendiente confirmar si existirán roles diferenciados como docente/evaluador o perfil único de laboratorio).*

## Product Purpose

Kinet es una aplicación web interactiva de investigación de mercado y simulación comercial especializada en el sector del calzado. Permite generar poblaciones de consumidores sintéticos, configurar productos experimentales, ejecutar simulaciones reproducibles de comportamiento comercial, probar estrategias de marketing y analizar resultados mediante visualización estadística y modelos de Machine Learning.

El éxito del producto se mide por la claridad con la que el usuario puede configurar experimentos, observar dinámicas emergentes en tiempo real y analizar resultados con rigor estadístico.

## Positioning

Funciona como un laboratorio interactivo de experimentación científica y comercial, no como un ERP, CRM convencional, tienda virtual ni plantilla administrativa SaaS. Aunque tiene origen académico, el producto se presenta desde su identidad funcional como herramienta de simulación y análisis, evitando referencias constantes a su contexto académico dentro de la interfaz.

## Operating Context

- Aplicación web cliente ubicada en `apps/web` (React 19, TypeScript, Vite 8, Tailwind CSS v4, Feature-Sliced Design v2.1).
- Futuro backend independiente en Python con Scikit-learn para entrenamiento y evaluación de modelos predictivos.
- Uso previsto en navegadores modernos de escritorio y móvil (con prioridad en exploración visual interactiva y lectura estadística clara).
- Idioma de interfaz: español natural y neutro apropiado para Perú.

## Capabilities and Constraints

### Capacidades funcionales previstas
- **Laboratorio de población:** generación configurable de consumidores sintéticos, representación gráfica individual, agrupación animada por variables demográficas y conductuales, distribuciones estadísticas configurables, inspección individual y filtrado interactivo.
- **Laboratorio de productos:** catálogo experimental de calzado con atributos configurables (precio, materiales, colores, estilos, tallas), comparación visual y evaluación de aceptación simulada.
- **Simulador de mercado:** consumidores representados como agentes con movimiento y agrupación dinámica, interacciones con productos, estados de conocimiento, interés, consideración, compra y abandono, controles de reproducción (play, pausa, reinicio, velocidad), semillas aleatorias reproducibles y comparación de escenarios sobre una misma población inicial.
- **Laboratorio de marketing:** simulación de campañas, experimentación con precios y descuentos, segmentación de públicos, embudos de conversión, comparación de escenarios e indicadores comerciales.
- **Laboratorio de datos y Machine Learning:** exploración de conjuntos de datos, distribuciones y correlaciones, selección de variables independientes y dependientes, matrices de confusión, métricas de clasificación y probabilidades predictivas (entrenadas en Python/Scikit-learn).

### Restricciones técnicas y de dominio
- Mantener la arquitectura Feature-Sliced Design en `apps/web`; no migrar a Next.js.
- Mantener desacoplados el motor de simulación, el renderizado gráfico y el estado de interfaz.
- Distinguir explícitamente datos sintéticos, resultados simulados, datos observados y predicciones de modelos. Nunca presentar resultados sintéticos o demostrativos como evidencia empírica real.

### Decisiones abiertas
- Nombre comercial definitivo, logotipo y activos de marca propios.
- Definición de si existirá persistencia de sesiones/autenticación en el backend o ejecución local/anónima por experimento.
- Conjunto inicial de categorías y atributos específicos de calzado para el catálogo experimental.

## Brand Commitments

- **Nombre de trabajo:** Kinet.
- **Voz de interfaz:** español natural y neutro apropiado para Perú; directo, conciso, descriptivo, en *sentence case* y sin lenguaje promocional.
- **Activos visuales definitivos:** ninguno aprobado todavía (logotipo, paleta y tipografía pendientes de definición).

## Evidence on Hand

- Documentación técnica de preparación en `docs/research/` (`dependency-evaluation.md`, `agent-skills-evaluation.md`, `visualization-strategy.md`, `frontend-architecture-review.md`, `technical-readiness.md`).
- **Ausencias confirmadas (no fabricar):** no existen todavía datasets empíricos reales de mercado, testimonios, estudios de caso ni métricas comerciales reales.

## Product Principles

1. **Experimentación antes que administración:** cada pantalla prioriza observar, manipular variables y comparar resultados.
2. **Transparencia epistemológica:** diferenciar siempre datos sintéticos, resultados simulados y predicciones de ML, mostrando unidades, tamaños muestrales y semillas reproducibles.
3. **Movimiento con significado:** las animaciones reflejan cambios reales de estado o simulación, nunca decoración artificial.
4. **Claridad y revelación progresiva:** exponer controles esenciales primero y agrupar configuraciones avanzadas sin saturar la interfaz.

## Accessibility & Inclusion

- Cumplimiento objetivo WCAG 2.1 AA en contraste, navegación por teclado, foco visible y estructura semántica.
- Soporte obligatorio de `prefers-reduced-motion` preservando la comprensión de cambios de estado.
- Paletas accesibles que no dependan exclusivamente del color para diferenciar categorías, estados de conversión o tipos de datos.
