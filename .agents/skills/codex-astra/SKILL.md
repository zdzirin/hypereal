---
name: codex-astra
description: >-
  Delegate high-leverage reasoning, architecture review, hard debugging, or
  scoped implementation tasks to OpenAI GPT-6.3 Astra via the local Codex CLI
  (using the user's Codex subscription) inside a non-blocking Antigravity
  subagent. Use this skill whenever escalating a task to Astra or when the user
  asks to consult or orchestrate Astra / Codex.
---

# Codex Astra Orchestration Skill

Use this skill to delegate focused work to **GPT-6.3 Astra** (`gpt-6.3-astra`) via the local `codex exec` CLI without blocking the main agent or wasting Astra usage on routine codebase exploration.

## Core Principles

1. **Always run via an Antigravity subagent (non-blocking).**
   Never invoke `codex exec` synchronously in the main agent's turn when it would block the main session or pollute the main conversation context. Always spawn a subagent with `invoke_subagent` so the main agent remains responsive while Astra runs.
2. **Front-load context before calling Astra.**
   The main agent (Neon) should do all repo exploration, file reading, bug reproduction, typechecking, and test running *first*. Hand Astra a tight, self-contained brief containing only the exact files, line numbers, error output, constraints, and desired output format.
3. **Default to `read-only` mode.**
   Keep Astra in `--mode read-only` so it spends its budget on reasoning, root-cause diagnosis, architecture, or unified diffs rather than burning turns on build/test loops. The main agent applies and verifies changes locally.
   Only use `--mode workspace-write` (optionally with `--worktree`) when a complex, well-scoped implementation slice explicitly benefits from Astra editing files directly.
4. **Preserve Codex subscription auth.**
   The helper script [run-astra.sh](./scripts/run-astra.sh) unsets `OPENAI_API_KEY` and prepends `~/.local/bin` to `PATH` so `codex exec` always uses the user's saved subscription login in `~/.codex/`.

## Step-by-Step Workflow

### 1. Prepare a tight prompt file
Write a concise, self-contained brief to a scratch file (for example `/tmp/astra_prompt_<topic>.md` or in the conversation scratch directory) that includes:
- **Goal / question**: One clear paragraph.
- **Relevant files & line ranges**: Only what Astra actually needs.
- **Observed facts**: Exact error messages, repro steps, or constraints already verified locally.
- **Requested output**: e.g., root cause + minimal patch plan, unified diff, or code review findings ranked by severity.

### 2. Spawn a non-blocking subagent
Launch a subagent using `invoke_subagent`:
- `TypeName`: `"self"` (so it has `run_command` and file tools)
- `Role`: `"Codex Astra Runner"` (or a task-specific role like `"Astra Architecture Reviewer"`)
- `Workspace`: `"inherit"`
- `Model`: `"inherit"`

In the subagent's prompt, instruct it to:
1. Run the helper script with `BypassSandbox: true` (required because `~/.local/bin/codex` symlinks into `~/.codex/` and needs network access to OpenAI):
   ```bash
   .agents/skills/codex-astra/scripts/run-astra.sh --mode read-only --prompt-file /tmp/astra_prompt_<topic>.md --out /tmp/astra_out_<topic>.md
   ```
   - Set `WaitMsBeforeAsync: 500` and `NotificationTimeoutSeconds: 300` so the command runs cleanly in the background without polling.
   - Keep the command shape literal (no `$(...)`, `$VAR`, pipes, or shell wrappers) so the user can auto-approve the `.agents/skills/codex-astra/scripts/run-astra.sh` prefix once.
2. When the command completes, read `/tmp/astra_out_<topic>.md` (and note any Codex session ID printed in stderr if follow-up might be needed).
3. Reply to the parent agent with:
   - A concise summary of Astra's findings/recommendations.
   - The path to the full output file (`/tmp/astra_out_<topic>.md`).
   - Any session ID if follow-up via `--resume` could be useful.
   - The `[codex-usage]` line (5-hour and weekly usage %) printed at the end of `run-astra.sh`.

### 3. Continue working or wait reactively
After invoking the subagent, do **not** poll. Continue other local work or end your turn and let Antigravity wake you when the subagent reports back.

### 4. Apply, verify, and report usage
Once the subagent returns Astra's output:
- Review the recommendation critically against the codebase.
- Apply any edits locally and run build/typecheck/Playwright verification yourself.
- Always share the updated **5-hour and weekly Codex usage %** (from `[codex-usage]`) with the user whenever an Astra run completes. You can also check usage anytime via `.agents/skills/codex-astra/scripts/codex-usage.mjs` (outside sandbox).
- Only send a follow-up (`--resume <session-id>`) if a genuine ambiguity or blocker remains.

## Helper Script Reference

Script: [run-astra.sh](./scripts/run-astra.sh)

```bash
# Read-only diagnosis, design, or patch proposal (default)
.agents/skills/codex-astra/scripts/run-astra.sh \
  --mode read-only \
  --prompt-file /tmp/astra_prompt.md \
  --out /tmp/astra_out.md

# Scoped direct edits in workspace (or isolated git worktree with --worktree)
.agents/skills/codex-astra/scripts/run-astra.sh \
  --mode workspace-write \
  --prompt-file /tmp/astra_prompt.md \
  --out /tmp/astra_out.md

# Repository code review
.agents/skills/codex-astra/scripts/run-astra.sh \
  --mode review \
  --out /tmp/astra_review.md

# Attach UI screenshots (repeatable)
.agents/skills/codex-astra/scripts/run-astra.sh \
  --mode read-only \
  --image /tmp/screenshot.png \
  --prompt-file /tmp/astra_prompt.md \
  --out /tmp/astra_out.md

# Follow up on an existing Codex session
.agents/skills/codex-astra/scripts/run-astra.sh \
  --resume <session-id> \
  --prompt-file /tmp/astra_followup.md \
  --out /tmp/astra_out_2.md
```

## Notes on Failure Handling

- If `run-astra.sh` exits with `operation not permitted` or `codex not found`, verify the subagent passed `BypassSandbox: true` (standard sandbox blocks reading `~/.codex/` and outbound network).
- If Codex reports an auth error, ask the user to run `codex login` in their terminal.
