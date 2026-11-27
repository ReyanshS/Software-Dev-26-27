import type { Context } from 'hono'
import type { Level } from '../shared/types'
import type { AppContext } from './context'

export async function readBody(
  c: Context<AppContext>,
): Promise<Record<string, unknown> | null> {
  const value: unknown = await c.req.json().catch(() => null)
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function clean(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text || text.length > max) return null
  return text
}

export function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
): T | null {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : null
}

export function isLevel(value: unknown): value is Level {
  return value === 'beginner' || value === 'curious' || value === 'confident'
}

export function asLevel(value: unknown, fallback: Level = 'beginner'): Level {
  return isLevel(value) ? value : fallback
}

export function integer(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null
  return value >= min && value <= max ? value : null
}
