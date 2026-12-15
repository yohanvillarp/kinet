# Fallback de rutas de Kinet

Kinet usa `BrowserRouter` y Vite genera una SPA. El servidor de producción debe entregar `apps/web/dist/index.html` cuando recibe una ruta de página como `/productos/123`; de otro modo, abrir o recargar una URL profunda devuelve el 404 del servidor antes de que React Router pueda resolverla.

El archivo `apps/web/public/_redirects` configura el fallback de Netlify y Vite lo copia a `dist/_redirects`:

```text
/*    /index.html   200
```

En otros proveedores, configura la misma regla como rewrite interno de rutas de página a `/index.html`. Conserva las respuestas de archivos estáticos y de `/api/*`; las solicitudes del backend no deben reescribirse a la SPA. El servidor de desarrollo de Vite ya aplica este fallback localmente.
