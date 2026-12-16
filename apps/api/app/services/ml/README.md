# Módulo de Machine Learning (`apps/api/app/services/ml`)

Motor de entrenamiento comparativo, evaluación y predicción individual sobre datos sintéticos de Kinet usando Scikit-learn, Pandas y joblib.

## Flujo de funciones

### Entrenamiento (`POST /api/ml/entrenar`)

```text
routes.py :: entrenar_modelos_ml()
  |
  v
entrenamiento.py :: entrenar_modelos()
  |-- datos.py :: preparar_tabla_entrenamiento()      # X, y, grupos (solo variables pre-decisión)
  |-- datos.py :: evaluar_calidad_muestra()           # mínimo 2 clases + alertas de desbalance
  |-- datos.py :: dividir_entrenamiento_prueba()      # split ANTES de preprocesar (o GroupShuffleSplit)
  |
  +-- por cada algoritmo:
       |-- pipelines.py :: construir_pipeline()       # ColumnTransformer + Estimador
       |-- pipeline.fit(X_train, y_train)
       |-- pipeline.predict(X_test)
       |-- metricas.py :: evaluar_predicciones()      # matriz de confusión, accuracy, F1 macro/por clase
       |-- metricas.py :: ejecutar_validacion_cruzada() # StratifiedKFold con pipeline nuevo por pliegue
       +-- serializacion.py :: serializar_modelo()    # bytes joblib (pipeline + columnas_variables)
```

### Predicción individual (`POST /api/ml/predecir`)

```text
routes.py :: realizar_prediccion_individual()
  |-- routes.py :: _resolver_entrada_prediccion()     # consumidor_id (prioritario) o perfil manual
  v
entrenamiento.py :: predecir_individual()
  |-- serializacion.py :: deserializar_modelo()       # recupera Pipeline ajustado y columnas exactas
  |-- pipeline.predict(X_unico)                       # clase predicha
  +-- pipeline.predict_proba(X_unico)                 # probabilidades por clase
```

## Responsabilidad por archivo

| Archivo | Responsabilidad |
| --- | --- |
| `constantes.py` | Variables pre-decisión, columnas excluidas (anti-fuga), algoritmos con escalado y umbrales. |
| `datos.py` | Ensamble de `TablaEntrenamiento`, validación de muestra y partición entrenamiento/prueba. |
| `pipelines.py` | Construcción de `ColumnTransformer`, estimadores (`Dummy`, `Logística`, `KNN`, `Árbol`) y `Pipeline`. |
| `metricas.py` | Matriz de confusión en `O(n)`, métricas por clase/globales y `StratifiedKFold` sin fuga entre pliegues. |
| `serializacion.py` | Empaquetado y carga binaria de pipelines ajustados con `joblib`. |
| `entrenamiento.py` | Orquestación de `entrenar_modelos` y `predecir_individual`. |
| `__init__.py` | Reexportación de la API pública del paquete `app.services.ml`. |
| `app/api/routes.py` | Endpoints HTTP (`/api/ml/modelos`, `/api/ml/entrenar`, `/api/ml/predecir`) y persistencia en repositorio. |
