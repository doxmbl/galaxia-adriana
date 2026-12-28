/* El marco para la computadora: el mismo dentro de LIVE Studio y en la vista previa. */
const MarcoPC = {
  FABRICA: { estilo: 'rey', titulo: '', redes: [['TikTok', ''], ['Instagram', ''], ['Kick', '']], datos: ['regalo', 'donador'], alto: 30, largo: false, floja: true },
  montar(sitio) { new Marcos.Tira(sitio.children[0], true); new Marcos.Tira(sitio.children[2], false); },
  /** Un juego de lado, a todo el ancho de un live de pie: 16:9, o la pantalla entera de un teléfono largo. */
  juego: o => o.largo ? 25.4 : 31.7,
  poner(sitio, o) {
    sitio.style.setProperty('--alto', o.alto); sitio.style.setProperty('--juego', this.juego(o));
    Marcos.poner({ estilo: o.estilo, titulo: o.titulo, redes: o.redes, datos: o.datos, pc: true, movimiento: o.floja ? 'donar' : true });
  },
};
