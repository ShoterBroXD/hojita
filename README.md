# Hojita

Calendario de suscripciones para el celular. Cada servicio es un sticker en su día de cobro, y para cambiar de mes se levanta la hoja con el dedo.

**App:** https://shoterbroxd.github.io/hojita/

## Archivos

- `datos.js`: suscripciones, precios por fecha, reparto, sumas y guardado local
- `hoja.js`: dibujo del calendario, papel en WebGL y gestos
- `form.js`: formulario, búsqueda de íconos, promos, gastos compartidos y cambios de precio
- `resumen.js`: gráficos de gasto, quién te debe y revisión de uso
- `avisos.js`: archivo de calendario con alertas y descarga de respaldos
- `app.js`: pantalla principal, lista, detalle y ajustes
- `sw.js`: uso sin conexión. Al publicar cambios, sube el número de `CACHE`

No tiene dependencias ni paso de compilación. Para probarla: `python3 -m http.server` y abrir `http://localhost:8000`.

Los datos se guardan solo en el navegador de cada persona. Al escribir el nombre de un servicio, la app lo busca en la App Store para sugerir su ícono.
