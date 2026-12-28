// Lo escribe herramientas/preparar-web.py
const ESCENAS = [
 {
  "clave": "rosa",
  "nombre": "Rosa",
  "sonido": "magia",
  "entrada": "balanceo",
  "chispa": "petalos",
  "color": "#FF4D6D",
  "palabras": "rose rosa roses flower flor flowers bouquet tulip sunflower",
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
  "palabras": "heart hearts corazon corazones love amor",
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
  "palabras": "doughnut donut dona pizza burger hamburger coffee popcorn taco",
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
  "palabras": "ice helado cream lollipop popsicle snowman",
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
  "palabras": "perfume lipstick makeup fragrance",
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
  "palabras": "cap gorra hat sombrero sunglasses glasses gafas lentes shirt sneakers",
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
  "palabras": "confetti confeti party popper fiesta balloon balloons",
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
  "palabras": "money coin coins gold treasure tesoro monedas dinero cash",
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
  "palabras": "crown corona king queen castle castillo throne princess",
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
  "palabras": "firework fireworks fuegos fire fuego",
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
  "palabras": "lion leon tiger tigre leopard wolf gorilla leopardo",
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
  "palabras": "galaxy galaxia universe universo planet planeta star stars estrella moon luna",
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
  "palabras": "rocket cohete nave spaceship shuttle interstellar airplane plane jet avion space",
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
  "palabras": "car cars auto coche carro motorcycle moto drift racing train tren yacht",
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
  "palabras": "diamond diamante gem gems ring anillo crystal cristal jewel necklace",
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
  "palabras": "thunder lightning rayo trueno falcon storm zeus",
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
  "palabras": "bear osito teddy oso panda dog perro puppy corgi cat gato kitten bunny conejo capybara",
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
  "palabras": "trophy trofeo champion gg medal medalla football soccer boxing gamepad",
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
  "palabras": "kiss beso lips hug abrazo",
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
  "palabras": "dragon phoenix fenix whale ballena shark dinosaur",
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
  "palabras": "unicorn unicornio pegasus swan cisne fairy hada butterfly mariposa",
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
  "palabras": "cake pastel birthday cupcake torta tarta",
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
  "palabras": "microphone microfono mic song music concert guitar guitarra disco dj dance",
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
  "palabras": "gift gifts regalo box present",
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
const MOMENTOS = {"seguidor": [["animador_72", "¡Bienvenido seas a la familia! ¡Gracias por seguir!"], ["chispa_72", "¡Nuevo integrante de la familia! ¡Hola!"], ["primo_72", "¡Bienvenida la gente nueva! ¡Gracias por seguir!"]], "compartir": [["animador_75", "¡Gracias por compartir el live!"], ["chispa_75", "¡Gracias por compartir! ¡Eres un sol!"], ["primo_75", "¡Compartió el live, qué grande!"]], "likes": [["animador_78", "¡Lluvia de likes! ¡No paren!"], ["chispa_78", "¡Cuántos likes! ¡Los amo!"], ["primo_78", "¡Esos likes, esos likes! ¡Sigan!"]], "combo": [["animador_81", "¡Combo! ¡Combo! ¡Combo! ¡Imparable!"], ["chispa_81", "¡Otro! ¡Y otro! ¡Y otro! ¡Para, que lloro!"], ["primo_81", "¡Combo! ¡Alguien que lo detenga!"]], "mega": [["animador_84", "¡No lo puedo creer! ¡El regalo de la noche!"], ["chispa_84", "¡Voy a llorar! ¡Esto es demasiado!"], ["primo_84", "¡Hermano, qué acabo de ver! ¡Gracias!"]]};
const REGALOS = {"rose": ["una rosa", "rosas"], "doughnut": ["una dona", "donas"], "heart": ["un corazón", "corazones"], "heart me": ["un corazón", "corazones"], "snowy heart": ["un corazón nevado", "corazones nevados"], "finger heart": ["un corazón con los dedos", "corazones con los dedos"], "perfume": ["un perfume", "perfumes"], "ice cream cone": ["un helado", "helados"], "lion": ["un león", "leones"], "galaxy": ["una galaxia", "galaxias"], "cap": ["una gorra", "gorras"], "confetti": ["confeti", "confetis"], "hand hearts": ["un corazón con las manos", "corazones con las manos"], "love you": ["un te quiero", "te quiero"], "gg": ["un gg", "gg"], "ice cream": ["un helado", "helados"], "friendship necklace": ["un collar de amistad", "collares de amistad"], "paper crane": ["una grulla de papel", "grullas de papel"], "little crown": ["una coronita", "coronitas"], "crown": ["una corona", "coronas"], "hat and mustache": ["sombrero y bigote", "sombreros con bigote"], "sunglasses": ["unas gafas de sol", "gafas de sol"], "money gun": ["una lluvia de billetes", "lluvias de billetes"], "swan": ["un cisne", "cisnes"], "train": ["un tren", "trenes"], "fireworks": ["fuegos artificiales", "fuegos artificiales"], "sports car": ["un auto deportivo", "autos deportivos"], "motorcycle": ["una moto", "motos"], "private jet": ["un avión privado", "aviones privados"], "rocket": ["un cohete", "cohetes"], "interstellar": ["un viaje interestelar", "viajes interestelares"], "whale diving": ["una ballena", "ballenas"], "dragon flame": ["un dragón de fuego", "dragones de fuego"], "phoenix": ["un fénix", "fénix"], "falcon": ["un halcón", "halcones"], "leon the kitten": ["un gatito", "gatitos"], "teddy bear": ["un osito", "ositos"], "birthday cake": ["un pastel", "pasteles"], "diamond ring": ["un anillo de diamante", "anillos de diamante"], "tiktok universe": ["el universo de TikTok", "universos de TikTok"], "treasure chest": ["un cofre del tesoro", "cofres del tesoro"], "microphone": ["un micrófono", "micrófonos"]};
const MALAS = ["mierda", "puta", "puto", "putas", "putita", "putito", "hijueputa", "hijoputa", "hdp", "hpta", "gonorrea", "malparido", "malparida", "pendejo", "pendeja", "cabron", "cabrona", "verga", "vergas", "marica", "maricon", "joto", "culero", "culera", "chingada", "chingar", "chingas", "pinche", "mamaguevo", "mamahuevo", "conchatumadre", "ctm", "csm", "ptm", "imbecil", "estupido", "estupida", "idiota", "zorra", "perra", "gilipollas", "capullo", "coño", "carajo", "pelotudo", "pelotuda", "fuck", "fucking", "fucker", "motherfucker", "shit", "bitch", "asshole", "cunt", "dick", "pussy", "whore", "slut", "nigger", "nigga", "faggot", "retard", "porra", "caralho", "merda", "foder", "fodase", "buceta", "viado", "arrombado", "cuzao", "putain", "merde", "connard", "connasse", "salope", "encule", "batard", "scheisse", "scheiße", "arschloch", "hurensohn", "wichser", "fotze", "schlampe", "pute", "nique", "encule", "ntm", "fdp", "сука", "сучка", "блять", "блядь", "хуй", "хуйня", "пизда", "ебать", "ебаный", "мудак", "пидор", "пидорас", "гандон", "orospu", "siktir", "amk", "piç", "yarrak", "كسمك", "شرموطة", "قحبة", "putangina", "tangina", "ulol", "anjing", "bangsat", "kontol", "memek", "ngentot", "madarchod", "bhenchod", "chutiya", "मादरचोद", "चूतिया", "씨발", "시발", "병신", "개새끼", "좆", "傻逼", "操你妈", "他妈的", "草泥马", "婊子", "くそったれ", "ちんこ", "まんこ", "cazzo", "stronzo", "stronza", "puttana", "vaffanculo", "minchia"];
