#version 300 es
precision highp float;

uniform vec2 uPantalla;
uniform vec2 uCentro;   // en anchos de pantalla, desde el centro
uniform float uRadio;
uniform mat3 uGiro;
uniform float uTiempo;
uniform sampler2D uTierra;
uniform sampler2D uRelieve;
uniform sampler2D uNubes;
uniform sampler2D uPintura; // color del dueño; alfa 0 = libre
uniform float uLuna;        // 1 en la luna de países
out vec4 color;

const float PI = 3.14159265;

float azar(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }

float ruido(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(
        mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 estrellas(vec2 p, float celda, float umbral) {
    vec2 g = p * celda, id = floor(g);
    float h = azar(vec3(id, celda));
    if (h < umbral) return vec3(0);
    vec2 c = .25 + .5 * vec2(azar(vec3(id, 1.)), azar(vec3(id, 2.)));
    float d = length(fract(g) - c);
    float brillo = .65 + .35 * sin(uTiempo * (1. + 2. * h) + h * 60.);
    return mix(vec3(.7, .85, 1), vec3(1, .9, .75), azar(vec3(id, 3.))) * smoothstep(.09, .0, d) * brillo;
}

vec2 mapa(vec3 w) { return vec2(atan(w.x, w.z) / (2. * PI) + .5, .5 - asin(clamp(w.y, -1., 1.)) / PI); }

void main() {
    vec2 p = (gl_FragCoord.xy - .5 * uPantalla) / uPantalla.x;
    vec2 d = (p - uCentro) / uRadio;
    float r = length(d);
    vec3 luz = normalize(vec3(-.55, .6, .62));

    // Espacio: azul profundo con una nebulosa suave alrededor del planeta.
    float n = ruido(vec3(p * 3.2, 4.)) * .6 + ruido(vec3(p * 7., 9.)) * .4;
    vec3 fondo = mix(vec3(.030, .043, .115), vec3(.075, .085, .235), smoothstep(.35, .8, n));
    fondo += vec3(.13, .05, .17) * smoothstep(.55, .9, n) * exp(-1.2 * length(p - uCentro - vec2(.3, .25)));
    fondo += estrellas(p, 26., .86) + .7 * estrellas(p + 3.7, 52., .90);
    float lado = .5 + .5 * dot(normalize(d + 1e-4), luz.xy);
    fondo += mix(vec3(.20, .55, 1.), vec3(.34, .38, .52) * .6, uLuna) * (exp(-9. * max(r - 1., 0.)) * (.25 + .75 * lado) * .75);

    vec3 c = fondo;
    float borde = fwidth(r);
    if (r < 1. + borde) {
        vec3 v = vec3(d, sqrt(max(0., 1. - r * r)));
        vec3 w = uGiro * v;
        vec2 uv = mapa(w);
        vec3 suelo = texture(uTierra, uv).rgb;
        suelo = pow(suelo, vec3(mix(.82, 1.25, uLuna))) * 1.18;
        float agua = smoothstep(.02, .10, suelo.b - max(suelo.r, suelo.g * .92)) * (1. - uLuna);

        suelo = mix(suelo, vec3(.05, .24, .58), agua * .5);

        // Relieve: la altura inclina la luz.
        vec2 e = vec2(1. / 1024., 1. / 512.);
        float hx = texture(uRelieve, uv + vec2(e.x, 0)).r - texture(uRelieve, uv - vec2(e.x, 0)).r;
        float hy = texture(uRelieve, uv + vec2(0, e.y)).r - texture(uRelieve, uv - vec2(0, e.y)).r;
        vec3 este = normalize(vec3(w.z, 0., -w.x) + 1e-5), norte = cross(w, este);
        vec3 nw = normalize(w - mix(3.2, 4.6, uLuna) * (hx * este - hy * norte));
        vec3 nv = transpose(uGiro) * nw;

        // Pintura: el ruido rompe la cuadrícula del mapa y deja el borde orgánico.
        vec2 tiembla = (1. - uLuna) * (vec2(ruido(w * 38.), ruido(w * 38. + 17.)) - .5);
        vec4 capa = texture(uPintura, uv + tiembla * vec2(.007 / max(.15, sqrt(1. - w.y * w.y)), .012));
        if (uLuna > .5) {
            // Bandera impresa en la roca: deja ver los cráteres.
            float gris = dot(suelo, vec3(.33));
            suelo = mix(suelo, capa.rgb / max(capa.a, .01) * (.72 + .5 * gris), capa.a);
        }
        float pintura = smoothstep(.42, .58, capa.a) * (1. - uLuna);
        suelo = mix(suelo, capa.rgb / max(capa.a, .01) * (.78 + .22 * smoothstep(.45, 1., capa.a)), pintura);

        float dif = max(dot(nv, luz), 0.);
        float sombra = smoothstep(-.12, .55, dot(v, luz));
        vec3 media = normalize(luz + vec3(0, 0, 1));
        float reflejo = pow(max(dot(mix(v, nv, .5), media), 0.), 46.);
        vec3 bola = suelo * (.20 + 1.10 * mix(dif, sombra, .35));
        bola += reflejo * (.32 * agua * (1. - pintura) + .30 * pintura);

        float nube = (1. - uLuna) * texture(uNubes, uv + vec2(uTiempo * .0012, 0)).r * (1. - .8 * pintura);
        bola = mix(bola, vec3(1.02) * (.08 + sombra), nube * .72);

        float filo = pow(1. - v.z, 3.);
        bola = mix(bola, vec3(.33, .70, 1.) * (.18 + sombra), filo * .72 * (1. - uLuna * .85));
        c = mix(bola, fondo, smoothstep(1. - borde, 1. + borde, r));
    }
    color = vec4(c, 1);
}
