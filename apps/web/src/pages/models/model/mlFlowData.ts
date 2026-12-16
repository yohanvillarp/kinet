export type MLFlowId = 'entrenamiento' | 'prediccion'

export type BackendModuleName =
  | 'routes.py'
  | 'entrenamiento.py'
  | 'datos.py'
  | 'pipelines.py'
  | 'metricas.py'
  | 'serializacion.py'

export const GITHUB_REPO_URL = 'https://github.com/yohanvillarp/kinet'

export function githubFileUrl(filePath: string, line?: number): string {
  const base = `${GITHUB_REPO_URL}/blob/main/${filePath}`
  return line ? `${base}#L${line}` : base
}

export interface FlowNodeSpec {
  id: string
  step: number
  module: BackendModuleName
  filePath: string
  line: number
  fnName: string
  shortDesc: string
  signature: string
  input: string
  output: string
  summary: string
  rules: string[]
  calls: string[]
  inLoop?: boolean
  antiLeakage?: boolean
}

export interface FlowSpec {
  id: MLFlowId
  label: string
  endpoint: string
  entryPoint: string
  nodes: FlowNodeSpec[]
}

export interface StudySpec {
  id: 'compra_binaria' | 'preferencia_categoria'
  target: string
  builderFn: string
  requiresScenario: boolean
  extraCategoricals: string[]
  excludedKey: string
  excludedSample: string[]
  linkedNodeId: string
}

export interface AlgorithmSpec {
  id: 'dummy' | 'logistic_regression' | 'knn' | 'decision_tree'
  estimator: string
  usesScaler: boolean
  hyperparamRule: string
  linkedNodeId: string
}

export const MODULE_META: Record<
  BackendModuleName,
  { path: string; accentClass: string; dotClass: string; role: string }
> = {
  'routes.py': {
    path: 'apps/api/app/api/routes.py',
    accentClass: 'border-l-ink',
    dotClass: 'bg-ink',
    role: 'Endpoints HTTP y persistencia',
  },
  'entrenamiento.py': {
    path: 'apps/api/app/services/ml/entrenamiento.py',
    accentClass: 'border-l-signal',
    dotClass: 'bg-signal',
    role: 'Orquestación entrenamiento e inferencia',
  },
  'datos.py': {
    path: 'apps/api/app/services/ml/datos.py',
    accentClass: 'border-l-data-teal',
    dotClass: 'bg-data-teal',
    role: 'Dataset, calidad y partición',
  },
  'pipelines.py': {
    path: 'apps/api/app/services/ml/pipelines.py',
    accentClass: 'border-l-data-ochre',
    dotClass: 'bg-data-ochre',
    role: 'Preprocesador y estimadores',
  },
  'metricas.py': {
    path: 'apps/api/app/services/ml/metricas.py',
    accentClass: 'border-l-sky-600',
    dotClass: 'bg-sky-600',
    role: 'Matriz K×K, métricas y CV',
  },
  'serializacion.py': {
    path: 'apps/api/app/services/ml/serializacion.py',
    accentClass: 'border-l-violet-600',
    dotClass: 'bg-violet-600',
    role: 'Empaquetado binario joblib',
  },
}

export const ML_FLOWS: Record<MLFlowId, FlowSpec> = {
  entrenamiento: {
    id: 'entrenamiento',
    label: 'Entrenamiento comparativo',
    endpoint: 'POST /api/ml/entrenar',
    entryPoint: 'routes.py -> entrenar_modelos_ml -> entrenamiento.py -> entrenar_modelos',
    nodes: [
      {
        id: 'train-route',
        step: 1,
        module: 'routes.py',
        filePath: 'apps/api/app/api/routes.py',
        line: 345,
        fnName: 'entrenar_modelos_ml',
        shortDesc: 'Recibe petición y guarda modelos',
        signature: 'entrenar_modelos_ml(solicitud: SolicitudEntrenamientoML) -> RespuestaEntrenamientoML',
        input: 'SolicitudEntrenamientoML (estudio, poblacion_id, escenario_id, algoritmos, hiperparámetros)',
        output: 'RespuestaEntrenamientoML con lista de MetricasModeloML persistidas',
        summary: 'Carga población y escenario desde el repositorio, invoca el entrenamiento y guarda métricas y binarios.',
        rules: [
          'Responde HTTP 404 si no existe poblacion_id.',
          'Exige escenario_id con HTTP 422 cuando estudio == "compra_binaria".',
          'Persiste cada par (metricas, binario) mediante repositorio.guardar_ejecucion_ml().',
        ],
        calls: ['train-orchestrator'],
      },
      {
        id: 'train-orchestrator',
        step: 2,
        module: 'entrenamiento.py',
        filePath: 'apps/api/app/services/ml/entrenamiento.py',
        line: 38,
        fnName: 'entrenar_modelos',
        shortDesc: 'Orquesta flujo y ciclo por algoritmo',
        signature: 'entrenar_modelos(solicitud, poblacion, escenario) -> list[tuple[MetricasModeloML, bytes]]',
        input: 'solicitud, DetallePoblacion, DetalleEscenario | None',
        output: 'Lista de tuplas (MetricasModeloML, modelo_binario) por cada algoritmo',
        summary: 'Coordina la preparación y partición única de datos y ejecuta el ciclo de ajuste, evaluación y serialización por algoritmo.',
        rules: [
          'Usa la misma partición X_train / X_test para todos los algoritmos solicitados.',
          'Emite alerta si accuracy >= UMBRAL_ACCURACY_SOSPECHOSO (0.99) en modelos distintos a dummy.',
          'Ejecuta validación cruzada solo si usar_validacion_cruzada es True y no hay grupos duplicados.',
        ],
        calls: ['train-prepare', 'train-quality', 'train-split', 'train-pipeline'],
      },
      {
        id: 'train-prepare',
        step: 3,
        module: 'datos.py',
        filePath: 'apps/api/app/services/ml/datos.py',
        line: 101,
        fnName: 'preparar_tabla_entrenamiento',
        shortDesc: 'Arma X, y solo con variables pre-decisión',
        signature: 'preparar_tabla_entrenamiento(estudio, poblacion, escenario) -> TablaEntrenamiento',
        input: 'EstudioML, DetallePoblacion, DetalleEscenario | None',
        output: 'TablaEntrenamiento(X, y, grupos, cols_num, cols_cat, excluidas)',
        summary: 'Construye X, y y grupos aplicando solo variables pre-decisión según el estudio seleccionado.',
        rules: [
          'Delega en _registros_compra_binaria() o _registros_preferencia_categoria().',
          'Exige al menos MINIMO_REGISTROS_ENTRENAMIENTO (20) registros.',
          'Excluye identificadores (consumidor_id, nombre_completo, dni) y variables post-decisión (estado_final, margen, probabilidad_compra).',
        ],
        calls: ['train-quality'],
      },
      {
        id: 'train-quality',
        step: 4,
        module: 'datos.py',
        filePath: 'apps/api/app/services/ml/datos.py',
        line: 140,
        fnName: 'evaluar_calidad_muestra',
        shortDesc: 'Valida >= 2 clases y detecta desbalance',
        signature: 'evaluar_calidad_muestra(total_filas: int, conteo_clases: Counter[str]) -> list[str]',
        input: 'total_filas y distribución de clases en y',
        output: 'Lista de advertencias diagnósticas sobre tamaño muestral y desbalance',
        summary: 'Valida que la variable objetivo tenga al menos 2 clases y detecta muestras pequeñas o desbalanceadas.',
        rules: [
          'Lanza ValueError si existe menos de 2 clases distintas.',
          'Advierte si total_filas < 80, si la clase mínima tiene < 5 ejemplos o si razón max/min >= 3.0.',
        ],
        calls: ['train-split'],
      },
      {
        id: 'train-split',
        step: 5,
        module: 'datos.py',
        filePath: 'apps/api/app/services/ml/datos.py',
        line: 171,
        fnName: 'dividir_entrenamiento_prueba',
        shortDesc: 'Separa train/test antes de preprocesar',
        signature: 'dividir_entrenamiento_prueba(tabla, conteo_clases, proporcion_prueba, semilla) -> tuple[ParticionDatos, list[str]]',
        input: 'TablaEntrenamiento, conteo_clases, proporcion_prueba (0.15 a 0.40), semilla',
        output: 'ParticionDatos(X_train, X_test, y_train, y_test, ids_entrenamiento, ids_prueba, hay_grupos_duplicados)',
        summary: 'Separa entrenamiento y prueba antes de ajustar cualquier transformador.',
        rules: [
          'Anti-fuga: el split ocurre antes de imputación, escalado o OneHotEncoder.',
          'Si hay consumidor_id repetidos (grupos.nunique() < len(grupos)), usa GroupShuffleSplit para aislar sujetos.',
          'Si cada consumidor es único, usa train_test_split(..., stratify=y) cuando la clase mínima tiene >= 2 registros.',
        ],
        calls: ['train-preprocessor'],
        antiLeakage: true,
      },
      {
        id: 'train-preprocessor',
        step: 6,
        module: 'pipelines.py',
        filePath: 'apps/api/app/services/ml/pipelines.py',
        line: 20,
        fnName: 'construir_preprocesador',
        shortDesc: 'Imputa, escala condicional y One-Hot',
        signature: 'construir_preprocesador(cols_num, cols_cat, requiere_escalado) -> ColumnTransformer',
        input: 'cols_num, cols_cat, requiere_escalado (algoritmo in ALGORITMOS_CON_ESCALADO)',
        output: 'ColumnTransformer sin ajustar con ramas num y cat',
        summary: 'Define la imputación, escalado condicional y codificación categórica por columnas.',
        rules: [
          'Rama num: SimpleImputer(strategy="median") + StandardScaler() solo en logistic_regression y knn.',
          'Rama cat: SimpleImputer(strategy="most_frequent") + OneHotEncoder(handle_unknown="ignore").',
          'Configura remainder="drop" para descartar toda columna no declarada.',
        ],
        calls: ['train-pipeline'],
        inLoop: true,
        antiLeakage: true,
      },
      {
        id: 'train-pipeline',
        step: 7,
        module: 'pipelines.py',
        filePath: 'apps/api/app/services/ml/pipelines.py',
        line: 48,
        fnName: 'construir_estimador / construir_pipeline',
        shortDesc: 'Une preprocesador + clasificador y fit()',
        signature: 'construir_pipeline(algoritmo, cols_num, cols_cat, solicitud, filas_entrenamiento) -> tuple[Pipeline, list[str]]',
        input: 'AlgoritmoML, columnas, SolicitudEntrenamientoML, filas_entrenamiento',
        output: 'Pipeline([("preprocesador", ...), ("clasificador", ...)]) y advertencias de ajuste',
        summary: 'Instancia el clasificador con hiperparámetros seguros y lo acopla al preprocesador para ejecutar pipeline.fit(X_train, y_train).',
        rules: [
          'En KNN limita k_seguro = min(knn_vecinos, max(1, filas_entrenamiento - 1)) y emite aviso si se ajusta.',
          'En LogisticRegression usa alpha = 1.0 / solicitud.logistica_c (API de scikit-learn >= 1.10).',
          'En DecisionTreeClassifier fija min_samples_leaf=2 y max_depth=arbol_profundidad_maxima.',
        ],
        calls: ['train-metrics'],
        inLoop: true,
      },
      {
        id: 'train-metrics',
        step: 8,
        module: 'metricas.py',
        filePath: 'apps/api/app/services/ml/metricas.py',
        line: 88,
        fnName: 'evaluar_predicciones',
        shortDesc: 'Matriz K×K, Accuracy y F1 macro/clase',
        signature: 'evaluar_predicciones(y_real, y_pred, etiquetas) -> ResumenEvaluacion',
        input: 'Etiquetas reales de prueba, predicciones de pipeline.predict(X_test) y orden de clases',
        output: 'ResumenEvaluacion(accuracy, precision/recall/f1 ponderados, f1_macro, matriz_confusion, metricas_por_clase)',
        summary: 'Construye la matriz de confusión K×K en O(n) y deriva todas las métricas por clase y globales.',
        rules: [
          'calcular_matriz_confusion(): filas = clase real, columnas = clase predicha.',
          'calcular_metricas_por_clase(): deriva TP (diagonal), soporte (fila) y predichos (columna) con división segura.',
          'Calcula promedios ponderados y F1 macro con precisión completa antes de redondear a 4 decimales.',
        ],
        calls: ['train-cv'],
        inLoop: true,
      },
      {
        id: 'train-cv',
        step: 9,
        module: 'metricas.py',
        filePath: 'apps/api/app/services/ml/metricas.py',
        line: 140,
        fnName: 'ejecutar_validacion_cruzada',
        shortDesc: 'StratifiedKFold (1 pipeline por pliegue)',
        signature: 'ejecutar_validacion_cruzada(construir_pipe_fold, X_train, y_train, etiquetas, semilla) -> tuple[float | None, float | None]',
        input: 'Fábrica construir_pipe_fold(n_ent), X_train, y_train, etiquetas, semilla',
        output: 'Tupla (cv_f1_macro_media, cv_f1_macro_desviacion) o (None, None)',
        summary: 'Evalúa estabilidad con StratifiedKFold sobre X_train reconstruyendo el pipeline en cada pliegue.',
        rules: [
          'Calcula n_pliegues = min(5, min_clase_train); retorna (None, None) si n_pliegues < 3.',
          'Anti-fuga: crea y ajusta un Pipeline nuevo por pliegue solo sobre X_fold_train.',
          'Evalúa cada pliegue con evaluar_predicciones() y agrega media y desviación estándar de F1 macro.',
        ],
        calls: ['train-serialize'],
        inLoop: true,
        antiLeakage: true,
      },
      {
        id: 'train-serialize',
        step: 10,
        module: 'serializacion.py',
        filePath: 'apps/api/app/services/ml/serializacion.py',
        line: 14,
        fnName: 'serializar_modelo',
        shortDesc: 'Empaqueta pipeline + columnas en joblib',
        signature: 'serializar_modelo(pipeline, columnas_variables, etiquetas, estudio, algoritmo) -> bytes',
        input: 'Pipeline ajustado + lista exacta columnas_variables + metadatos del estudio',
        output: 'Bytes serializados con joblib para almacenamiento en base de datos',
        summary: 'Empaqueta el preprocesador ajustado, el clasificador y las columnas exactas en un flujo binario joblib.',
        rules: [
          'Preserva el estado interno de SimpleImputer, StandardScaler y OneHotEncoder junto al clasificador.',
          'Guarda columnas_variables para garantizar alineación exacta en inferencia futura.',
        ],
        calls: [],
        inLoop: true,
      },
    ],
  },
  prediccion: {
    id: 'prediccion',
    label: 'Inferencia individual',
    endpoint: 'POST /api/ml/predecir',
    entryPoint: 'routes.py -> realizar_prediccion_individual -> entrenamiento.py -> predecir_individual',
    nodes: [
      {
        id: 'pred-route',
        step: 1,
        module: 'routes.py',
        filePath: 'apps/api/app/api/routes.py',
        line: 387,
        fnName: 'realizar_prediccion_individual',
        shortDesc: 'Carga el modelo persistido desde BD',
        signature: 'realizar_prediccion_individual(solicitud: SolicitudPrediccionML) -> RespuestaPrediccionML',
        input: 'SolicitudPrediccionML(modelo_id, consumidor_id | None, perfil | None)',
        output: 'RespuestaPrediccionML(clase_predicha, probabilidades, variables_utilizadas, referencia_entrenamiento)',
        summary: 'Recupera el registro del modelo entrenado desde la base de datos y coordina la inferencia.',
        rules: [
          'Responde HTTP 404 si modelo_id no existe en el repositorio.',
          'Extrae el binario desde registro["modelo_blob"] o registro["modelo_binario"].',
        ],
        calls: ['pred-resolve'],
      },
      {
        id: 'pred-resolve',
        step: 2,
        module: 'routes.py',
        filePath: 'apps/api/app/api/routes.py',
        line: 305,
        fnName: '_resolver_entrada_prediccion',
        shortDesc: 'Resuelve consumidor_id o perfil manual',
        signature: '_resolver_entrada_prediccion(solicitud, registro_modelo) -> dict[str, Any]',
        input: 'SolicitudPrediccionML y metadatos del modelo (poblacion_id, escenario_id)',
        output: 'Diccionario de atributos del consumidor o perfil manual',
        summary: 'Resuelve las variables de entrada desde un consumidor existente o desde un perfil manual.',
        rules: [
          'Rama 1 (prioritaria): busca consumidor_id en la población del modelo e inyecta expuesto_publicidad ("si"/"no") si existe escenario_id.',
          'Rama 2: usa solicitud.perfil cuando se evalúa un perfil nuevo.',
          'Responde HTTP 422 si faltan ambos campos.',
        ],
        calls: ['pred-infer'],
      },
      {
        id: 'pred-infer',
        step: 3,
        module: 'entrenamiento.py',
        filePath: 'apps/api/app/services/ml/entrenamiento.py',
        line: 163,
        fnName: 'predecir_individual',
        shortDesc: 'Filtra solo columnas exactas de train',
        signature: 'predecir_individual(modelo_binario: bytes, valores_variables: dict[str, Any]) -> tuple[str, dict[str, float], dict[str, Any]]',
        input: 'Binario joblib del modelo y diccionario de atributos de entrada',
        output: 'Tupla (clase_predicha, probabilidades, fila_utilizada)',
        summary: 'Carga el pipeline, filtra las columnas exactas del entrenamiento y ejecuta predict y predict_proba.',
        rules: [
          'Filtra estrictamente fila = {col: valores_variables.get(col) for col in columnas_variables}.',
          'Ignora cualquier campo extra (como dni, nombre_completo o variables post-decisión).',
          'Construye DataFrame de una fila y aplica exactamente las transformaciones aprendidas en fit().',
        ],
        calls: ['pred-deserialize'],
      },
      {
        id: 'pred-deserialize',
        step: 4,
        module: 'serializacion.py',
        filePath: 'apps/api/app/services/ml/serializacion.py',
        line: 36,
        fnName: 'deserializar_modelo',
        shortDesc: 'Recupera pipeline ajustado con joblib',
        signature: 'deserializar_modelo(modelo_binario: bytes) -> dict[str, Any]',
        input: 'Bytes recuperados de la tabla de ejecuciones ML',
        output: 'Dict con pipeline, columnas_variables, etiquetas, estudio y algoritmo',
        summary: 'Reconstruye en memoria el paquete joblib sin volver a entrenar ni reajustar transformadores.',
        rules: [
          'Usa joblib.load(io.BytesIO(modelo_binario)).',
          'Mantiene intactos medianas/modas del imputador, media/desviación de StandardScaler y categorías de OneHotEncoder.',
        ],
        calls: ['pred-output'],
      },
      {
        id: 'pred-output',
        step: 5,
        module: 'entrenamiento.py',
        filePath: 'apps/api/app/services/ml/entrenamiento.py',
        line: 178,
        fnName: 'pipeline.predict + pipeline.predict_proba',
        shortDesc: 'Devuelve clase predicha y probabilidades',
        signature: 'pipeline.predict(X_unico)[0] / pipeline.predict_proba(X_unico)[0]',
        input: 'X_unico (DataFrame de 1 fila con columnas_variables exactas)',
        output: 'Clase predicha (str) y mapa {clase: probabilidad_redondeada_4_dec}',
        summary: 'Devuelve la decisión de clasificación y la distribución de probabilidades estimadas por clase.',
        rules: [
          'Verifica hasattr(pipeline, "predict_proba") antes de extraer probabilidades.',
          'Asocia cada probabilidad al orden exacto de pipeline.classes_.',
          'Retorna también la fila filtrada para trazabilidad en RespuestaPrediccionML.',
        ],
        calls: [],
      },
    ],
  },
}

export const ML_STUDIES: StudySpec[] = [
  {
    id: 'compra_binaria',
    target: '"compra" | "no_compra" (desde escenario.resultados.compro)',
    builderFn: '_registros_compra_binaria()',
    requiresScenario: true,
    extraCategoricals: ['estilo_principal', 'expuesto_publicidad'],
    excludedKey: 'COLUMNAS_EXCLUIDAS_COMPRA (12)',
    excludedSample: ['consumidor_id', 'dni', 'estado_final', 'compro', 'margen', 'probabilidad_compra'],
    linkedNodeId: 'train-prepare',
  },
  {
    id: 'preferencia_categoria',
    target: 'consumidor.estilo_principal (multiclase de calzado)',
    builderFn: '_registros_preferencia_categoria()',
    requiresScenario: false,
    extraCategoricals: [],
    excludedKey: 'COLUMNAS_EXCLUIDAS_CATEGORIA (11)',
    excludedSample: ['consumidor_id', 'dni', 'estilo_principal', 'preferencias_estilo', 'estado_final'],
    linkedNodeId: 'train-prepare',
  },
]

export const ML_ALGORITHMS: AlgorithmSpec[] = [
  {
    id: 'dummy',
    estimator: 'DummyClassifier(strategy="most_frequent")',
    usesScaler: false,
    hyperparamRule: 'Línea base mayoritaria; no activa alerta de accuracy sospechoso.',
    linkedNodeId: 'train-pipeline',
  },
  {
    id: 'logistic_regression',
    estimator: 'LogisticRegression(alpha=1.0 / logistica_c, max_iter=1000)',
    usesScaler: true,
    hyperparamRule: 'Regularización L2 mediante alpha = 1 / C (scikit-learn >= 1.10).',
    linkedNodeId: 'train-pipeline',
  },
  {
    id: 'knn',
    estimator: 'KNeighborsClassifier(n_neighbors=k_seguro)',
    usesScaler: true,
    hyperparamRule: 'Ajusta k al máximo filas_entrenamiento - 1 si knn_vecinos lo supera.',
    linkedNodeId: 'train-pipeline',
  },
  {
    id: 'decision_tree',
    estimator: 'DecisionTreeClassifier(max_depth=arbol_profundidad_maxima, min_samples_leaf=2)',
    usesScaler: false,
    hyperparamRule: 'Invariante a escala; omite StandardScaler en construir_preprocesador().',
    linkedNodeId: 'train-preprocessor',
  },
]
