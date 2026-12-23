import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import eslintConfigPrettier from 'eslint-config-prettier'
import tseslint from 'typescript-eslint'

export default defineConfig([
  {
    ignores: ['dist/**', 'public/**', '**/*.min.js', '.remember/**', '.agents/**', '.claude/**', '.claude-flow/**', '.swarm/**'],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': 'warn',
      'no-empty': ['error', { allowEmptyCatch: true }],
      complexity: ['error', 12],
      'max-depth': ['error', 4],
    },
  },
  {
    files: ['src/components/**', 'src/layouts/**', 'src/lib/**', 'src/scripts/**', 'src/client/**'],
    ignores: ['src/lib/page.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@server/*',
                '**/server',
                '**/server/**',
                '**/actions',
                '**/actions/*',
                '@actions/*',
                '**/pages/**',
                '@hono/bun',
                'hono-rate-limiter',
                'drizzle-orm',
                'drizzle-orm/*',
                'bun:*',
                'node:*',
              ],
              message: 'Server code stays in src/server, src/actions and src/pages; pass the data in as props or keep pure code beside it.',
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },

  {
    files: ['scripts/**', 'server.ts'],
    rules: { 'no-console': 'off' },
  },
  stylistic.configs.recommended,
  eslintConfigPrettier,
  // Prettier owns the layout. eslint-config-prettier does not know this newer stylistic rule
  { rules: { '@stylistic/list-style': 'off' } },
])
