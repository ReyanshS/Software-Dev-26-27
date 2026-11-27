import type { Lang, Level } from './types'
import type { CoachLine } from './lens'

/**
 * Curated, offline-first learning content. Everything the daily ritual and the
 * guided practice partner need lives here, so the app is fully usable before
 * any model key is configured.
 */

export type Theme =
  | 'everyday'
  | 'feelings'
  | 'friendship'
  | 'food'
  | 'travel'
  | 'work'
  | 'time'
  | 'nature'

export const THEMES: Record<Theme, { en: string; es: string }> = {
  everyday: { en: 'Everyday', es: 'El día a día' },
  feelings: { en: 'Feelings', es: 'Emociones' },
  friendship: { en: 'Friendship', es: 'Amistad' },
  food: { en: 'Food & drink', es: 'Comida' },
  travel: { en: 'Getting around', es: 'Viajes' },
  work: { en: 'Work', es: 'Trabajo' },
  time: { en: 'Time', es: 'El tiempo' },
  nature: { en: 'Outdoors', es: 'Al aire libre' },
}

export type WordSide = {
  term: string
  phonetic: string
  pos: string
  example: string
  /** The example, translated into the learner's other language. */
  gloss: string
}

export type Word = { theme: Theme; es: WordSide; en: WordSide }

export const WORDS: Word[] = [
  {
    theme: 'everyday',
    es: {
      term: 'la sobremesa',
      phonetic: 'soh-breh-MEH-sah',
      pos: 'noun · feminine',
      example: 'Nos quedamos de sobremesa hasta las cinco.',
      gloss: 'We stayed chatting after lunch until five.',
    },
    en: {
      term: 'the after-meal chat',
      phonetic: 'AF-tur meel chat',
      pos: 'noun',
      example: 'The after-meal chat is the best part of Sunday lunch.',
      gloss: 'La sobremesa es la mejor parte del almuerzo del domingo.',
    },
  },
  {
    theme: 'everyday',
    es: {
      term: 'aprovechar',
      phonetic: 'ah-proh-veh-CHAR',
      pos: 'verb',
      example: 'Quiero aprovechar la mañana para caminar.',
      gloss: 'I want to make the most of the morning by walking.',
    },
    en: {
      term: 'to make the most of',
      phonetic: 'mayk thuh mohst uhv',
      pos: 'phrase',
      example: 'Let’s make the most of the sunshine.',
      gloss: 'Aprovechemos el sol.',
    },
  },
  {
    theme: 'time',
    es: {
      term: 'la madrugada',
      phonetic: 'mah-droo-GAH-dah',
      pos: 'noun · feminine',
      example: 'Volvimos a casa de madrugada.',
      gloss: 'We came home in the small hours.',
    },
    en: {
      term: 'the small hours',
      phonetic: 'smawl OW-erz',
      pos: 'noun',
      example: 'The city is quiet in the small hours.',
      gloss: 'La ciudad está tranquila de madrugada.',
    },
  },
  {
    theme: 'nature',
    es: {
      term: 'el atardecer',
      phonetic: 'el ah-tar-deh-SEHR',
      pos: 'noun · masculine',
      example: 'El atardecer desde la azotea es precioso.',
      gloss: 'The sunset from the rooftop is beautiful.',
    },
    en: {
      term: 'the sunset',
      phonetic: 'SUHN-set',
      pos: 'noun',
      example: 'We watched the sunset from the beach.',
      gloss: 'Vimos el atardecer desde la playa.',
    },
  },
  {
    theme: 'feelings',
    es: {
      term: 'el capricho',
      phonetic: 'el kah-PREE-choh',
      pos: 'noun · masculine',
      example: 'Un café caro es mi pequeño capricho.',
      gloss: 'An expensive coffee is my little indulgence.',
    },
    en: {
      term: 'a little indulgence',
      phonetic: 'in-DUHL-juhns',
      pos: 'noun',
      example: 'A long bath is my little indulgence.',
      gloss: 'Un baño largo es mi pequeño capricho.',
    },
  },
  {
    theme: 'feelings',
    es: {
      term: 'la vergüenza',
      phonetic: 'lah behr-GWEN-sah',
      pos: 'noun · feminine',
      example: 'Me daba vergüenza hablar, pero lo intenté.',
      gloss: 'I felt embarrassed to speak, but I tried.',
    },
    en: {
      term: 'embarrassment',
      phonetic: 'em-BAIR-uhs-muhnt',
      pos: 'noun',
      example: 'There is no embarrassment in making mistakes.',
      gloss: 'No hay vergüenza en equivocarse.',
    },
  },
  {
    theme: 'feelings',
    es: {
      term: 'echar de menos',
      phonetic: 'eh-CHAR deh MEH-nohs',
      pos: 'phrase',
      example: 'Echo de menos a mi hermana.',
      gloss: 'I miss my sister.',
    },
    en: {
      term: 'to miss someone',
      phonetic: 'mis SUHM-wuhn',
      pos: 'verb',
      example: 'I miss the noise of my old neighbourhood.',
      gloss: 'Echo de menos el ruido de mi barrio.',
    },
  },
  {
    theme: 'friendship',
    es: {
      term: 'quedar',
      phonetic: 'keh-DAR',
      pos: 'verb',
      example: '¿Quedamos el jueves para un café?',
      gloss: 'Shall we meet on Thursday for a coffee?',
    },
    en: {
      term: 'to meet up',
      phonetic: 'meet uhp',
      pos: 'phrase',
      example: 'Let’s meet up after work.',
      gloss: 'Quedemos después del trabajo.',
    },
  },
  {
    theme: 'friendship',
    es: {
      term: 'la charla',
      phonetic: 'lah CHAR-lah',
      pos: 'noun · feminine',
      example: 'Tuvimos una charla muy larga en la cocina.',
      gloss: 'We had a very long chat in the kitchen.',
    },
    en: {
      term: 'the chat',
      phonetic: 'chat',
      pos: 'noun',
      example: 'A short chat turned into an hour.',
      gloss: 'Una charla corta se convirtió en una hora.',
    },
  },
  {
    theme: 'food',
    es: {
      term: 'el antojo',
      phonetic: 'el ahn-TOH-hoh',
      pos: 'noun · masculine',
      example: 'Tengo antojo de chocolate.',
      gloss: 'I have a craving for chocolate.',
    },
    en: {
      term: 'the craving',
      phonetic: 'KRAY-ving',
      pos: 'noun',
      example: 'I have a craving for something salty.',
      gloss: 'Tengo antojo de algo salado.',
    },
  },
  {
    theme: 'food',
    es: {
      term: 'la cuenta',
      phonetic: 'lah KWEN-tah',
      pos: 'noun · feminine',
      example: 'La cuenta, por favor.',
      gloss: 'The bill, please.',
    },
    en: {
      term: 'the bill',
      phonetic: 'bil',
      pos: 'noun',
      example: 'Could we have the bill, please?',
      gloss: '¿Nos trae la cuenta, por favor?',
    },
  },
  {
    theme: 'food',
    es: {
      term: 'la propina',
      phonetic: 'lah proh-PEE-nah',
      pos: 'noun · feminine',
      example: 'Dejamos una propina pequeña.',
      gloss: 'We left a small tip.',
    },
    en: {
      term: 'the tip',
      phonetic: 'tip',
      pos: 'noun',
      example: 'The tip is included here.',
      gloss: 'La propina está incluida aquí.',
    },
  },
  {
    theme: 'travel',
    es: {
      term: 'el barrio',
      phonetic: 'el BAH-rryoh',
      pos: 'noun · masculine',
      example: 'Mi barrio tiene un mercado los sábados.',
      gloss: 'My neighbourhood has a market on Saturdays.',
    },
    en: {
      term: 'the neighbourhood',
      phonetic: 'NAY-bur-hood',
      pos: 'noun',
      example: 'This neighbourhood feels like a village.',
      gloss: 'Este barrio parece un pueblo.',
    },
  },
  {
    theme: 'travel',
    es: {
      term: 'la acera',
      phonetic: 'lah ah-SEH-rah',
      pos: 'noun · feminine',
      example: 'Espera en la acera, que voy ahora.',
      gloss: 'Wait on the pavement, I’m coming now.',
    },
    en: {
      term: 'the pavement',
      phonetic: 'PAYV-muhnt',
      pos: 'noun',
      example: 'The pavement is slippery after the rain.',
      gloss: 'La acera está resbaladiza después de la lluvia.',
    },
  },
  {
    theme: 'travel',
    es: {
      term: 'el billete',
      phonetic: 'el bee-YEH-teh',
      pos: 'noun · masculine',
      example: 'Compré el billete de tren por internet.',
      gloss: 'I bought the train ticket online.',
    },
    en: {
      term: 'the ticket',
      phonetic: 'TIK-it',
      pos: 'noun',
      example: 'I lost my ticket somewhere.',
      gloss: 'Perdí mi billete en algún lugar.',
    },
  },
  {
    theme: 'travel',
    es: {
      term: 'la estación',
      phonetic: 'lah es-tah-SYOHN',
      pos: 'noun · feminine',
      example: 'La estación está a diez minutos andando.',
      gloss: 'The station is ten minutes away on foot.',
    },
    en: {
      term: 'the station',
      phonetic: 'STAY-shuhn',
      pos: 'noun',
      example: 'Which station do you need?',
      gloss: '¿Qué estación necesitas?',
    },
  },
  {
    theme: 'work',
    es: {
      term: 'la entrevista',
      phonetic: 'lah en-treh-VEES-tah',
      pos: 'noun · feminine',
      example: 'Tengo una entrevista el lunes por la mañana.',
      gloss: 'I have an interview on Monday morning.',
    },
    en: {
      term: 'the interview',
      phonetic: 'IN-tur-vyoo',
      pos: 'noun',
      example: 'The interview was easier than I expected.',
      gloss: 'La entrevista fue más fácil de lo que esperaba.',
    },
  },
  {
    theme: 'work',
    es: {
      term: 'la reunión',
      phonetic: 'lah reh-oo-NYOHN',
      pos: 'noun · feminine',
      example: 'La reunión se ha movido a las cuatro.',
      gloss: 'The meeting has moved to four.',
    },
    en: {
      term: 'the meeting',
      phonetic: 'MEE-ting',
      pos: 'noun',
      example: 'Can we move the meeting to Thursday?',
      gloss: '¿Podemos mover la reunión al jueves?',
    },
  },
  {
    theme: 'work',
    es: {
      term: 'el plazo',
      phonetic: 'el PLAH-soh',
      pos: 'noun · masculine',
      example: 'El plazo termina el viernes.',
      gloss: 'The deadline ends on Friday.',
    },
    en: {
      term: 'the deadline',
      phonetic: 'DED-line',
      pos: 'noun',
      example: 'I need a realistic deadline.',
      gloss: 'Necesito un plazo realista.',
    },
  },
  {
    theme: 'work',
    es: {
      term: 'la herramienta',
      phonetic: 'lah eh-rrah-MYEN-tah',
      pos: 'noun · feminine',
      example: 'La paciencia es la mejor herramienta.',
      gloss: 'Patience is the best tool.',
    },
    en: {
      term: 'the tool',
      phonetic: 'tool',
      pos: 'noun',
      example: 'This little tool saves me an hour a day.',
      gloss: 'Esta pequeña herramienta me ahorra una hora al día.',
    },
  },
  {
    theme: 'feelings',
    es: {
      term: 'el abrazo',
      phonetic: 'el ah-BRAH-soh',
      pos: 'noun · masculine',
      example: 'Nos dimos un abrazo largo.',
      gloss: 'We gave each other a long hug.',
    },
    en: {
      term: 'the hug',
      phonetic: 'huhg',
      pos: 'noun',
      example: 'A hug can fix a bad day.',
      gloss: 'Un abrazo puede arreglar un mal día.',
    },
  },
  {
    theme: 'feelings',
    es: {
      term: 'la calma',
      phonetic: 'lah KAHL-mah',
      pos: 'noun · feminine',
      example: 'Necesito un poco de calma.',
      gloss: 'I need a little calm.',
    },
    en: {
      term: 'the calm',
      phonetic: 'kahm',
      pos: 'noun',
      example: 'Take a breath and find your calm.',
      gloss: 'Respira y encuentra tu calma.',
    },
  },
  {
    theme: 'everyday',
    es: {
      term: 'el ruido',
      phonetic: 'el RRWEE-doh',
      pos: 'noun · masculine',
      example: 'El ruido de la calle no me deja dormir.',
      gloss: 'The noise from the street keeps me awake.',
    },
    en: {
      term: 'the noise',
      phonetic: 'noyz',
      pos: 'noun',
      example: 'There was a strange noise upstairs.',
      gloss: 'Había un ruido extraño arriba.',
    },
  },
  {
    theme: 'everyday',
    es: {
      term: 'la costumbre',
      phonetic: 'lah kos-TOOM-breh',
      pos: 'noun · feminine',
      example: 'Es costumbre cenar tarde aquí.',
      gloss: 'It is the custom to have dinner late here.',
    },
    en: {
      term: 'the habit',
      phonetic: 'HAB-it',
      pos: 'noun',
      example: 'Reading before bed is a good habit.',
      gloss: 'Leer antes de dormir es una buena costumbre.',
    },
  },
]

export type Prompt = {
  theme: string
  /** The prompt itself, in the language being learned. */
  es: string
  en: string
  /** A nudge in the learner's other language, keyed by what they're learning. */
  coach: Record<Lang, string>
}

export const PROMPTS: Prompt[] = [
  {
    theme: 'Catching up',
    es: 'Quedáis después del trabajo. Pregunta cómo ha ido el día y cuenta una cosa buena de la tuya.',
    en: 'You meet after work. Ask how their day went and share one good thing from yours.',
    coach: {
      es: 'Start with «¿Qué tal el día?» and answer with «Hoy…».',
      en: 'Empieza con «How was your day?» y responde con «Today…».',
    },
  },
  {
    theme: 'Travel',
    es: 'Habla del último viaje que hiciste. ¿Adónde fuiste y qué cambiarías?',
    en: 'Talk about the last trip you took. Where did you go, and what would you change?',
    coach: {
      es: 'Ask a follow-up: «¿Y qué fue lo mejor?».',
      en: 'Haz otra pregunta: «And what was the best part?».',
    },
  },
  {
    theme: 'Food',
    es: 'Estáis en un mercado. Pregunta qué está fresco y decidid qué cocinar juntos esta noche.',
    en: 'You’re at a market. Ask what’s fresh and decide what to cook together tonight.',
    coach: {
      es: 'Use «¿Qué me recomiendas?» and «Podríamos hacer…».',
      en: 'Usa «What do you recommend?» y «We could make…».',
    },
  },
  {
    theme: 'Plans',
    es: 'Tenéis el sábado libre. Una persona quiere algo tranquilo y la otra quiere una aventura. Llegad a un plan.',
    en: 'You both have Saturday free. One of you wants something quiet, the other wants an adventure. Agree on a plan.',
    coach: {
      es: 'Negotiate: «¿Qué tal si…?», «Me apetece más…».',
      en: 'Negocia: «How about…?», «I’d rather…».',
    },
  },
  {
    theme: 'People',
    es: 'Habla de una persona que te hace reír. ¿Qué hace y cuándo la viste por última vez?',
    en: 'Talk about a person who makes you laugh. What do they do, and when did you last see them?',
    coach: {
      es: 'Describe first, then tell a tiny story: «Siempre…».',
      en: 'Describe first, then tell a tiny story: «They always…».',
    },
  },
  {
    theme: 'Music',
    es: 'Comparte una canción que te cambió el ánimo. Pregunta a la otra persona por la suya.',
    en: 'Share a song that changed your mood. Ask the other person for theirs.',
    coach: {
      es: 'Use «Me hace sentir…» and «¿Cuál es la tuya?».',
      en: 'Usa «It makes me feel…» y «What’s yours?».',
    },
  },
  {
    theme: 'The city',
    es: 'Una amiga se muda a tu ciudad. Cuéntale lo que necesita saber antes de llegar.',
    en: 'A friend is moving to your city. Tell them what they need to know before they arrive.',
    coach: {
      es: 'Give two tips: «Tienes que…» and «No te pierdas…».',
      en: 'Da dos consejos: «You have to…» y «Don’t miss…».',
    },
  },
  {
    theme: 'Small problems',
    es: 'En un café te traen lo que no pediste. Resuélvelo con amabilidad y sigue la conversación.',
    en: 'At a café they bring you the wrong order. Sort it out kindly and keep the conversation going.',
    coach: {
      es: 'Try «Perdona, creo que…» and «¿Me lo cambias?».',
      en: 'Prueba «Sorry, I think…» y «Could you change it?».',
    },
  },
  {
    theme: 'The week',
    es: 'Contad lo mejor y lo peor de vuestra semana. Haced una pregunta de seguimiento cada uno.',
    en: 'Share the best and worst parts of your week. Ask each other one follow-up question.',
    coach: {
      es: 'Use «Lo mejor fue…» and «¿Y tú?».',
      en: 'Usa «The best part was…» y «What about you?».',
    },
  },
  {
    theme: 'Free afternoon',
    es: 'Tenéis una tarde libre y diez euros. Decidid juntos qué hacéis.',
    en: 'You have a free afternoon and ten euros. Decide together what to do.',
    coach: {
      es: 'Suggest and react: «Podemos…», «Prefiero…».',
      en: 'Sugiere y reacciona: «We can…», «I’d prefer…».',
    },
  },
  {
    theme: 'Learning',
    es: 'Una amiga quiere aprender tu idioma. ¿Qué consejo le darías para hablar sin miedo?',
    en: 'A friend wants to learn your language. What advice would you give them for speaking without fear?',
    coach: {
      es: 'Use «Le diría que…» and give one example.',
      en: 'Usa «I’d tell them to…» y da un ejemplo.',
    },
  },
  {
    theme: 'Home',
    es: 'Describe tu casa ideal. Pregunta a la otra persona qué cambiaría de la suya.',
    en: 'Describe your ideal home. Ask the other person what they would change about theirs.',
    coach: {
      es: 'Use «Mi casa ideal tendría…» and «¿Y la tuya?».',
      en: 'Usa «My ideal home would have…» y «What about yours?».',
    },
  },
]

export type Goal = {
  /** Label in the learner's other language. */
  label: string
  /** Lowercase, accent-free keywords in the language being learned. */
  keys: string[]
}

export type ScenarioSide = {
  title: string
  blurb: string
  opener: CoachLine
  starters: string[]
  goals: Goal[]
  coach: CoachLine[]
  ask: CoachLine
}

export type Scenario = {
  id: string
  level: Level
  minutes: number
  persona: string
  /** Side keyed by the language being learned. `blurb` is in the other language. */
  es: ScenarioSide
  en: ScenarioSide
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'cafe',
    level: 'beginner',
    minutes: 3,
    persona:
      'Play the barista of a small, warm corner café in Madrid. You are friendly, brisk, and a little proud of your coffee.',
    es: {
      title: 'La cafetería de la esquina',
      blurb:
        'Order a coffee and ask what it costs. Compliment the barista on the way out.',
      opener: {
        text: '¡Hola! Pasa, pasa. ¿Qué te pongo hoy?',
        gloss: 'Hi! Come in. What can I get you today?',
      },
      starters: [
        'Un café con leche, por favor.',
        '¿Cuánto cuesta?',
        '¿Tienes algo sin azúcar?',
        'Para llevar, por favor.',
      ],
      goals: [
        {
          label: 'Order a drink',
          keys: ['cafe', 'te', 'agua', 'leche', 'zumo', 'quiero', 'ponme', 'llevar'],
        },
        { label: 'Ask the price', keys: ['cuanto', 'cuesta', 'precio'] },
        { label: 'Say thank you', keys: ['gracias'] },
      ],
      coach: [
        {
          text: 'Claro, ahora mismo. ¿Lo quieres con leche de avena?',
          gloss: 'Of course, right away. Do you want it with oat milk?',
        },
        {
          text: 'Perfecto. Tenemos un bizcocho recién hecho, si te apetece.',
          gloss: 'Perfect. We have a freshly made cake, if you fancy it.',
        },
        {
          text: 'Buena elección. ¿Te lo pongo en taza o para llevar?',
          gloss: 'Good choice. Shall I put it in a cup or to take away?',
        },
        {
          text: 'Aquí tienes. Cuidado, que está caliente.',
          gloss: 'Here you go. Careful, it’s hot.',
        },
      ],
      ask: {
        text: 'Son dos euros con cincuenta. ¿Quieres algo más?',
        gloss: 'That’s two fifty. Do you want anything else?',
      },
    },
    en: {
      title: 'The corner café',
      blurb:
        'Pide un café y pregunta cuánto cuesta. Despídete con un cumplido para el barista.',
      opener: {
        text: 'Hi there! Come in. What can I get you today?',
        gloss: '¡Hola! Pasa. ¿Qué te pongo hoy?',
      },
      starters: [
        'A flat white, please.',
        'How much is it?',
        'Do you have anything without sugar?',
        'To take away, please.',
      ],
      goals: [
        {
          label: 'Pide una bebida',
          keys: ['coffee', 'tea', 'water', 'juice', 'latte', 'i would like', 'can i have'],
        },
        { label: 'Pregunta el precio', keys: ['how much', 'price', 'cost'] },
        { label: 'Da las gracias', keys: ['thank'] },
      ],
      coach: [
        {
          text: 'Of course, right away. Would you like oat milk with that?',
          gloss: 'Claro, ahora mismo. ¿Lo quieres con leche de avena?',
        },
        {
          text: 'Perfect. We have a cake fresh out of the oven, if you fancy it.',
          gloss: 'Perfecto. Tenemos un bizcocho recién hecho, si te apetece.',
        },
        {
          text: 'Good choice. Cup, or to take away?',
          gloss: 'Buena elección. ¿En taza o para llevar?',
        },
        {
          text: 'Here you go. Careful, it’s hot.',
          gloss: 'Aquí tienes. Cuidado, que está caliente.',
        },
      ],
      ask: {
        text: 'That’s two fifty. Anything else?',
        gloss: 'Son dos euros con cincuenta. ¿Algo más?',
      },
    },
  },
  {
    id: 'market',
    level: 'beginner',
    minutes: 3,
    persona:
      'Play a cheerful market stall holder in a Spanish town. You sell fruit, vegetables and eggs, and you love telling people what is in season.',
    es: {
      title: 'El mercado del sábado',
      blurb:
        'Ask for a kilo of something and find out what’s fresh. Try to knock a little off the price.',
      opener: {
        text: '¡Buenos días! ¿Qué le pongo? Hoy las fresas están preciosas.',
        gloss: 'Morning! What can I get you? The strawberries are lovely today.',
      },
      starters: [
        'Un kilo de naranjas, por favor.',
        '¿Qué está fresco hoy?',
        '¿Cuánto cuestan las fresas?',
        'Media docena de huevos.',
      ],
      goals: [
        {
          label: 'Buy something by weight',
          keys: ['kilo', 'gramos', 'docena', 'medio'],
        },
        {
          label: 'Ask what is fresh',
          keys: ['fresco', 'fresca', 'recomienda', 'recomiendas'],
        },
        { label: 'Ask the price', keys: ['cuanto', 'cuesta', 'precio'] },
      ],
      coach: [
        {
          text: 'Muy bien, un kilo. ¿Te los pongo en bolsa?',
          gloss: 'Very good, a kilo. Shall I put them in a bag?',
        },
        {
          text: 'Estas son de aquí, de la huerta. Te van a gustar.',
          gloss: 'These are local, from the farm. You’ll like them.',
        },
        {
          text: 'Claro. Tenemos también tomates buenos para ensalada.',
          gloss: 'Of course. We also have tomatoes that are great for salad.',
        },
        {
          text: 'Vale, ¿algo más? Tengo perejil fresco.',
          gloss: 'All right, anything else? I have fresh parsley.',
        },
      ],
      ask: {
        text: 'Las fresas están a cuatro euros el kilo. ¿Le pongo uno?',
        gloss: 'The strawberries are four euros a kilo. Shall I put some aside?',
      },
    },
    en: {
      title: 'The Saturday market',
      blurb:
        'Pide un kilo de algo y pregunta qué está fresco. Intenta regatear un poco.',
      opener: {
        text: 'Morning! What can I get you? The strawberries are lovely today.',
        gloss: '¡Buenos días! ¿Qué le pongo? Hoy las fresas están preciosas.',
      },
      starters: [
        'A kilo of oranges, please.',
        'What’s fresh today?',
        'How much are the strawberries?',
        'Half a dozen eggs.',
      ],
      goals: [
        {
          label: 'Compra algo al peso',
          keys: ['kilo', 'grams', 'dozen', 'half'],
        },
        {
          label: 'Pregunta qué está fresco',
          keys: ['fresh', 'recommend'],
        },
        { label: 'Pregunta el precio', keys: ['how much', 'price', 'cost'] },
      ],
      coach: [
        {
          text: 'Very good, a kilo. Shall I put them in a bag?',
          gloss: 'Muy bien, un kilo. ¿Te los pongo en bolsa?',
        },
        {
          text: 'These are local, from the farm. You’ll like them.',
          gloss: 'Estas son de aquí, de la huerta. Te van a gustar.',
        },
        {
          text: 'Of course. We also have tomatoes that are great for salad.',
          gloss: 'Claro. Tenemos también tomates buenos para ensalada.',
        },
        {
          text: 'All right, anything else? I have fresh parsley.',
          gloss: 'Vale, ¿algo más? Tengo perejil fresco.',
        },
      ],
      ask: {
        text: 'The strawberries are four euros a kilo. Shall I weigh some out?',
        gloss: 'Las fresas están a cuatro euros el kilo. ¿Le pongo uno?',
      },
    },
  },
  {
    id: 'directions',
    level: 'beginner',
    minutes: 4,
    persona:
      'Play a helpful local in the centre of a Spanish city. You know every street, and you give directions in short, clear steps.',
    es: {
      title: 'Perdido en el centro',
      blurb:
        'You’re looking for a pharmacy. Ask a local for directions, and where to get coffee nearby.',
      opener: {
        text: '¿Todo bien? Tienes cara de estar buscando algo.',
        gloss: 'All good? You look like you are looking for something.',
      },
      starters: [
        'Perdona, ¿dónde está la farmacia?',
        '¿Está lejos de aquí?',
        '¿Cómo llego al metro?',
        'Muchas gracias.',
      ],
      goals: [
        {
          label: 'Ask where something is',
          keys: ['donde', 'como llego', 'como se va'],
        },
        { label: 'Ask how far it is', keys: ['lejos', 'minutos', 'cerca'] },
        { label: 'Say goodbye', keys: ['gracias', 'adios', 'hasta luego'] },
      ],
      coach: [
        {
          text: 'Claro. Sigue todo recto y la farmacia está a la derecha, al lado del banco.',
          gloss:
            'Of course. Go straight on and the pharmacy is on your right, next to the bank.',
        },
        {
          text: 'No, está muy cerca. Cinco minutos andando.',
          gloss: 'No, it’s very close. Five minutes on foot.',
        },
        {
          text: 'El metro está en la plaza. Gira a la izquierda en la esquina.',
          gloss: 'The metro is in the square. Turn left at the corner.',
        },
        {
          text: 'De nada. Y si quieres un café, hay uno muy bueno justo ahí.',
          gloss:
            'You’re welcome. And if you want a coffee, there’s a very good one right there.',
        },
      ],
      ask: {
        text: 'No, no está lejos: cinco minutos andando, no más.',
        gloss: 'No, it isn’t far: five minutes on foot, no more.',
      },
    },
    en: {
      title: 'Lost in the centre',
      blurb:
        'Estás buscando una farmacia. Pregunta a alguien cómo llegar y dónde tomar un café cerca.',
      opener: {
        text: 'All good? You look like you are looking for something.',
        gloss: '¿Todo bien? Tienes cara de estar buscando algo.',
      },
      starters: [
        'Excuse me, where is the pharmacy?',
        'Is it far from here?',
        'How do I get to the metro?',
        'Thank you so much.',
      ],
      goals: [
        {
          label: 'Pregunta dónde está algo',
          keys: ['where is', 'where can i'],
        },
        { label: 'Pregunta si está lejos', keys: ['far', 'minutes', 'near'] },
        { label: 'Despídete', keys: ['thank', 'goodbye', 'bye'] },
      ],
      coach: [
        {
          text: 'Of course. Go straight on and the pharmacy is on your right, next to the bank.',
          gloss:
            'Claro. Sigue todo recto y la farmacia está a la derecha, al lado del banco.',
        },
        {
          text: 'No, it’s very close. Five minutes on foot.',
          gloss: 'No, está muy cerca. Cinco minutos andando.',
        },
        {
          text: 'The metro is in the square. Turn left at the corner.',
          gloss: 'El metro está en la plaza. Gira a la izquierda en la esquina.',
        },
        {
          text: 'You’re welcome. And if you want a coffee, there’s a very good one right there.',
          gloss:
            'De nada. Y si quieres un café, hay uno muy bueno justo ahí.',
        },
      ],
      ask: {
        text: 'No, it isn’t far: five minutes on foot, no more.',
        gloss: 'No, no está lejos: cinco minutos andando, no más.',
      },
    },
  },
  {
    id: 'plans',
    level: 'curious',
    minutes: 4,
    persona:
      'Play a friendly local you have just met at a language exchange. You are relaxed, curious, and you like making simple plans.',
    es: {
      title: 'Planes de fin de semana',
      blurb:
        'You’ve just met someone you get on with. Make a plan to meet again.',
      opener: {
        text: '¡Qué bien que hayas venido! ¿Qué haces este fin de semana?',
        gloss: 'So glad you came! What are you up to this weekend?',
      },
      starters: [
        '¿Qué tal si tomamos algo el sábado?',
        'Me apetece mucho.',
        'El domingo por la tarde me viene bien.',
        'No puedo ese día, ¿otro?',
      ],
      goals: [
        {
          label: 'Suggest a plan',
          keys: ['podemos', 'que tal si', 'podriamos', 'vamos a'],
        },
        {
          label: 'Offer a day or time',
          keys: ['sabado', 'domingo', 'viernes', 'tarde', 'manana'],
        },
        {
          label: 'Accept or decline kindly',
          keys: ['me apetece', 'me encantaria', 'no puedo', 'otro dia', 'otro'],
        },
      ],
      coach: [
        {
          text: 'Yo el sábado por la tarde estoy libre. ¿Te va bien?',
          gloss: 'I’m free on Saturday afternoon. Does that work for you?',
        },
        {
          text: '¡Genial! Conozco un sitio tranquilo cerca del río.',
          gloss: 'Great! I know a quiet place near the river.',
        },
        {
          text: 'Perfecto. ¿Quedamos a las seis en la plaza?',
          gloss: 'Perfect. Shall we meet at six in the square?',
        },
        {
          text: 'Vale, te escribo el viernes para confirmar.',
          gloss: 'All right, I’ll message you on Friday to confirm.',
        },
      ],
      ask: {
        text: 'El sábado por la tarde me va bien. ¿A las seis te viene bien?',
        gloss: 'Saturday afternoon works for me. Does six suit you?',
      },
    },
    en: {
      title: 'Weekend plans',
      blurb:
        'Acabas de conocer a alguien con quien te llevas bien. Haz un plan para verse otra vez.',
      opener: {
        text: 'So glad you came! What are you up to this weekend?',
        gloss: '¡Qué bien que hayas venido! ¿Qué haces este fin de semana?',
      },
      starters: [
        'How about a drink on Saturday?',
        'I’d love that.',
        'Sunday afternoon works for me.',
        'I can’t that day — another time?',
      ],
      goals: [
        {
          label: 'Sugiere un plan',
          keys: ['we could', 'how about', 'shall we', 'lets', 'let us'],
        },
        {
          label: 'Ofrece un día u hora',
          keys: ['saturday', 'sunday', 'friday', 'afternoon', 'morning'],
        },
        {
          label: 'Acepta o rechaza con cariño',
          keys: ['i would love', 'i can not', 'another day', 'maybe next'],
        },
      ],
      coach: [
        {
          text: 'I’m free on Saturday afternoon. Does that work for you?',
          gloss: 'Yo el sábado por la tarde estoy libre. ¿Te va bien?',
        },
        {
          text: 'Great! I know a quiet place near the river.',
          gloss: '¡Genial! Conozco un sitio tranquilo cerca del río.',
        },
        {
          text: 'Perfect. Shall we meet at six in the square?',
          gloss: 'Perfecto. ¿Quedamos a las seis en la plaza?',
        },
        {
          text: 'All right, I’ll message you on Friday to confirm.',
          gloss: 'Vale, te escribo el viernes para confirmar.',
        },
      ],
      ask: {
        text: 'Saturday afternoon works for me. Does six suit you?',
        gloss: 'El sábado por la tarde me va bien. ¿A las seis te viene bien?',
      },
    },
  },
  {
    id: 'flat',
    level: 'curious',
    minutes: 5,
    persona:
      'Play a relaxed flatmate showing a room in a shared flat. You are honest and practical, and kind about the awkward questions.',
    es: {
      title: 'Ver un piso compartido',
      blurb:
        'Ask about rent and bills, and find out what the house rules are.',
      opener: {
        text: '¡Hola! Pasa. Te enseño la habitación y luego te cuento cómo vivimos aquí.',
        gloss:
          'Hi! Come in. I’ll show you the room and then tell you how we live here.',
      },
      starters: [
        '¿Cuánto es el alquiler?',
        '¿Las facturas están incluidas?',
        '¿Quiénes son los compañeros?',
        '¿Se puede cocinar por la noche?',
      ],
      goals: [
        {
          label: 'Ask about the rent',
          keys: ['alquiler', 'renta', 'cuanto', 'pagar'],
        },
        {
          label: 'Ask about bills or rules',
          keys: ['facturas', 'luz', 'agua', 'normas', 'visitas'],
        },
        {
          label: 'Ask about the people',
          keys: ['quienes', 'companeros', 'companeras', 'gente'],
        },
      ],
      coach: [
        {
          text: 'Mira, la habitación es esta. Tiene mucha luz por la mañana.',
          gloss: 'Here, this is the room. It gets a lot of light in the morning.',
        },
        {
          text: 'El alquiler son cuatrocientos, facturas aparte. No suele ser mucho.',
          gloss: 'The rent is four hundred, bills separate. It’s usually not much.',
        },
        {
          text: 'Vivimos tres personas. Dos trabajamos y una estudia.',
          gloss: 'Three of us live here. Two work and one studies.',
        },
        {
          text: 'Hay dos normas: limpieza los domingos y avisar si vienes con gente.',
          gloss:
            'Two rules: cleaning on Sundays, and let us know if you bring people over.',
        },
      ],
      ask: {
        text: 'Son cuatrocientos al mes, y las facturas suelen ser unos cuarenta más.',
        gloss: 'It’s four hundred a month, and bills are usually about forty more.',
      },
    },
    en: {
      title: 'Viewing a shared flat',
      blurb:
        'Pregunta por el alquiler y las facturas, y entérate de las normas de la casa.',
      opener: {
        text: 'Hi! Come in. I’ll show you the room and then tell you how we live here.',
        gloss:
          '¡Hola! Pasa. Te enseño la habitación y luego te cuento cómo vivimos aquí.',
      },
      starters: [
        'How much is the rent?',
        'Are the bills included?',
        'Who else lives here?',
        'Can I cook late at night?',
      ],
      goals: [
        {
          label: 'Pregunta por el alquiler',
          keys: ['rent', 'how much', 'pay'],
        },
        {
          label: 'Pregunta por facturas o normas',
          keys: ['bills', 'electricity', 'water', 'rules', 'guests'],
        },
        {
          label: 'Pregunta por la gente',
          keys: ['who', 'flatmates', 'housemates', 'people'],
        },
      ],
      coach: [
        {
          text: 'Here, this is the room. It gets a lot of light in the morning.',
          gloss: 'Mira, la habitación es esta. Tiene mucha luz por la mañana.',
        },
        {
          text: 'The rent is four hundred, bills separate. It’s usually not much.',
          gloss: 'El alquiler son cuatrocientos, facturas aparte. No suele ser mucho.',
        },
        {
          text: 'Three of us live here. Two work and one studies.',
          gloss: 'Vivimos tres personas. Dos trabajamos y una estudia.',
        },
        {
          text: 'Two rules: cleaning on Sundays, and let us know if you bring people over.',
          gloss:
            'Hay dos normas: limpieza los domingos y avisar si vienes con gente.',
        },
      ],
      ask: {
        text: 'It’s four hundred a month, and bills are usually about forty more.',
        gloss:
          'Son cuatrocientos al mes, y las facturas suelen ser unos cuarenta más.',
      },
    },
  },
  {
    id: 'interview',
    level: 'confident',
    minutes: 6,
    persona:
      'Play a warm but focused hiring manager. Ask one clear question at a time and react like a real person, not a form.',
    es: {
      title: 'La entrevista de trabajo',
      blurb:
        'Talk about what you’re good at, with an example.',
      opener: {
        text: 'Gracias por venir. Cuéntame un poco sobre ti.',
        gloss: 'Thanks for coming. Tell me a little about yourself.',
      },
      starters: [
        'Trabajo en diseño y me encanta el trabajo en equipo.',
        'Se me da bien escuchar y ordenar ideas.',
        '¿Cómo es un día normal en el equipo?',
        'Me gustaría aprender más sobre el proyecto.',
      ],
      goals: [
        {
          label: 'Talk about your work',
          keys: ['trabajo', 'experiencia', 'proyecto', 'equipo'],
        },
        {
          label: 'Say what you are good at',
          keys: ['se me da', 'bueno en', 'buena en', 'destaco'],
        },
        {
          label: 'Ask a question back',
          keys: ['como es', 'cual es', 'que tal', 'pregunta'],
        },
      ],
      coach: [
        {
          text: 'Gracias. ¿Y qué te gustaría hacer en este puesto?',
          gloss: 'Thank you. And what would you like to do in this role?',
        },
        {
          text: 'Interesante. Dame un ejemplo concreto de eso.',
          gloss: 'Interesting. Give me one concrete example of that.',
        },
        {
          text: 'Me gusta. ¿Cómo trabajas cuando hay prisa?',
          gloss: 'I like that. How do you work when things are urgent?',
        },
        {
          text: 'Bien. ¿Tienes alguna pregunta para mí?',
          gloss: 'Good. Do you have any questions for me?',
        },
      ],
      ask: {
        text: 'Buena pregunta. El equipo es pequeño, cinco personas, y trabajamos muy cerca.',
        gloss:
          'Good question. The team is small, five people, and we work closely together.',
      },
    },
    en: {
      title: 'The job interview',
      blurb:
        'Habla de lo que se te da bien y da un ejemplo.',
      opener: {
        text: 'Thanks for coming. Tell me a little about yourself.',
        gloss: 'Gracias por venir. Cuéntame un poco sobre ti.',
      },
      starters: [
        'I work in design and I love working in a team.',
        'I’m good at listening and organising ideas.',
        'What is a normal day like on the team?',
        'I would like to learn more about the project.',
      ],
      goals: [
        {
          label: 'Habla de tu trabajo',
          keys: ['work', 'experience', 'project', 'team'],
        },
        {
          label: 'Di en qué eres bueno',
          keys: ['good at', 'strength', 'i am good', 'i excel'],
        },
        {
          label: 'Haz una pregunta',
          keys: ['how is', 'what is', 'which', 'could you tell me'],
        },
      ],
      coach: [
        {
          text: 'Thank you. And what would you like to do in this role?',
          gloss: 'Gracias. ¿Y qué te gustaría hacer en este puesto?',
        },
        {
          text: 'Interesting. Give me one concrete example of that.',
          gloss: 'Interesante. Dame un ejemplo concreto de eso.',
        },
        {
          text: 'I like that. How do you work when things are urgent?',
          gloss: 'Me gusta. ¿Cómo trabajas cuando hay prisa?',
        },
        {
          text: 'Good. Do you have any questions for me?',
          gloss: 'Bien. ¿Tienes alguna pregunta para mí?',
        },
      ],
      ask: {
        text: 'Good question. The team is small, five people, and we work closely together.',
        gloss:
          'Buena pregunta. El equipo es pequeño, cinco personas, y trabajamos muy cerca.',
      },
    },
  },
]

export type PocketNote = { title: string; body: string; example: string }

export const POCKET_NOTES: Record<Lang, PocketNote[]> = {
  es: [
    {
      title: 'Ser or estar?',
      body: 'Ser is for what something is. Estar is for where it is and how it feels right now.',
      example: 'Soy profesora · Estoy cansada · Está en casa',
    },
    {
      title: 'Por or para?',
      body: 'Por looks back: cause, exchange, a route through. Para looks forward: purpose, destination, a deadline.',
      example: 'Gracias por todo · Este café es para ti',
    },
    {
      title: 'Learn the article with the noun',
      body: 'Gender is easier to remember when you learn «la mesa» rather than «mesa».',
      example: 'el problema · la mano · el agua (but el agua fría)',
    },
    {
      title: 'Accents change the word',
      body: 'A little mark can turn a statement into a question or a different word entirely.',
      example: 'si / sí · el / él · esta / está',
    },
    {
      title: 'Questions open early',
      body: 'Written Spanish puts ¿ at the start, so the reader knows the shape of the sentence before the end.',
      example: '¿Dónde está el baño? · ¡Qué bien!',
    },
    {
      title: '“Hace” holds the past',
      body: 'Use hace + time for “ago”, and desde hace for “for the last…”',
      example: 'Hace dos años · Vivo aquí desde hace un año',
    },
  ],
  en: [
    {
      title: 'Do and does carry the question',
      body: 'English questions and negatives borrow do or does, then the main verb stays in its base form.',
      example: 'Do you work here? · She doesn’t work here.',
    },
    {
      title: 'For a length, since a point',
      body: 'Use “for three years” and “since 2021”. Both go with the present perfect.',
      example: 'I have lived here for three years.',
    },
    {
      title: 'Adjectives line up',
      body: 'The usual order is opinion, size, age, shape, colour, origin, material. It becomes automatic with practice.',
      example: 'a lovely small old wooden chair',
    },
    {
      title: 'A or an follows the sound',
      body: 'It is the sound that decides, not the letter.',
      example: 'an hour · a university',
    },
    {
      title: 'Phrasal verbs',
      body: 'Phrasal verbs change meaning with one little word. Learn each one inside a sentence.',
      example: 'pick up · pick out · pick on',
    },
    {
      title: 'There is, there are',
      body: 'English introduces things with there, then agrees with the noun that follows.',
      example: 'There is a café · There are two cafés',
    },
  ],
}

export const LEVELS: { id: Level; label: string; note: string }[] = [
  {
    id: 'beginner',
    label: 'Just starting',
    note: 'Short sentences and the present tense.',
  },
  {
    id: 'curious',
    label: 'Getting by',
    note: 'Everyday conversation, with room to improvise.',
  },
  {
    id: 'confident',
    label: 'Comfortable',
    note: 'Longer turns, opinions and a wider vocabulary.',
  },
]

export const LANGS: Record<Lang, { name: string; native: string }> = {
  en: { name: 'English', native: 'English' },
  es: { name: 'Spanish', native: 'Español' },
}

export function otherLang(lang: Lang): Lang {
  return lang === 'en' ? 'es' : 'en'
}

/** Same index on every device and every render, based on the UTC day. */
export function dailyIndex(day: string, length: number, salt = 0): number {
  let hash = 2166136261 ^ (salt + 1)
  for (let i = 0; i < day.length; i += 1) {
    hash = Math.imul(hash ^ day.charCodeAt(i), 16777619)
  }
  return Math.abs(hash) % length
}

export function greeting(lang: Lang, hour: number): string {
  if (lang === 'es') {
    if (hour < 12) return 'Buenos días'
    if (hour < 20) return 'Buenas tardes'
    return 'Buenas noches'
  }
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function languageName(lang: Lang): string {
  return LANGS[lang].name
}
