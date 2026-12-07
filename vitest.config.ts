import { defineConfig } from 'vitest/config'

// Unit tests: fast, no network, no database. Run on every push (CI).
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts'],
    environment: 'node',
  },
})
