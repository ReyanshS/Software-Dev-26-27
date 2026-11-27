import type { Lang } from './types'

/**
 * The grammar lens is deliberately local: a small set of high-confidence,
 * deterministic checks. It keeps AI calls for conversation instead of
 * correcting every sentence. Advice is framed as an option, never a scold.
 */

export type LensNote = {
  id: string
  title: string
  body: string
  example: string
}

type Rule = LensNote & { lang: Lang; test: RegExp }

const RULES: Rule[] = [
  {
    id: 'es-yo',
    lang: 'es',
    test: /\byo\s+(quiero|puedo|tengo|voy|creo|pienso|prefiero)\b/i,
    title: 'You can let “yo” go',
    body: 'Spanish usually drops the subject pronoun. Leaving it out sounds a little more natural, though both work.',
    example: 'Yo quiero → quiero',
  },
  {
    id: 'es-muy-mucho',
    lang: 'es',
    test: /\bmuy\s+mucho\b/i,
    title: '“Muy” and “mucho” split the work',
    body: '“Muy” goes with adjectives, “mucho” with nouns and verbs. Pick one here.',
    example: 'muy mucho → muy bueno / mucho tiempo',
  },
  {
    id: 'es-gustan',
    lang: 'es',
    test: /\bme\s+gusta\s+(los|las|mis|tus|estos|estas)\b/i,
    title: 'Plural things need “gustan”',
    body: 'When you like several things, the verb agrees with them.',
    example: 'Me gusta los libros → me gustan los libros',
  },
  {
    id: 'es-soy-anos',
    lang: 'es',
    test: /\bsoy\s+\d+\s+años\b/i,
    title: 'Age uses “tener”',
    body: 'In Spanish, age uses “tener”: tienes veinte años.',
    example: 'Soy veinte años → tengo veinte años',
  },
  {
    id: 'es-soy-de-acuerdo',
    lang: 'es',
    test: /\bsoy\s+de\s+acuerdo\b/i,
    title: 'It’s “estar” here',
    body: 'Being in agreement is a state, so the phrase uses “estar”.',
    example: 'Soy de acuerdo → estoy de acuerdo',
  },
  {
    id: 'es-mas-mejor',
    lang: 'es',
    test: /\bmás\s+mejor\b/i,
    title: '“Mejor” already means better',
    body: 'Adding “más” doubles the comparison. “Mejor” stands on its own.',
    example: 'más mejor → mejor',
  },
  {
    id: 'es-un-otro',
    lang: 'es',
    test: /\bun\s+otro\b|\buna\s+otra\b/i,
    title: '“Otro” takes no article',
    body: '“Otro” already contains “un”. It goes straight in front of the noun.',
    example: 'un otro café → otro café',
  },
  {
    id: 'es-porque-question',
    lang: 'es',
    test: /\bporque\s*\?/i,
    title: '“Por qué” asks, “porque” answers',
    body: 'A question needs the two-word, accented form.',
    example: 'porque → por qué',
  },
  {
    id: 'en-am-agree',
    lang: 'en',
    test: /\bi\s+am\s+agree\b/i,
    title: 'One verb is enough',
    body: '“Agree” is already the verb. You don’t need “am” with it.',
    example: 'I am agree → I agree',
  },
  {
    id: 'en-have-years',
    lang: 'en',
    test: /\bi\s+have\s+\d+\s+years\b/i,
    title: 'Use “be” for age',
    body: 'In English you are 20 years old. You don’t have 20 years.',
    example: 'I have 20 years → I’m 20 years old',
  },
  {
    id: 'en-dont',
    lang: 'en',
    test: /\b(he|she|it)\s+don['’]?t\b/i,
    title: '“Doesn’t” for he, she, it',
    body: 'Third person singular takes “doesn’t” in the negative.',
    example: 'she don’t know → she doesn’t know',
  },
  {
    id: 'en-informations',
    lang: 'en',
    test: /\b(informations|advices|furnitures|equipments)\b/i,
    title: 'These words have no plural',
    body: 'They are uncountable in English: “information”, “advice”, “furniture”, “equipment”.',
    example: 'two informations → two pieces of information',
  },
  {
    id: 'en-since-years',
    lang: 'en',
    test: /\bsince\s+\d+\s+(years|months|weeks|days)\b/i,
    title: '“For” a length, “since” a point',
    body: 'Use “for” with a duration and “since” with a starting moment.',
    example: 'since three years → for three years',
  },
  {
    id: 'en-explain-me',
    lang: 'en',
    test: /\bexplain\s+me\b/i,
    title: 'Explain to me',
    body: '“Explain” wants “to” before the person. Same for “say to me”.',
    example: 'explain me → explain to me',
  },
  {
    id: 'en-discuss-about',
    lang: 'en',
    test: /\bdiscuss\s+about\b/i,
    title: 'Discuss takes no “about”',
    body: 'You discuss something directly; “talk about” needs the “about”.',
    example: 'discuss about it → discuss it',
  },
]

export function reviewText(
  text: string,
  learning: Lang,
): { notes: LensNote[]; wins: string[] } {
  const value = text.trim()
  if (!value) return { notes: [], wins: [] }
  const notes: LensNote[] = []
  for (const rule of RULES) {
    if (rule.lang !== learning) continue
    if (!rule.test.test(value)) continue
    if (notes.some((note) => note.id === rule.id)) continue
    notes.push({
      id: rule.id,
      title: rule.title,
      body: rule.body,
      example: rule.example,
    })
  }
  const wins: string[] = []
  if (/[?¿]/.test(value)) wins.push('You asked a question.')
  if (/\b(por favor|gracias|please|thank)\b/i.test(value))
    wins.push('You used a polite phrase.')
  if (value.split(/\s+/).length > 12)
    wins.push('You said a full sentence.')
  if (!wins.length) wins.push('You said something in the language.')
  return {
    notes: notes.slice(0, 1),
    wins: wins.slice(0, 2),
  }
}

export function inlineNote(text: string, learning: Lang): LensNote | null {
  return reviewText(text, learning).notes[0] ?? null
}

/** Accent- and case-insensitive form used for mission keyword matching. */
export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9¿?¡! ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export type Intent = 'greet' | 'thanks' | 'bye' | 'price' | 'question' | 'plain'

export function detectIntent(text: string): Intent {
  const value = normalize(text)
  if (!value) return 'plain'
  if (/\b(hola|buenas|buenos dias|hello|hi|hey|good morning|good evening)\b/.test(value))
    return 'greet'
  if (/\b(gracias|thanks|thank you|cheers)\b/.test(value)) return 'thanks'
  if (/\b(adios|hasta luego|chao|bye|goodbye|see you)\b/.test(value)) return 'bye'
  if (/\b(cuanto|cuanta|cuesta|precio|how much|price|cost)\b/.test(value))
    return 'price'
  if (/\?|¿/.test(value)) return 'question'
  return 'plain'
}

export type CoachLine = { text: string; gloss: string }

/** Scene-neutral replies used by the guided partner when no model is set. */
export const COACH_ASIDES: Record<
  Lang,
  Record<'greet' | 'thanks' | 'bye' | 'question', CoachLine>
> = {
  es: {
    greet: {
      text: '¡Hola! Qué alegría verte. ¿Cómo va todo?',
      gloss: 'Hi! Lovely to see you. How’s everything going?',
    },
    thanks: {
      text: 'De nada, con mucho gusto.',
      gloss: 'You’re welcome, with pleasure.',
    },
    bye: {
      text: '¡Hasta luego! Cuídate.',
      gloss: 'See you later! Take care.',
    },
    question: {
      text: 'Buena pregunta. Yo diría que sí, pero depende. ¿Tú qué crees?',
      gloss: 'Good question. I’d say yes, but it depends. What do you think?',
    },
  },
  en: {
    greet: {
      text: 'Hi! Lovely to see you. How’s everything going?',
      gloss: '¡Hola! Qué alegría verte. ¿Cómo va todo?',
    },
    thanks: {
      text: 'You’re welcome, with pleasure.',
      gloss: 'De nada, con mucho gusto.',
    },
    bye: {
      text: 'See you later! Take care.',
      gloss: '¡Hasta luego! Cuídate.',
    },
    question: {
      text: 'Good question. I’d say yes, but it depends. What do you think?',
      gloss: 'Buena pregunta. Yo diría que sí, pero depende. ¿Tú qué crees?',
    },
  },
}
