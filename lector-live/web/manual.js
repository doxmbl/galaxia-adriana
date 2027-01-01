// La tabla del manual y el botón de guardar.
const FILAS = [['Lee el chat en voz alta'], ['Alertas animadas con sonido'], ['Grabar tu voz y cambiar los textos'], ['Traducir comentarios'], ['Bloquear palabras y silenciar personas'], ['Leer solo a seguidores o a quien donó'], ['Meta del live y resumen'], ['Quién donó más, por persona y país'], ['Ruleta, notas y fotos flotantes'], ['Votación y sorteo con tu chat'], ['Respuestas solas y recordatorios'], ['Tu música de fondo'], ['Quince juegos con tu chat'], ['Chat sobre tu juego'], ['Avisos de regalos mientras juegas'], ['Planeta y luna', 'No'], ['Cortina para tapar otras apps', 'No'], ['Un regalo caro te saca del juego', 'No'], ['Vibrar con los regalos', 'No'], ['Pasar tus ajustes a otro teléfono']];
document.querySelector('tbody').append(...FILAS.map(([que, iphone = 'Sí']) => {
  const fila = document.createElement('tr'), t = document.createElement('th'); t.scope = 'row'; t.textContent = que;
  fila.append(t, ...[iphone, 'Sí'].map(v => Object.assign(document.createElement('td'), { textContent: v, className: v === 'Sí' ? 'si' : 'no' }))); return fila;
}));
document.getElementById('imprimir').onclick = () => print();
