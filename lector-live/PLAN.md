# Lector Live: plan

App Android (APK por enlace, grupo pequeño) que lee el chat de un live de TikTok
mientras se usa otra app.

## Hecho o en curso
- **Fase 1.** Lectura del live con Euler Stream: chat, regalos, monedas, likes, seguidores.
- **Fase 2.** Burbuja flotante, voz, nombres con letras raras, aviso de regalo, ranking del live.

## Pendiente
- **Fase 3. Cuentas y actualizaciones.** Panel de administrador dentro de la app (aprobar, bloquear,
  permisos por usuario). Botón «Actualizar» que baja la APK firmada publicada en un repositorio aparte.
- **Fase 4. Alertas.** Sticker, animación y audio propio por regalo, seguidor, like, palabra clave o meta;
  lista de «falta agradecer»; filtro de palabras en varios idiomas; traducción en el teléfono;
  resumen de donantes al terminar.
- **Fase 5. Planeta y ruleta.**

### Planeta en 360 grados
- Dos modos: **países** (comentan su país y pintan con su bandera) y **regalos** (cada regalo de
  1 moneda tiene su propio color: rosa uno, corazón otro, etc.).
- Regla del terreno: cada mancha cae primero en zonas sin pintar. Cuando ya no queda sitio, le quita
  terreno a los demás colores, empezando por la frontera.
- Marcador con porcentaje por equipo, líder y rondas ganadas. Guía en pantalla de cuánto pinta cada regalo.
- Animación según el valor: 1 moneda, personaje con brocha; medianos, carritos que dejan rastro;
  grandes, rayos láser; muy caros, bombas y meteoritos.
- Dona: 10 personajes con el nombre del donante.
- Likes acumulados y seguir también pintan un poco, sin pagar.
- Pantalla completa o mini planeta flotante. Diseño e imágenes propios.

### Ruleta
- Participantes por regalo, por palabra en el chat o a mano; sortea personas, premios o retos.
- Giro manual o automático, varios ganadores seguidos, historial, voz que anuncia.
- Azar uniforme. Entrada gratis por comentario siempre disponible.

### Cambiador de voz (por probar en un teléfono real)
- Voces pedidas: gruesa, suave, robot, anónima y susurro. Se transforman en el teléfono, sin internet.
- Límite de Android: una app no puede cambiar el micrófono que usa otra, y dos apps normales no pueden
  grabar a la vez; una recibe silencio.
- Camino a probar: con audífonos, silenciar el micrófono en TikTok, transformar la voz en Lector Live y
  dejar que TikTok la recoja como sonido del teléfono al compartir pantalla.
- Antes de construirlo, comprobar que TikTok suelta el micrófono al silenciarlo y medir el retraso.
