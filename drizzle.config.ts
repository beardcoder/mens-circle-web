/** `bun run db:generate` writes the next migration from `src/lib/server/schema.ts` into `drizzle/`. */
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/lib/server/schema.ts',
  out: './drizzle',
})
