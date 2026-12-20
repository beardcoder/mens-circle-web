/**
 * Zod without generated code: the compiled executable (`bun compile`) has no JIT and
 * would only interpret what zod generates. Imported first by server.ts, before any
 * schema exists.
 */
import { z } from 'zod'

z.config({ jitless: true })
