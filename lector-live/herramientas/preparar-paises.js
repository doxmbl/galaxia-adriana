// Dibuja la silueta de cada país con su bandera dentro (256×256, fondo transparente).
// npm i world-atlas@2 topojson-client@3 d3-geo@3 flag-icons@7; node preparar-paises.js <node_modules> <destino>
const fs = require('fs'), path = require('path');
const [, , modulos, destino] = process.argv;
const { chromium } = require('playwright');
const PAISES = { mx: 484, co: 170, pe: 604, ar: 32, cl: 152, ve: 862, ec: 218, bo: 68, gt: 320, do: 214, hn: 340, sv: 222, ni: 558, cr: 188, pa: 591, cu: 192, py: 600, uy: 858, pr: 630, es: 724, us: 840, br: 76 };
(async () => {
  const leer = r => fs.readFileSync(path.join(modulos, r), 'utf8');
  const nav = await chromium.launch(), pag = await nav.newPage({ viewport: { width: 256, height: 256 } });
  await pag.setContent('<body style="margin:0"></body>');
  for (const r of ['d3-array/dist/d3-array.min.js', 'd3-geo/dist/d3-geo.min.js', 'topojson-client/dist/topojson-client.min.js']) await pag.addScriptTag({ content: leer(r) });
  await pag.evaluate(m => { window.todos = topojson.feature(m, m.objects.countries).features; }, JSON.parse(leer('world-atlas/countries-10m.json')));
  for (const [iso, id] of Object.entries(PAISES)) {
    const bandera = 'data:image/svg+xml;base64,' + Buffer.from(leer(`flag-icons/flags/4x3/${iso}.svg`)).toString('base64');
    await pag.evaluate(async ([id, bandera]) => {
      const { geoArea, geoCentroid, geoPath, geoAzimuthalEqualArea } = d3;
      const f = todos.find(x => +x.id === id);
      // Sin islas lejanas ni diminutas: harían pequeño al resto del país.
      const partes = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)
        .map(c => ({ type: 'Polygon', coordinates: c })).sort((a, b) => geoArea(b) - geoArea(a));
      const c = geoCentroid(partes[0]), lejos = id === 840 || id === 152 ? 25 : id === 724 || id === 218 ? 6 : id === 630 ? .7 : 14;
      const cerca = partes.filter(p => { const q = geoCentroid(p); return Math.hypot((q[0] - c[0]) * Math.cos(c[1] * Math.PI / 180), q[1] - c[1]) < lejos && geoArea(p) > geoArea(partes[0]) * .002; });
      const g = { type: 'MultiPolygon', coordinates: cerca.map(p => p.coordinates) };
      const trazo = geoPath(geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[10, 10], [246, 246]], g));
      const d = trazo(g), [[x0, y0], [x1, y1]] = trazo.bounds(g);
      const ancho = Math.max(1, Math.min(2.6, 95 / (x1 - x0))); // Chile sería un hilo
      document.body.innerHTML = `<svg width="256" height="256" style="display:block"><g transform="translate(${128 - 128 * ancho}) scale(${ancho},1)"><clipPath id="k"><path d="${d}"/></clipPath>
        <image clip-path="url(#k)" href="${bandera}" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" preserveAspectRatio="none"/>
        <path d="${d}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g></svg>`;
      const i = new Image(); i.src = bandera; await i.decode();
    }, [id, bandera]);
    await pag.screenshot({ path: path.join(destino, iso + '.png'), omitBackground: true });
  }
  await nav.close();
})();
