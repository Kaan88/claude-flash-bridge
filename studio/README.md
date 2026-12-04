# Workers Studio (retired)

**Retired.** The Model Gateway desktop app from [model-gateway](https://github.com/Kaan88/model-gateway) replaces
Workers Studio: it has the same pages (Models & providers, Agents, Configuration, Workers, Bridge) and the same
config handling, ported to native Rust, beside the gateway's own pages. This folder stays for reference.

The desktop app of this repository (it was OpenCode Config Studio, in a repository of its own, until the two were
joined; its executable and package took the name Workers Studio in 4.0.0). It edits the list of workers Claude Code can hand work to through the [bridge](../README.md), installs and
updates that bridge, and edits OpenCode's `~/.config/opencode/opencode.json`, shared by the CLI and OpenCode Desktop.
It is one executable, `WorkersStudio.exe` (about 5 MB), and needs nothing else: it runs on WebView2, which
ships with Windows 10/11.

OpenCode can sign in to its built-in providers (`opencode auth login`) but has no way to add your own backends.
This fills that gap: LM Studio, llama.cpp, Strata and any other OpenAI-compatible server.

## What it does

Six pages in two groups, so it is plain whose settings a page holds. **Workers** (Workers, Bridge) is what Claude Code
can hand work to through the bridge: Claude Code itself, the Codex CLI (GPT, and images) or an OpenCode agent.
**OpenCode** (Models, Agents, Context, Advanced) is OpenCode's own configuration, which the OpenCode workers (DeepSeek,
local models) run on. Everyday edits are plain switches and fields, no JSON.

- **Models.** The default model, then one card per server with its models in a table: display name, context,
  max output (type `32k` or `1m`), tools, vision, reasoning (Auto / Off / On), default, enabled. Expand a row for effort
  levels (chips) and the default effort, max input, temperature, server model ID, rename, duplicate, delete, or all fields.
  - **Add server** with presets: LM Studio, Ollama, llama.cpp, vLLM, or any OpenAI-compatible server. Its models are
    imported right after.
  - **Sync models** compares the server with your config. LM Studio's native API gives each model's context (the loaded
    context when loaded, else its maximum), vision, tool use and load state; embedding models are skipped. Other servers
    give IDs. You tick what to add, update or remove (removals start unticked).
  - When a server doesn't answer and the same server answers on this PC (for example LM Studio moved from another
    machine to this one), it offers to switch the URL.
  - Each card shows the server as online (models served, and loaded for LM Studio) or offline.
- **Agents.** The default agent, then each agent: model and effort (from every model OpenCode knows, read live), mode,
  description, enabled, read-only (denies edits, shell and subagents), hidden, instructions; permissions and every other
  field behind "Permissions & all fields".
  - **Import from OpenCode** makes one agent per model OpenCode lists (and unsaved models in this file): OpenCode's
    free models and older versions of a model line are left out, local models are all offered, and models an agent
    already runs on start unticked. Pick a mode for all of them and edit any name before importing.
- **Context.** One switch for what keeps a long session inside the model's window: the Magic Context plugin on and
  OpenCode's own compaction off, or the reverse (the two interfere when both run). A second switch keeps the plugin
  out of Claude's workers: bridge 3.4.0 runs OpenCode jobs on a shared worker service with a copy of the config
  that leaves the plugin out (`magicContextInJobs` in the bridge's workers file; on unless set to `true`).
- **Advanced.** Every other setting through a form generated from OpenCode's schema, and the raw JSON.
- **Workers.** The one list of what Claude may run through the bridge, saved to `~/.config/claude-workers/workers.json`.
  A worker runs Claude Code itself (model, effort, instructions), the Codex CLI (a Codex model id or Codex's own,
  effort, instructions; it can generate images) or an OpenCode agent (optionally on another model);
  each has a description Claude reads, can be read-only, and one is the default. Claude sees these names and nothing
  else of OpenCode. Each agent card on the Agents page says whether it is offered to Claude, with an **Offer to Claude**
  button. The first time, the list is made from the default agent and the older `~/.claude/claude-workers.json`.
  Claude sessions pick up changes within seconds. **Worker sign-ins** shows the providers those saved workers use.
  Workers sign in separately from your own OpenCode. Use **Enter API key** for DeepSeek or **Sign in** for OpenAI,
  finish the native terminal/browser flow, then **Check sign-ins**. **Sign out** opens OpenCode's account picker.
  Worker key entry goes over a private stdin pipe to the bridge helper and on to the worker service; it isn't
  saved in the Studio config or its backups. Status uses OpenCode's integration metadata, never its secret export.
- **Bridge.** What does what, whether the bridge is installed, its version and the latest one, where it is registered
  (as `workers` in Claude Code and Claude Desktop), whether an installation from before 4.0.0 still has to be moved
  to the new names (the setup does that; until then Studio saves no worker list and starts no sign-in), whether Node.js, the Claude Code CLI, OpenCode and the Codex CLI are found, and a button that opens a terminal running the bridge's own setup script to install or
  update it. That is the script as it is on the repository's `main` branch at that moment (the command is shown on
  the page); it is not pinned to a version or checked against a checksum.
- **Reload OpenCode** runs `opencode reload` so the running service picks up the saved file.

## Safe saving

- Validated against the schema before anything is written. The schema is fetched live from opencode.ai at start;
  offline it uses the last downloaded copy, then the snapshot inside the exe. The footer says which.
- Only the changed fields are rewritten, so JSONC comments and formatting elsewhere stay.
- Refuses to save if the file changed on disk since it was loaded (copy your edits from Advanced → Raw JSON, reload, re-apply).
- A timestamped backup (`opencode.json.backup-…`) is written beside the file, then the file is replaced atomically.
- A save bar appears while there are unsaved changes; Ctrl+S saves. Closing the window with unsaved changes asks first.
- API keys can be `{env:VARIABLE_NAME}`; keys typed in directly end up in the file and its backups.

## Settings

| Variable | |
|---|---|
| `OPENCODE_GUI_CONFIG` | edit another JSON/JSONC file |
| `OPENCODE_EXE` | full path to `opencode.exe` if it isn't found |
| `WORKERS_HOME` | the bridge's settings folder (`~/.config/claude-workers` by default): the worker list and the worker service contract `job-service.json` |
| `WORKERS_FILE` | another worker list than `workers.json` in that folder |
| `STUDIO_WORKER_AUTH_HELPER` | optional absolute path to a staged `bridge-auth.mjs` for signing in before a bridge upgrade; normally Studio uses the registered installation |

## Build

From this folder (`studio/`). Needs Node 18+, Rust and the Tauri CLI (`cargo install tauri-cli --version ^2`).

```powershell
npm install
npm test
npm run build
```

The exe is `src-tauri/target/release/WorkersStudio.exe`. In a deeply nested folder the MSVC linker can hit
Windows' 260-character path limit (`LNK1104`); build with a short `CARGO_TARGET_DIR` (e.g. `$env:CARGO_TARGET_DIR="C:\t\ocs"`),
and the exe lands in `<that>\release\`. `npm run dev` runs it with live reload of the Rust side.

Layout: `src/core.js` (parsing, validation, comment-preserving edits, sync planning; tested in `test/`),
`src/main.js` (shell), `src/pages/` (Models, Agents, Context, Advanced, Workers, Bridge), `src/pickers.js` (model + effort picker), `src/backend.js` (server listing and status), `src/schemaEditor.js` (generic schema form), `src-tauri/src/main.rs` (file access, HTTP GET for servers, `opencode reload` and `opencode api model.list`, schema download).
