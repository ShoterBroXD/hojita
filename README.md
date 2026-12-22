# Hojita

Calendario de suscripciones para el celular. Cada servicio es un sticker en su día de cobro, y para cambiar de mes se levanta la hoja con el dedo.

**App:** https://shoterbroxd.github.io/hojita/

## Archivos

- `datos.js`: suscripciones, fechas de cobro, sumas y guardado local
- `hoja.js`: dibujo del calendario, papel en WebGL y gestos
- `app.js`: pantalla principal, lista, paneles y formulario
- `sw.js`: uso sin conexión. Al publicar cambios, sube el número de `CACHE`

No tiene dependencias ni paso de compilación. Para probarla: `python3 -m http.server` y abrir `http://localhost:8000`.

Los datos se guardan solo en el navegador de cada persona. Al escribir el nombre de un servicio, la app lo busca en la App Store para sugerir su ícono.
