#!/usr/bin/env bash
# Stop: before Claude finishes, run lint, typecheck and tests (npm run check).
# If they fail, Claude gets the output and has to fix it first. Skipped when
# nothing has changed since the last green run.
input=$(cat)
# Claude is already fixing a failure reported here: let it stop, never loop.
[ "$(jq -r '.stop_hook_active' <<<"$input")" = true ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

stamp=node_modules/.cache/claude-checks-before-stop
state=$({
  git diff HEAD
  git ls-files --others --exclude-standard -z | xargs -0 shasum 2>/dev/null
} | shasum)
[ -f "$stamp" ] && [ "$(cat "$stamp")" = "$state" ] && exit 0

if output=$(npm run --silent check 2>&1); then
  mkdir -p "$(dirname "$stamp")" && echo "$state" >"$stamp"
  exit 0
fi
echo "npm run check failed (lint, typecheck or tests). Fix it before finishing:" >&2
tail -40 <<<"$output" >&2
exit 2
