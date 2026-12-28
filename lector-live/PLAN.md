# DoxeoMbl: plan

App Android (APK por enlace, grupo pequeño) que lee el chat de un live de TikTok
mientras se usa otra app.

## Hecho o en curso
- **Fase 1.** Lectura del live con Euler Stream: chat, regalos, monedas, likes, seguidores.
- **Fase 2.** Burbuja flotante, voz, nombres con letras raras, aviso de regalo, ranking del live.
- **Fase 3. Cuentas y actualizaciones.** Panel de administrador dentro de la app, permisos y tiempo de acceso por
  persona, varias cuentas de Euler, mantenimiento con aviso por WhatsApp y botón «Actualizar».
- **Fase 4. Alertas.** 24 dibujos animados, 27 sonidos y 580 frases grabadas por 8 personajes, todo dentro de la app.

## Pendiente
- Alertas por palabra clave o meta, lista de «falta agradecer», resumen de donantes al terminar.
- **iPhone.** Apple no permite ventanas encima de otros juegos ni instalar un APK. Solo cabe una página web con chat,
  voz y alertas, abierta en otro aparato o en primer plano.
- **Fase 5, lo que falta.** Imágenes propias para la dona y los regalos medianos, mini planeta flotante,
  historial de rondas, y entrar a la ruleta con una palabra del chat.

### Conquista (hecho)
- **Planeta**: nueve colores. **Luna**: nueve países a elegir entre 22; cada equipo llena la silueta de su
  país con su bandera y, al completarla, empieza otra hasta llenar la luna.
- Se elige escribiendo un número del 1 al 9. No se puede cambiar hasta salir del live y volver a entrar.
  TikTok no avisa de quien sale: la señal es la entrada nueva, y en lives enormes no llegan todas.
- Quien regala sin elegir entra en el equipo con menos gente y aún puede elegir.
- En la luna los países encajan como un rompecabezas: cada uno busca sitio pegado a los demás, tan grande
  como quepa, y las rendijas toman su color. No queda luna sin pintar.
- Botón para terminar cuando el creador quiera: gana quien más tenga, incluso con el live cerrado.
- Regla del terreno: primero lo libre; cuando no queda sitio, se le quita a los demás.
- 1 moneda, una nave; 10, tres; 30 (dona), diez con el nombre; desde 100, meteoritos. Cada 50 taps y
  cada seguidor también atacan, gratis.
- Se gira en cualquier sentido con un dedo, se acerca con dos y se endereza con doble toque.
- Rondas de 5, 10 o 20 minutos, o hasta llenarlo; trofeos por equipo; la siguiente empieza sola.
- Sonidos propios de láser, impacto, ruleta y victoria.
- Texto para que el creador lo explique, que también puede decir la voz.

### Cuentas y seguridad (hecho)
- Solo el administrador crea cuentas, con correo y clave. El registro público está cerrado.
- El servidor comprueba en cada petición quién manda, qué puede usar cada quien y hasta cuándo: una app
  modificada no da permisos de administrador ni chat. Las claves de Euler nunca salen del servidor.
- Una copia firmada por otro se niega a abrir, y «Actualizar» solo instala lo que coincide en huella y firma.
- Límite: ruleta, juego, alertas y cortina funcionan en el teléfono. Alguien que reescriba la app podría abrirlas,
  aunque seguiría sin chat ni panel.
- El administrador puede repartir sus ajustes; se aplican una vez y después cada quien los cambia.

### Alertas (hecho)
- Cada regalo elige dibujo por su nombre o, si no se conoce, por su precio. Los sonidos y frases son archivos de la app.
- Por alerta se cambia dibujo, foto o GIF, sonido, personaje, mensaje y audios propios, sin límite de cantidad.
- Cada audio y su dibujo duran 15 segundos de fábrica y 30 como mucho. De los archivos largos solo se guardan los primeros 30 segundos, y las fotos se achican.
- La configuración se exporta a un archivo y se carga en otro teléfono, Android o iPhone. No lleva contraseñas, audios ni fotos.
- En iPhone los regalos bajan como aviso del sistema encima del juego, con DoxeoMbl en la pantalla de inicio. Los manda `publicar/avisos` (un objeto de Cloudflare por cuenta), que escucha el live solo con la página detrás y lo olvida todo al terminar. Probado en un iPhone con Mobile Legends acostado: el letrero baja. Los comentarios pueden ir como letrero. La voz sí suena sobre el juego con la mini pantalla: un video HLS que hace el servidor (`publicar/avisos/ventana.js`) y que flota desde Safari (`web/mini.html`).
- **Regalo que cierra el juego**: desde las monedas elegidas, la voz lo anuncia y lleva a la pantalla de inicio. Android no
  deja cerrar otra app del todo desde la 14, ni TikTok en ninguna: con TikTok se abre su ficha para «Forzar detención».

### Música (hecho)
- Canciones guardadas en el teléfono, con lista, volumen propio y controles en el panel flotante. Bajan solas
  cuando habla la voz. Trae tres canciones propias. Con Spotify y otras apps: tocar, pausar y saltar sin abrirlas.
- Lo descargado dentro de Spotify o YouTube está bloqueado en esa app y no se puede leer.

### Cortina (hecho)
- Pone la transmisión en negro sin pausar TikTok, mientras el creador sigue viendo su pantalla. A mano con el
  ojo del chat flotante o desde la notificación, o sola al salir de las apps que elija.
- No tapa teclado, barra de estado, avisos emergentes ni sonido. La automática tarda un instante en caer.

### Ruleta (hecho)
- Opciones a mano o con quienes donaron; hasta 24, todas con la misma probabilidad. La voz anuncia.

### Cambiador de voz (por probar en un teléfono real)
- Voces pedidas: gruesa, suave, robot, anónima y susurro. Se transforman en el teléfono, sin internet.
- Límite de Android: una app no puede cambiar el micrófono que usa otra, y dos apps normales no pueden
  grabar a la vez; una recibe silencio.
- Camino a probar: con audífonos, silenciar el micrófono en TikTok, transformar la voz en DoxeoMbl y
  dejar que TikTok la recoja como sonido del teléfono al compartir pantalla.
- Antes de construirlo, comprobar que TikTok suelta el micrófono al silenciarlo y medir el retraso.

## Tamaños y bloques

- La app ignora la letra y el zoom del teléfono: todos los teléfonos se dibujan igual (`Medida.kt`). El tamaño de letra se elige en Cuenta.
- Chat flotante: chat, regalos y ranking pueden ir juntos o en bloques aparte. Cada uno guarda sitio, tamaño y letra, por separado en vertical y en horizontal. «Posición fija» impide moverlos.
- Juego: el botón «Acomodar los bloques» deja arrastrar marcador, mensajes y botones, y cambiar su tamaño y letra. Un bloque que no cabe se encoge entero; lo que nadie ha movido se aparta del marcador.
