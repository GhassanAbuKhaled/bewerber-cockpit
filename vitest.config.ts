import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// Unit tests: fast, no network, no database. Run on every push (CI).
// Reuses the Vite config so tests resolve the same aliases as the app.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts', 'tests/n8n/**/*.test.ts'],
      environment: 'node',
    },
  }),
)
