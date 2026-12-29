// Las pruebas miran los ajustes por dentro: abre las secciones según aparecen. Que nazcan plegadas lo comprueba juego.e2e.js.
module.exports = () => document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => document.querySelectorAll('details.seccion:not([open])').forEach(d => { d.open = true; })).observe(document, { childList: true, subtree: true }));
