import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import eslintConfigPrettier from 'eslint-config-prettier'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  {
    ignores: ['dist/**', 'public/**', '**/*.min.js', '.remember/**', '.agents/**', '.claude/**', '.claude-flow/**', '.swarm/**'],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx,mts,cts}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': 'warn',
      complexity: ['error', 12],
      'max-depth': ['error', 4],
    },
  },
  {
    // Views, browser code and pure code never reach the database or the server lib: routes load data and pass it as props.
    files: ['src/components/**', 'src/layouts/**', 'src/lib/**', 'src/scripts/**', 'src/client/**', 'src/icons/**', 'src/features/*/*.ts'],
    ignores: ['src/features/*/server.ts', 'src/features/events/flyer.ts'],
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
                '**/http/*',
                '@features/events/flyer',
                'pdfkit',
                'drizzle-orm',
                'drizzle-orm/*',
                'bun:*',
                'node:*',
              ],
              message:
                'Server code stays in src/server, src/http, src/actions and src/features/*/server.ts; pass the data in as props or keep pure code beside it.',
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
  // yet, and it wants the opposite of Prettier's trailing commas in wrapped argument lists.
  { rules: { '@stylistic/list-style': 'off' } },
])
