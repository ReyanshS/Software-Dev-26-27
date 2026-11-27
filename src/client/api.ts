import { demoApi } from './demo'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type Options = Omit<RequestInit, 'body'> & { json?: unknown }

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  if (import.meta.env.VITE_DEMO === 'true') {
    return demoApi<T>(path, { method: options.method, json: options.json })
  }
  const { json, headers, ...rest } = options
  const response = await fetch(path, {
    ...rest,
    credentials: 'same-origin',
    headers:
      json === undefined
        ? headers
        : { 'Content-Type': 'application/json', ...(headers as Record<string, string>) },
    body: json === undefined ? undefined : JSON.stringify(json),
  })
  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null
  if (!response.ok)
    throw new ApiError(
      payload?.error ?? 'Something went wrong. Try again.',
      response.status,
    )
  return payload as T
}
