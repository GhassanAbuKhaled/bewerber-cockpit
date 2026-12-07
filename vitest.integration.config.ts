import { defineConfig } from 'vitest/config'

// Integration tests: run against the local Supabase stack (`supabase start`).
// They prove that RLS, grants and the SQL functions behave as documented.
export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
})
