#!/usr/bin/env bash
# PreToolUse (Write|Edit): stops a real key from being written into a file that
# git would commit. Git-ignored files such as .env.hosted may hold keys.
input=$(cat)
file=$(jq -r '.tool_input.file_path // empty' <<<"$input")
case "$file" in "$CLAUDE_PROJECT_DIR"/*) ;; *) exit 0 ;; esac
cd "$CLAUDE_PROJECT_DIR" || exit 0
git check-ignore -q "$file" && exit 0

if jq -r '.tool_input.content // .tool_input.new_string // empty' <<<"$input" |
  grep -qE 'sb_secret_[A-Za-z0-9_-]{16,}|sk-ant-[A-Za-z0-9_-]{20,}'; then
  echo "Blocked: ${file#"$CLAUDE_PROJECT_DIR"/} would contain a secret key (sb_secret_… or sk-ant-…)." \
    "Keys belong in a git-ignored file such as .env.hosted or n8n/.env." >&2
  exit 2
fi
exit 0
