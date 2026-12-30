'use strict';
/* La muchacha de la limpieza, la máquina, el robot y el gato en 3D, cada uno con su esqueleto. Usan el mismo armador que Escape del dragón. */
(() => {
  const { Malla, hex, mix, mallas, PARES } = HuesosEscape, S = Math.sin, C = Math.cos;
  const VERDE = hex('#1f9c98'), VERDE2 = hex('#14706f'), BLANCO = hex('#fbf6ec'), PIEL = hex('#f3b78f'), ROJO = hex('#e02f38'), ROJO2 = hex('#a81826'), PELO = hex('#2b1c22'), PELO2 = hex('#4a3038'), AMARILLO = hex('#ffc928'), AMARILLO2 = hex('#d99a12'), NOCHE = hex('#1a1218'), PALO = hex('#b97a45'), HEBRA = hex('#f3ead6'), GRIS = hex('#4b5563'), AGUA = hex('#6fdcff');

  // ---------- La muchacha de gorra roja con su trapeador ancho. Mira hacia +z; mide 1.75. ----------
  mallas.limpia = () => {
    const H = { cadera: [null, 0, .58, 0], torso: ['cadera', 0, .7, 0], pecho: ['torso', 0, .88, 0], cabeza: ['pecho', 0, 1.1, .01], coleta: ['cabeza', 0, 1.52, -.27], escoba: [null, 0, 0, 0] };
    for (const [l, s] of [['I', -1], ['D', 1]]) Object.assign(H, { ['brazo' + l]: ['pecho', s * .2, 1.02, 0], ['codo' + l]: ['brazo' + l, s * .245, .82, 0], ['mano' + l]: ['codo' + l, s * .255, .63, 0], ['muslo' + l]: ['cadera', s * .1, .56, 0], ['rodilla' + l]: ['muslo' + l, s * .11, .32, 0], ['pie' + l]: ['rodilla' + l, s * .11, .1, 0] });
    const m = new Malla(H), P = (y, x = 0, z = 0) => [x, y, z];
    m.tubo([[P(.48), .14, .13, VERDE2, 'cadera'], [P(.55), .2, .175, VERDE, 'cadera'], [P(.66), .205, .18, VERDE, 'cadera', 'torso', .4], [P(.76), .19, .165, VERDE, 'torso', 'pecho', .3], [P(.86), .195, .16, VERDE, 'pecho'], [P(.95), .2, .155, VERDE, 'pecho'], [P(.955), .205, .155, BLANCO, 'pecho'], [P(1.03), .18, .135, BLANCO, 'pecho'], [P(1.08), .1, .09, BLANCO, 'pecho', 'cabeza', .2]], 'y', 18, (c, g, j) => c === VERDE && j > 3 && (Math.abs(C(g)) > .8) ? BLANCO : c);
    for (const s of [-1, 1]) { m.tubo([[[s * .1, .93, .155], .03, .02, VERDE2, 'pecho'], [[s * .11, 1.04, .115], .032, .025, VERDE, 'pecho'], [[s * .11, 1.075, 0], .032, .03, VERDE, 'pecho'], [[s * .1, 1.03, -.12], .032, .025, VERDE, 'pecho'], [[s * .07, .92, -.16], .03, .02, VERDE, 'pecho']], 'y', 6); m.bola([s * .1, .945, .178], [.024, .024, .014], AMARILLO, 'pecho', .8); }
    m.caja([0, .83, .165], [.09, .06, .02], VERDE2, 'pecho'); m.tubo([[P(1.05, 0, .01), .058, .058, PIEL, 'pecho', 'cabeza', .5], [P(1.17, 0, .02), .062, .062, PIEL, 'cabeza']], 'y', 9);
    for (const [l, s] of [['I', -1], ['D', 1]]) {
      const b = 'brazo' + l, c = 'codo' + l, h = 'mano' + l, u = 'muslo' + l, r = 'rodilla' + l, p = 'pie' + l;
      m.tubo([[[s * .15, 1.045, 0], .05, .065, BLANCO, 'pecho', b, .5], [[s * .2, 1.03, 0], .08, .085, BLANCO, 'pecho', b, .7], [[s * .235, .93, 0], .088, .09, BLANCO, b], [[s * .238, .925, 0], .062, .066, PIEL, b], [[s * .245, .85, 0], .058, .062, PIEL, b, c, .3], [[s * .247, .79, 0], .056, .06, PIEL, b, c, .7], [[s * .25, .745, 0], .056, .06, PIEL, c], [[s * .25, .74, 0], .08, .083, AMARILLO, c], [[s * .253, .66, 0], .07, .073, AMARILLO, c, h, .3]], 'y', 11);
      m.bola([s * .256, .595, .01], [.066, .078, .07], AMARILLO, h, .25); m.bola([s * .215, .61, .05], [.027, .042, .03], AMARILLO, h, .25);
      m.tubo([[[s * .09, .6, 0], .095, .11, VERDE, 'cadera', u, .4], [[s * .1, .52, 0], .115, .125, VERDE, 'cadera', u, .8], [[s * .108, .4, 0], .108, .115, VERDE, u, r, .2], [[s * .11, .32, 0], .103, .11, VERDE, u, r, .5], [[s * .11, .255, 0], .105, .11, VERDE2, r], [[s * .11, .25, 0], .088, .095, AMARILLO, r], [[s * .11, .15, 0], .08, .088, AMARILLO, r, p, .4], [[s * .11, .1, .01], .085, .1, AMARILLO, p]], 'y', 12);
      m.bola([s * .112, .075, .055], [.09, .072, .16], AMARILLO, p, .3, n => n[1] < -.4 ? AMARILLO2 : AMARILLO); m.caja([s * .112, .025, .05], [.088, .022, .15], AMARILLO2, p);
    }
    // Cabeza grande, gorra y coleta.
    m.bola([0, 1.36, .03], [.265, .255, .25], PIEL, 'cabeza', 0, null, 12, 18); for (const s of [-1, 1]) m.bola([s * .262, 1.32, .02], [.04, .06, .04], PIEL, 'cabeza');
    m.fino = true; for (const s of [-1, 1]) { m.bola([s * .1, 1.345, .262], [.05, .066, .024], NOCHE, 'cabeza', 1); m.bola([s * .086, 1.372, .285], [.017, .02, .008], BLANCO, 'cabeza'); m.cono([s * .05, 1.445, .27], [s * .165, 1.45, .235], .016, PELO, 'cabeza'); m.bola([s * .165, 1.26, .215], [.04, .022, .016], hex('#f08f80'), 'cabeza'); }
    m.bola([0, 1.305, .29], [.024, .022, .022], hex('#e39a74'), 'cabeza'); m.bola([0, 1.225, .262], [.062, .036, .018], hex('#8a2030'), 'cabeza'); m.bola([0, 1.24, .274], [.05, .013, .01], BLANCO, 'cabeza'); m.fino = false;
    m.bola([0, 1.4, -.03], [.29, .25, .255], PELO, 'cabeza', .25, n => n[1] > .1 && n[1] < .3 ? PELO2 : PELO); for (const s of [-1, 1]) m.cono([s * .24, 1.45, .13], [s * .275, 1.2, .12], .06, PELO, 'cabeza', .2, PELO2, 6);
    m.bola([0, 1.5, .0], [.302, .2, .285], ROJO, 'cabeza', .35, n => Math.abs(n[0]) < .07 || n[1] < -.12 ? ROJO2 : ROJO, 11, 18); m.caja([0, 1.475, .33], [.2, .022, .17], ROJO, 'cabeza', .35, n => n[1] < 0 ? ROJO2 : ROJO); m.bola([0, 1.71, 0], [.032, .02, .032], ROJO2, 'cabeza'); m.bola([0, 1.565, .262], [.06, .055, .02], BLANCO, 'cabeza');
    m.bola([0, 1.52, -.29], [.055, .055, .05], ROJO, 'coleta', .4); m.tubo([[[0, 1.52, -.31], .06, .055, PELO, 'coleta'], [[0, 1.5, -.42], .1, .09, PELO, 'coleta'], [[0, 1.38, -.53], .115, .1, PELO, 'coleta'], [[0, 1.22, -.56], .085, .08, PELO2, 'coleta'], [[0, 1.08, -.53], .015, .015, PELO2, 'coleta']], 'y', 9);
    // El trapeador: palo inclinado, barra y hebras.
    m.tubo([[[.02, .98, .2], .026, .026, PALO, 'escoba'], [[0, .14, .92], .026, .026, PALO, 'escoba']], 'y', 7); m.bola([.02, .985, .195], [.036, .036, .036], VERDE, 'escoba'); m.caja([0, .13, .95], [.62, .05, .075], VERDE, 'escoba', .5); m.tubo([[[0, .12, .9], .05, .05, VERDE2, 'escoba'], [[0, .24, .84], .035, .035, VERDE2, 'escoba']], 'y', 8);
    for (let i = 0; i < 15; i++) { const x = (i - 7) * .085; m.cono([x * 1.05, .012, 1.05 + (i % 3) * .03], [x, .2, .95], .1, HEBRA, 'escoba', .15, HEBRA, 6); m.cono([x * 1.05, .012, .86 - (i % 2) * .03], [x, .2, .95], .095, mix(HEBRA, GRIS, .16), 'escoba', .1, HEBRA, 6); } m.caja([0, .05, .95], [.66, .05, .13], HEBRA, 'escoba', .15);
    return m.cerrar();
  };

  // ---------- La máquina de lavar pisos. ----------
  mallas.maquina = () => {
    const m = new Malla({ base: [null, 0, 0, 0], disco: [null, 0, .06, .95], volante: ['base', 0, .95, .42] });
    m.caja([0, .32, -.15], [.42, .2, .62], AMARILLO, 'base', .5, n => n[1] < -.3 ? GRIS : AMARILLO); m.caja([0, .56, -.42], [.38, .16, .3], VERDE, 'base', .4); m.caja([0, .62, -.12], [.26, .06, .22], NOCHE, 'base'); m.caja([0, .78, -.36], [.24, .2, .06], NOCHE, 'base');
    m.tubo([[[0, .4, .42], .08, .08, VERDE2, 'base'], [[0, .92, .34], .05, .05, VERDE2, 'base']], 'y', 8); m.tubo([[[0, .93, .33], .2, .17, NOCHE, 'volante'], [[0, .96, .325], .2, .17, NOCHE, 'volante']], 'y', 12); for (const s of [-1, 1]) for (const z of [-.5, .25]) m.bola([s * .42, .13, z], [.07, .14, .14], NOCHE, 'base');
    m.tubo([[[0, .1, .7], .62, .34, VERDE, 'base'], [[0, .2, .7], .56, .3, VERDE, 'base'], [[0, .24, .7], .3, .2, AMARILLO, 'base']], 'y', 18); m.tubo([[[0, 0, .7], .66, .38, HEBRA, 'disco'], [[0, .1, .7], .62, .35, HEBRA, 'disco']], 'y', 18); m.bola([0, .42, .5], [.06, .05, .03], BLANCO, 'base', 1.4); return m.cerrar();
  };

  // ---------- El robot redondo que ayuda. ----------
  mallas.robot = () => {
    const m = new Malla({ base: [null, 0, 0, 0], cepillo: [null, 0, 0, 0] }); m.tubo([[[0, .05, 0], .42, .42, GRIS, 'base'], [[0, .1, 0], .46, .46, BLANCO, 'base'], [[0, .22, 0], .45, .45, BLANCO, 'base'], [[0, .26, 0], .38, .38, BLANCO, 'base'], [[0, .27, 0], .28, .28, NOCHE, 'base'], [[0, .3, 0], .22, .22, NOCHE, 'base']], 'y', 20);
    for (const s of [-1, 1]) m.bola([s * .09, .305, .08], [.035, .02, .05], AGUA, 'base', 1.6); m.bola([0, .3, -.06], [.06, .015, .02], AGUA, 'base', 1.6); m.caja([0, .15, .44], [.2, .03, .03], AGUA, 'base', 1.4); for (let i = 0; i < 6; i++) { const a = i * 1.047; for (const s of [-1, 1]) m.cono([s * .3, .05, .3], [s * .3 + C(a) * .2, .02, .3 + S(a) * .2], .025, NOCHE, 'base'); } return m.cerrar();
  };

  // ---------- El gato naranja de pañuelo rojo. Mira hacia +z; mide 1 de alto. ----------
  const NAR = hex('#f58f2c'), NAR2 = hex('#d3661a'), CREMA = hex('#ffe9cd'), ROSA = hex('#f59aa0'), OJO = hex('#4fae3c'), ORO = hex('#ffcb3c');
  mallas.gato = () => {
    const H = { cuerpo: [null, 0, .46, 0], pecho: ['cuerpo', 0, .5, .2], cabeza: ['pecho', 0, .66, .38], cola1: ['cuerpo', 0, .56, -.34], cola2: ['cola1', 0, .72, -.5], cola3: ['cola2', 0, .92, -.55], cola4: ['cola3', 0, 1.1, -.5] };
    for (const [l, s] of [['I', -1], ['D', 1]]) Object.assign(H, { ['oreja' + l]: ['cabeza', s * .17, .98, .4], ['mano' + l]: ['pecho', s * .15, .4, .24], ['palma' + l]: ['mano' + l, s * .16, .2, .25], ['pata' + l]: ['cuerpo', s * .16, .4, -.22], ['planta' + l]: ['pata' + l, s * .17, .2, -.24] });
    const m = new Malla(H), raya = (c, g, j) => { const b = S(g); return b < -.55 ? CREMA : j % 2 && b > -.2 ? NAR2 : NAR; };
    m.tubo([[[0, .48, -.44], .07, .08, NAR, 'cuerpo'], [[0, .47, -.36], .2, .2, NAR, 'cuerpo'], [[0, .46, -.24], .26, .25, NAR, 'cuerpo'], [[0, .455, -.12], .275, .26, NAR, 'cuerpo'], [[0, .455, 0], .275, .255, NAR, 'cuerpo', 'pecho', .3], [[0, .47, .12], .262, .245, NAR, 'cuerpo', 'pecho', .7], [[0, .49, .24], .235, .23, NAR, 'pecho'], [[0, .53, .33], .17, .19, CREMA, 'pecho'], [[0, .56, .38], .08, .1, CREMA, 'pecho', 'cabeza', .4]], 'z', 18, raya);
    // Pañuelo y cascabel.
    m.tubo([[[0, .6, .27], .19, .16, ROJO, 'pecho', 'cabeza', .3], [[0, .62, .36], .21, .17, ROJO, 'pecho', 'cabeza', .5], [[0, .66, .41], .17, .15, ROJO2, 'pecho', 'cabeza', .6]], 'z', 14); m.cono([0, .56, .42], [0, .36, .47], .11, ROJO, 'pecho', .2, ROJO2, 6); m.bola([0, .5, .5], [.05, .05, .05], ORO, 'pecho', 1.2);
    // Cabeza.
    m.bola([0, .82, .42], [.29, .25, .25], NAR, 'cabeza', .1, (n, i, j) => n[2] > .35 && n[1] < -.1 ? CREMA : n[1] > .35 && Math.abs(n[0]) < .5 && (Math.round((n[0] + 1) * 9) % 2) ? NAR2 : n[1] < .25 && Math.abs(n[0]) > .86 && j % 2 ? NAR2 : NAR, 14, 22); for (const s of [-1, 1]) { m.bola([s * .06, .745, .65], [.075, .055, .05], CREMA, 'cabeza'); const o = 'oreja' + (s < 0 ? 'I' : 'D'); m.cono([s * .17, .98, .4], [s * .25, 1.26, .38], .12, NAR, o, .1, NAR2, 7); m.fino = true; m.cono([s * .172, 1.0, .455], [s * .235, 1.19, .425], .07, ROSA, o, 0, ROSA, 5); m.fino = false; }
    m.fino = true; for (const s of [-1, 1]) { m.bola([s * .12, .855, .632], [.066, .074, .03], BLANCO, 'cabeza', .8); m.bola([s * .115, .852, .652], [.05, .062, .022], OJO, 'cabeza', 1); m.bola([s * .112, .85, .67], [.025, .05, .012], NOCHE, 'cabeza', 1); m.bola([s * .1, .878, .682], [.014, .016, .006], BLANCO, 'cabeza'); for (const k of [-1, 0, 1]) m.cono([s * .12, .755 + k * .02, .66], [s * .37, .77 + k * .055, .58], .007, BLANCO, 'cabeza'); } m.bola([0, .785, .695], [.032, .022, .022], ROSA, 'cabeza'); m.bola([0, .705, .66], [.045, .03, .025], hex('#8a2030'), 'cabeza'); m.fino = false;
    // Cola gruesa con rayas y patas.
    m.tubo([[[0, .5, -.36], .085, .085, NAR, 'cuerpo', 'cola1', .5], [[0, .6, -.44], .085, .085, NAR2, 'cola1'], [[0, .7, -.5], .085, .085, NAR, 'cola1', 'cola2', .5], [[0, .81, -.535], .085, .085, NAR2, 'cola2'], [[0, .92, -.55], .085, .085, NAR, 'cola2', 'cola3', .5], [[0, 1.02, -.53], .083, .083, NAR2, 'cola3'], [[0, 1.11, -.5], .08, .08, NAR, 'cola3', 'cola4', .5], [[0, 1.2, -.45], .07, .07, NAR2, 'cola4'], [[0, 1.27, -.4], .03, .03, NAR2, 'cola4']], 'y', 10);
    for (const [l, s] of [['I', -1], ['D', 1]]) for (const [a, b, x, z, r] of [['mano' + l, 'palma' + l, .15, .24, .09], ['pata' + l, 'planta' + l, .165, -.22, .11]]) { m.tubo([[[s * x, .48, z], r, r * 1.15, NAR, r > .1 ? 'cuerpo' : 'pecho', a, .5], [[s * x, .38, z], r * 1.05, r * 1.15, NAR, a], [[s * x, .28, z], r * .9, r * .95, NAR2, a, b, .3], [[s * x, .18, z], r * .82, r * .85, NAR, a, b, .8], [[s * x, .09, z], r * .85, r * .9, CREMA, b]], 'y', 10); m.bola([s * x, .05, z + .04], [r * 1.05, .055, r * 1.35], CREMA, b); }
    return m.cerrar();
  };

  // ---------- Posturas ----------
  const L = { I: -1, D: 1 }, POSES = HuesosEscape.POSES_CHAT = {
    /** `f`, el paso; `v`, de 0 a 1, qué tan rápido va. */
    limpia(R) {
      const f = R.paso, v = R.v, q = { cadera: [.12 + .1 * v, S(f) * -.1 * v, 0], torso: [.08, 0, 0], pecho: [.08, S(f) * .06 * v, 0], cabeza: [-.2 + S(f * 2) * .03 * v, S(f) * .05, 0], coleta: [.1 + S(f * 2 + 1) * .28 * v, 0, S(f) * .3 * v], escoba: [0, S(f) * .05 * v, 0, R.ancho || 1], alto: Math.abs(C(f)) * .05 * v - .02 };
      for (const l of ['I', 'D']) { const s = L[l], a = f + (s < 0 ? 0 : Math.PI); q['muslo' + l] = [-.12 - S(a) * .82 * v, 0, 0]; q['rodilla' + l] = [.18 + 1.15 * Math.max(0, C(a + .25)) * v, 0, 0]; q['pie' + l] = [-.06, 0, 0]; } q.brazoI = [-.95, 0, .42]; q.codoI = [-.75, .2, .3]; q.brazoD = [-.62, 0, -.42]; q.codoD = [-.62, 0, -.32]; return q;
    },
    patina(R) { const q = POSES.limpia({ ...R, v: 0 }), a = S(R.t * 5); q.cadera = [.35, 0, a * .1]; q.alto = -.06; q.musloI = [-.5 + a * .5, 0, -.1]; q.rodillaI = [.7 - a * .3, 0, 0]; q.musloD = [-.5 - a * .5, 0, .1]; q.rodillaD = [.7 + a * .3, 0, 0]; return q; },
    sentada: () => PARES({ cadera: [0, 0, 0], torso: [.05, 0, 0], pecho: [0, 0, 0], cabeza: [-.05, 0, 0], coleta: [.3, 0, 0], escoba: [0, 0, 0, 0], alto: .18 }, { muslo: [-1.45, 0, -.1], rodilla: [1.35, 0, 0], pie: [0, 0, 0], brazo: [-.95, 0, .1], codo: [-.5, 0, 0] }),
    resbala: R => PARES({ cadera: [-1.15, 0, S(R.t * 14) * .25], torso: [-.15, 0, 0], pecho: [0, S(R.t * 10) * .2, 0], cabeza: [.55, 0, S(R.t * 12) * .25], coleta: [-.7, 0, 0], escoba: [-.5, .8, 0, 1], alto: -.34 }, { muslo: [-.55 + S(R.t * 18) * .4, 0, -.35], rodilla: [.5, 0, 0], pie: [0, 0, 0], brazo: [S(R.t * 15) * .5, 0, -1.9], codo: [-.4, 0, 0] }),
    feliz: R => { const b = Math.abs(S(R.t * 5.5)); return PARES({ cadera: [0, S(R.t * 2.75) * .35, 0], torso: [0, 0, 0], pecho: [-.08, 0, 0], cabeza: [-.12, 0, S(R.t * 5.5) * .12], coleta: [-b * .7, 0, 0], escoba: [0, 0, 0, 1], alto: b * .42 }, { muslo: [-.1 - b * .5, 0, -.18], rodilla: [.2 + b, 0, 0], pie: [0, 0, 0], brazo: [-.1, 0, -2.6 + S(R.t * 11) * .25], codo: [-.3, 0, 0] }); },
    // El gato corre a galope: primero las manos, luego las patas.
    gato(R) {
      const f = R.paso, v = R.v, a = S(f), q = { cuerpo: [a * .16 * v, 0, S(f * .5) * .02], pecho: [-a * .2 * v, 0, 0], cabeza: [-.02 + a * .1 * v, S(R.t * .9) * .18 * (1 - v), 0], alto: Math.max(0, C(f)) * .14 * v + S(R.t * 3) * .008 };
      for (const l of ['I', 'D']) { const s = L[l], d = s * .22; q['mano' + l] = [-S(f + d) * 1.05 * v, 0, 0]; q['palma' + l] = [Math.max(0, C(f + d)) * .9 * v, 0, 0]; q['pata' + l] = [S(f + d + .5) * 1.0 * v, 0, 0]; q['planta' + l] = [Math.max(0, -C(f + d + .5)) * .9 * v, 0, 0]; q['oreja' + l] = [-.25 * v, 0, s * -.08 + (S(R.t * 1.7) > .97 ? .25 : 0)]; } for (let k = 1; k < 5; k++) q['cola' + k] = [-.38 * v + S(R.t * 2.2 - k * .6) * .07, 0, S(R.t * (2.4 + 5 * v) - k * .7) * .2]; return q;
    },
    gatoSalta(R) { const u = Math.max(-1, Math.min(1, R.vy / 9)), q = { cuerpo: [-u * .55, 0, 0], pecho: [-u * .12, 0, 0], cabeza: [u * .3, 0, 0], alto: 0 }; for (const l of ['I', 'D']) { const s = L[l]; q['mano' + l] = [-1.15 + (u < 0 ? .5 : 0), 0, s * .14]; q['palma' + l] = [u < 0 ? .1 : .45, 0, 0]; q['pata' + l] = [u > 0 ? 1.05 : -.55, 0, s * .1]; q['planta' + l] = [u > 0 ? .3 : .5, 0, 0]; q['oreja' + l] = [-.45, 0, s * -.12]; } for (let k = 1; k < 5; k++) q['cola' + k] = [-.3 - u * .16, 0, S(R.t * 13 - k * .8) * .16]; return q; },
    gatoGira(R) { const q = POSES.gatoSalta({ ...R, vy: -4 }); for (const l of ['I', 'D']) { q['mano' + l] = [S(R.t * 22 + L[l]) * .9 - .6, 0, L[l] * .4]; q['pata' + l] = [C(R.t * 22 + L[l]) * .9, 0, L[l] * .3]; } return q; },
    gatoVuela(R) { const q = POSES.gatoSalta({ ...R, vy: 2 }); q.cuerpo = [.1 + S(R.t * 6) * .06, 0, S(R.t * 3) * .12]; q.cabeza = [-.12, 0, 0]; return q; },
    gatoFeliz(R) { const b = Math.abs(S(R.t * 6)), q = { cuerpo: [-1.1, S(R.t * 3) * .3, 0], pecho: [-.05, 0, 0], cabeza: [1.0, 0, S(R.t * 6) * .15], alto: .12 + b * .4 }; for (const l of ['I', 'D']) { const s = L[l]; q['mano' + l] = [-1.6 + S(R.t * 12) * .3, 0, s * .5]; q['palma' + l] = [0, 0, 0]; q['pata' + l] = [1.15 - b * .4, 0, s * .1]; q['planta' + l] = [-.1, 0, 0]; q['oreja' + l] = [0, 0, 0]; } for (let k = 1; k < 5; k++) q['cola' + k] = [.35, 0, S(R.t * 9 - k * .7) * .25]; return q; },
  };
  /** Pasa de una postura a otra sin saltos. */
  HuesosEscape.sigue = (p, q, k) => { for (const n in q) if (n === 'alto') p.alto = (p.alto || 0) + (q.alto - (p.alto || 0)) * k; else { const b = q[n], a = p[n] || (p[n] = [...b]); for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k; if (b[3] != null) a[3] = (a[3] ?? 1) + (b[3] - (a[3] ?? 1)) * k; } return p; };
})();
