import type { FreebuffUser } from '@freebuff/auth'
import type { Env } from './auth'

export type AppContext = {
  Bindings: Env
  Variables: { user: FreebuffUser; db: D1Database }
}
