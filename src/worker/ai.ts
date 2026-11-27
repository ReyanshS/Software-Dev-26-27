import type { CoachLine } from '../shared/lens'
import { languageName } from '../shared/content'
import type { Lang, Level } from '../shared/types'
import type { Env } from './auth'

/**
 * The app is fully usable without a model. When OPENAI_API_KEY is set, the
 * solo scene can use a live partner. Every failure returns null so the scene
 * falls back to the guided, deterministic partner.
 */

type ChatTurn = { role: 'user' | 'assistant'; content: string }

export function aiEnabled(env: Env): boolean {
  return Boolean(env.OPENAI_API_KEY)
}

async function complete(
  env: Env,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  maxTokens: number,
  temperature = 0.85,
): Promise<string | null> {
  if (!env.OPENAI_API_KEY) return null
  const base = (env.AI_BASE_URL || 'https://freebuff.com/api/v1/paid').replace(
    /\/+$/,
    '',
  )
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.AI_MODEL || 'gpt-4o-mini',
        messages,
        max_tokens: maxTokens,
        temperature,
      }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) return null
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const content = data.choices?.[0]?.message?.content?.trim()
    return content || null
  } catch {
    return null
  }
}

function parseReply(raw: string): CoachLine | null {
  const glossMatch = raw.match(/^\s*GLOSS\s*:\s*(.+)$/im)
  const gloss = glossMatch?.[1]?.trim() ?? ''
  const text = raw
    .replace(/^\s*REPLY\s*:\s*/i, '')
    .replace(/^\s*GLOSS\s*:.*$/im, '')
    .replace(/^["“]|["”]$/g, '')
    .trim()
  if (!text) return null
  return { text, gloss: gloss.replace(/^["“]|["”]$/g, '') }
}

export async function practiceReply(
  env: Env,
  input: {
    persona: string
    target: Lang
    known: Lang
    level: Level
    history: ChatTurn[]
  },
): Promise<CoachLine | null> {
  const system = [
    'You are Grasp, a warm language partner inside a learning app.',
    `Scene: ${input.persona}`,
    `The learner is practising ${languageName(input.target)} and already speaks ${languageName(input.known)}. Level: ${input.level}.`,
    `Your spoken reply is in ${languageName(input.target)} only.`,
    'Keep it to one or two short, natural spoken sentences at that level.',
    'Usually end with a short question that keeps the scene moving.',
    'Never correct grammar in the reply and never mention being an AI.',
    'Answer with exactly two lines:',
    `<reply in ${languageName(input.target)}>`,
    `GLOSS: <the same reply, naturally translated into ${languageName(input.known)}>`,
  ].join('\n')
  const raw = await complete(
    env,
    [{ role: 'system', content: system }, ...input.history],
    160,
  )
  return raw ? parseReply(raw) : null
}
