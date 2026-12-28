// Lo escribe herramientas/preparar-web.py
const ESCENAS = [
 {
  "clave": "rosa",
  "nombre": "Rosa",
  "sonido": "magia",
  "entrada": "balanceo",
  "chispa": "petalos",
  "color": "#FF4D6D",
  "frases": [
   [
    "animador_00",
    "¡Una rosa! ¡Qué detallazo, muchas gracias!"
   ],
   [
    "chispa_00",
    "¡Ay, una rosa! ¡Me muero, qué linda!"
   ],
   [
    "primo_00",
    "¡Oye, una rosa! ¡Qué romántico te pusiste!"
   ]
  ]
 },
 {
  "clave": "corazon",
  "nombre": "Corazón",
  "sonido": "latido",
  "entrada": "latido",
  "chispa": "corazones",
  "color": "#FF5C8A",
  "frases": [
   [
    "animador_03",
    "¡Corazón recibido! ¡Aquí va el mío de vuelta!"
   ],
   [
    "chispa_03",
    "¡Un corazón! ¡Yo también te quiero!"
   ],
   [
    "primo_03",
    "¡Corazón para ti también, mi gente!"
   ]
  ]
 },
 {
  "clave": "dona",
  "nombre": "Dona",
  "sonido": "mordida",
  "entrada": "giro",
  "chispa": "confeti",
  "color": "#FF6FC3",
  "frases": [
   [
    "animador_06",
    "¡Una dona! ¡Y yo con hambre!"
   ],
   [
    "chispa_06",
    "¡Dona! ¡Adiós a la dieta!"
   ],
   [
    "primo_06",
    "¡Una donita! ¿Y el café?"
   ]
  ]
 },
 {
  "clave": "helado",
  "nombre": "Helado",
  "sonido": "hielo",
  "entrada": "balanceo",
  "chispa": "copos",
  "color": "#7FE3D0",
  "frases": [
   [
    "animador_09",
    "¡Un helado! ¡Se congeló el live!"
   ],
   [
    "chispa_09",
    "¡Heladito! ¡Justo lo que quería!"
   ],
   [
    "primo_09",
    "¡Heladito con este calor! ¡Crack!"
   ]
  ]
 },
 {
  "clave": "perfume",
  "nombre": "Perfume",
  "sonido": "perfume",
  "entrada": "salto",
  "chispa": "burbujas",
  "color": "#B18CFF",
  "frases": [
   [
    "animador_12",
    "¡Perfume! ¡Qué elegancia la tuya!"
   ],
   [
    "chispa_12",
    "¡Perfumito! ¡Hoy salgo oliendo a millones!"
   ],
   [
    "primo_12",
    "¡Perfume! ¿Me estás diciendo algo?"
   ]
  ]
 },
 {
  "clave": "gorra",
  "nombre": "Gorra",
  "sonido": "scratch",
  "entrada": "caida",
  "chispa": "estrellas",
  "color": "#FFC629",
  "frases": [
   [
    "animador_15",
    "¡Gorra puesta! ¡A ganar se ha dicho!"
   ],
   [
    "chispa_15",
    "¡Gorrita nueva! ¿Qué tal me queda?"
   ],
   [
    "primo_15",
    "¡Gorrita al revés y a jugar!"
   ]
  ]
 },
 {
  "clave": "confeti",
  "nombre": "Confeti",
  "sonido": "confeti",
  "entrada": "salto",
  "chispa": "confeti",
  "color": "#FF9F43",
  "frases": [
   [
    "animador_18",
    "¡Confeti! ¡Esto ya es una fiesta!"
   ],
   [
    "chispa_18",
    "¡Confeti! ¡Fiesta, fiesta, fiesta!"
   ],
   [
    "primo_18",
    "¡Confeti! ¡Y mañana quién barre!"
   ]
  ]
 },
 {
  "clave": "monedas",
  "nombre": "Tesoro",
  "sonido": "monedas",
  "entrada": "caida",
  "chispa": "monedas",
  "color": "#FFC629",
  "frases": [
   [
    "animador_21",
    "¡Monedas y más monedas! ¡Gracias!"
   ],
   [
    "chispa_21",
    "¡Moneditas! ¡Me hiciste el día!"
   ],
   [
    "primo_21",
    "¡Moneditas! ¡Ya tengo para el pasaje!"
   ]
  ]
 },
 {
  "clave": "corona",
  "nombre": "Corona",
  "sonido": "fanfarria",
  "entrada": "caida",
  "chispa": "estrellas",
  "color": "#FFD75E",
  "frases": [
   [
    "animador_24",
    "¡Una corona! ¡De pie, que entra la realeza!"
   ],
   [
    "chispa_24",
    "¡Una corona! ¡Por fin me reconocen!"
   ],
   [
    "primo_24",
    "¡Corona! ¡Ahora me dicen majestad!"
   ]
  ]
 },
 {
  "clave": "fuegos",
  "nombre": "Fuegos",
  "sonido": "fuegos",
  "entrada": "despegue",
  "chispa": "fuego",
  "color": "#FF7A3D",
  "frases": [
   [
    "animador_27",
    "¡Fuegos artificiales! ¡Miren ese cielo!"
   ],
   [
    "chispa_27",
    "¡Fuegos artificiales! ¡Qué hermosura!"
   ],
   [
    "primo_27",
    "¡Fuegos artificiales! ¡Asustaste al perro!"
   ]
  ]
 },
 {
  "clave": "leon",
  "nombre": "León",
  "sonido": "leon",
  "entrada": "rugido",
  "chispa": "estrellas",
  "color": "#FFB02E",
  "frases": [
   [
    "animador_30",
    "¡El león! ¡Señoras y señores, llegó el león!"
   ],
   [
    "chispa_30",
    "¡El león! ¡No, no, no! ¡El león!"
   ],
   [
    "primo_30",
    "¡El león! ¡No me lo creo, el león!"
   ]
  ]
 },
 {
  "clave": "galaxia",
  "nombre": "Galaxia",
  "sonido": "cosmos",
  "entrada": "giro",
  "chispa": "estrellas",
  "color": "#8E7BFF",
  "frases": [
   [
    "animador_33",
    "¡Una galaxia entera! ¡Muchísimas gracias!"
   ],
   [
    "chispa_33",
    "¡Una galaxia! ¡Me quedé sin palabras!"
   ],
   [
    "primo_33",
    "¡Una galaxia! ¡Me volaste la cabeza!"
   ]
  ]
 },
 {
  "clave": "nave",
  "nombre": "Nave",
  "sonido": "nave",
  "entrada": "despegue",
  "chispa": "fuego",
  "color": "#FFC629",
  "frases": [
   [
    "animador_36",
    "¡Una nave! ¡Abróchense los cinturones!"
   ],
   [
    "chispa_36",
    "¡Una nave! ¿A dónde nos vamos?"
   ],
   [
    "primo_36",
    "¡Una nave! ¡Vámonos de este planeta!"
   ]
  ]
 },
 {
  "clave": "auto",
  "nombre": "Auto",
  "sonido": "auto",
  "entrada": "carrera",
  "chispa": "fuego",
  "color": "#FF5252",
  "frases": [
   [
    "animador_39",
    "¡Un auto! ¡Enciendan esos motores!"
   ],
   [
    "chispa_39",
    "¡Un auto! ¡Yo manejo, yo manejo!"
   ],
   [
    "primo_39",
    "¡Un auto! ¡Y yo sin licencia!"
   ]
  ]
 },
 {
  "clave": "diamante",
  "nombre": "Diamante",
  "sonido": "cristal",
  "entrada": "salto",
  "chispa": "estrellas",
  "color": "#8FE8FF",
  "frases": [
   [
    "animador_42",
    "¡Un diamante! ¡Cómo brilla eso!"
   ],
   [
    "chispa_42",
    "¡Un diamante! ¡Brilla, brilla, brilla!"
   ],
   [
    "primo_42",
    "¡Un diamante! ¡Me hago millonario!"
   ]
  ]
 },
 {
  "clave": "rayo",
  "nombre": "Rayo",
  "sonido": "trueno",
  "entrada": "caida",
  "chispa": "rayos",
  "color": "#FFE14D",
  "frases": [
   [
    "animador_45",
    "¡Un rayo! ¡Se siente la energía!"
   ],
   [
    "chispa_45",
    "¡Un rayo! ¡Se me paró el pelo!"
   ],
   [
    "primo_45",
    "¡Un rayo! ¡Se fue la luz en el barrio!"
   ]
  ]
 },
 {
  "clave": "osito",
  "nombre": "Osito",
  "sonido": "juguete",
  "entrada": "salto",
  "chispa": "corazones",
  "color": "#E0A06A",
  "frases": [
   [
    "animador_48",
    "¡Un osito! ¡Qué ternura de regalo!"
   ],
   [
    "chispa_48",
    "¡Un osito! ¡Quiero abrazarlo ya!"
   ],
   [
    "primo_48",
    "¡Un osito! ¡No le digan a nadie que lloré!"
   ]
  ]
 },
 {
  "clave": "trofeo",
  "nombre": "Trofeo",
  "sonido": "aplausos",
  "entrada": "caida",
  "chispa": "confeti",
  "color": "#FFC629",
  "frases": [
   [
    "animador_51",
    "¡Un trofeo! ¡Esto es de campeones!"
   ],
   [
    "chispa_51",
    "¡Un trofeo! ¡Gané, gané, gané!"
   ],
   [
    "primo_51",
    "¡Un trofeo! ¡Y sin ganar nada!"
   ]
  ]
 },
 {
  "clave": "beso",
  "nombre": "Beso",
  "sonido": "beso",
  "entrada": "latido",
  "chispa": "corazones",
  "color": "#FF4D5E",
  "frases": [
   [
    "animador_54",
    "¡Un beso! ¡Me puse rojo!"
   ],
   [
    "chispa_54",
    "¡Un besito! ¡Muac para ti!"
   ],
   [
    "primo_54",
    "¡Un beso! ¡Tranquilos, tranquilos!"
   ]
  ]
 },
 {
  "clave": "dragon",
  "nombre": "Dragón",
  "sonido": "dragon",
  "entrada": "rugido",
  "chispa": "fuego",
  "color": "#4CD98A",
  "frases": [
   [
    "animador_57",
    "¡Un dragón! ¡Protejan sus teclados!"
   ],
   [
    "chispa_57",
    "¡Un dragón! ¡Corran, corran!"
   ],
   [
    "primo_57",
    "¡Un dragón! ¡Saquen los extintores!"
   ]
  ]
 },
 {
  "clave": "unicornio",
  "nombre": "Unicornio",
  "sonido": "unicornio",
  "entrada": "salto",
  "chispa": "estrellas",
  "color": "#F7A8E8",
  "frases": [
   [
    "animador_60",
    "¡Un unicornio! ¡La magia existe!"
   ],
   [
    "chispa_60",
    "¡Un unicornio! ¡Mi sueño de niña!"
   ],
   [
    "primo_60",
    "¡Un unicornio! ¡Lo sabía, existen!"
   ]
  ]
 },
 {
  "clave": "pastel",
  "nombre": "Pastel",
  "sonido": "fiesta",
  "entrada": "caida",
  "chispa": "confeti",
  "color": "#6F8BFF",
  "frases": [
   [
    "animador_63",
    "¡Pastel! ¡Hoy se celebra!"
   ],
   [
    "chispa_63",
    "¡Pastel! ¿Quién cumple años?"
   ],
   [
    "primo_63",
    "¡Pastel! ¡Yo traigo los platos!"
   ]
  ]
 },
 {
  "clave": "microfono",
  "nombre": "Micrófono",
  "sonido": "concierto",
  "entrada": "balanceo",
  "chispa": "notas",
  "color": "#FFC629",
  "frases": [
   [
    "animador_66",
    "¡Un micrófono! ¡Que empiece el show!"
   ],
   [
    "chispa_66",
    "¡Un micrófono! ¡Voy a cantar!"
   ],
   [
    "primo_66",
    "¡Un micrófono! ¡Perdón, vecinos!"
   ]
  ]
 },
 {
  "clave": "regalo",
  "nombre": "Sorpresa",
  "sonido": "regalo",
  "entrada": "salto",
  "chispa": "estrellas",
  "color": "#5C8DFF",
  "frases": [
   [
    "animador_69",
    "¡Un regalo! ¡Mil gracias por el apoyo!"
   ],
   [
    "chispa_69",
    "¡Ay, un regalo para mí! ¡Gracias!"
   ],
   [
    "primo_69",
    "¡Regalito! ¡Eres un grande!"
   ]
  ]
 }
];
