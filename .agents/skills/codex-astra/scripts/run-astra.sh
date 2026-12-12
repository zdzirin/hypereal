#!/usr/bin/env bash
set -euo pipefail

# Run OpenAI Codex CLI (gpt-6.3-astra) non-interactively using the local
# ChatGPT/Codex subscription (~/.codex/), never API billing.

export PATH="$HOME/.local/bin:$PATH"
unset OPENAI_API_KEY

MODE="read-only"
MODEL="gpt-6.3-astra"
PROMPT_FILE=""
OUT_FILE=""
WORKDIR="$(pwd)"
RESUME_ID=""
REVIEW_BASE=""
USE_WORKTREE=0
USE_EPHEMERAL=0
IMAGES=()

usage() {
  cat <<'EOF'
Usage: run-astra.sh --out <file> [options]

Options:
  --prompt-file <file>                 File containing the prompt (required unless --mode review)
  --out <file>                         File to write Astra's final message (-o) (required)
  --mode <read-only|workspace-write|review>
                                       Execution mode (default: read-only)
  --model <model>                      Codex model name (default: gpt-6.3-astra)
  --cd <dir>                           Working root directory (default: cwd)
  --image <file>                       Attach an image file (repeatable)
  --resume <session-id>                Resume a previous Codex session ID
  --base <branch>                      Base branch for --mode review (defaults to --uncommitted if omitted with no prompt)
  --worktree                           Run in a new managed Git worktree
  --ephemeral                          Do not persist Codex session files to disk
  -h, --help                           Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --prompt-file)
      PROMPT_FILE="$2"
      shift 2
      ;;
    --out)
      OUT_FILE="$2"
      shift 2
      ;;
    --mode)
      MODE="$2"
      shift 2
      ;;
    --model)
      MODEL="$2"
      shift 2
      ;;
    --cd)
      WORKDIR="$2"
      shift 2
      ;;
    --image)
      IMAGES+=("$2")
      shift 2
      ;;
    --resume)
      RESUME_ID="$2"
      shift 2
      ;;
    --base)
      REVIEW_BASE="$2"
      shift 2
      ;;
    --worktree)
      USE_WORKTREE=1
      shift
      ;;
    --ephemeral)
      USE_EPHEMERAL=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ -z "$OUT_FILE" ]]; then
  echo "Error: --out <file> is required." >&2
  exit 2
fi

if [[ "$MODE" != "read-only" && "$MODE" != "workspace-write" && "$MODE" != "review" ]]; then
  echo "Error: --mode must be one of read-only, workspace-write, review." >&2
  exit 2
fi

if [[ "$MODE" != "review" && -z "$PROMPT_FILE" ]]; then
  echo "Error: --prompt-file <file> is required for mode '$MODE'." >&2
  exit 2
fi

if [[ -n "$PROMPT_FILE" && ! -f "$PROMPT_FILE" ]]; then
  echo "Error: prompt file not found: $PROMPT_FILE" >&2
  exit 2
fi

if ! command -v codex >/dev/null 2>&1; then
  echo "Error: 'codex' binary not found or not executable in PATH ($PATH)." >&2
  echo "Hint: run this script outside the sandbox so ~/.codex/ and network are accessible." >&2
  exit 127
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

mkdir -p "$(dirname "$OUT_FILE")"

IN_GIT=0
if git -C "$WORKDIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  IN_GIT=1
fi

CMD=(codex exec -C "$WORKDIR" --color never)

if [[ -n "$RESUME_ID" ]]; then
  CMD+=(resume -m "$MODEL" -o "$OUT_FILE")
  if [[ "$IN_GIT" -eq 0 ]]; then
    CMD+=(--skip-git-repo-check)
  fi
  if [[ "$USE_EPHEMERAL" -eq 1 ]]; then
    CMD+=(--ephemeral)
  fi
  if [[ "${#IMAGES[@]}" -gt 0 ]]; then
    for img in "${IMAGES[@]}"; do
      CMD+=(-i "$img")
    done
  fi
  CMD+=("$RESUME_ID" -)
  "${CMD[@]}" < "$PROMPT_FILE"
elif [[ "$MODE" == "review" ]]; then
  CMD+=(review -m "$MODEL" -o "$OUT_FILE")
  if [[ "$IN_GIT" -eq 0 ]]; then
    CMD+=(--skip-git-repo-check)
  fi
  if [[ "$USE_EPHEMERAL" -eq 1 ]]; then
    CMD+=(--ephemeral)
  fi
  if [[ -n "$REVIEW_BASE" ]]; then
    CMD+=(--base "$REVIEW_BASE")
  elif [[ -z "$PROMPT_FILE" ]]; then
    CMD+=(--uncommitted)
  fi
  if [[ -n "$PROMPT_FILE" ]]; then
    CMD+=(-)
    "${CMD[@]}" < "$PROMPT_FILE"
  else
    "${CMD[@]}"
  fi
else
  CMD+=(-m "$MODEL" -s "$MODE" -o "$OUT_FILE")
  if [[ "$IN_GIT" -eq 0 ]]; then
    CMD+=(--skip-git-repo-check)
  fi
  if [[ "$USE_WORKTREE" -eq 1 ]]; then
    CMD+=(--worktree)
  fi
  if [[ "$USE_EPHEMERAL" -eq 1 ]]; then
    CMD+=(--ephemeral)
  fi
  if [[ "${#IMAGES[@]}" -gt 0 ]]; then
    for img in "${IMAGES[@]}"; do
      CMD+=(-i "$img")
    done
  fi
  CMD+=(-)
  "${CMD[@]}" < "$PROMPT_FILE"
fi

echo ""
echo "[codex-astra] Done. Output written to: $OUT_FILE"
if command -v node >/dev/null 2>&1 && [[ -f "$SCRIPT_DIR/codex-usage.mjs" ]]; then
  node "$SCRIPT_DIR/codex-usage.mjs" || true
fi
