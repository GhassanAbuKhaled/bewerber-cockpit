// Minimal ambient declaration so `tsc` (npm run typecheck) can check the
// function entrypoints without a Deno toolchain. At runtime the Supabase Edge
// Runtime provides the real `Deno` global. This file is never imported, so
// Deno itself does not see it.
declare const Deno: {
  env: {
    get(name: string): string | undefined
  }
}
