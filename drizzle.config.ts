/** `bun run db:generate` writes the next migration from `src/server/db/schema.ts` into `drizzle/`. */
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
})
