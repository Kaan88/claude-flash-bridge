// App shell: navigation, the save bar, keyboard shortcuts, the close prompt, and start-up.
import { $, act, button, confirmDialog, el, notice } from "./dom.js";
import { restartWarning } from "./core.js";
import { advancedPage } from "./pages/advanced.js";
import { agentsPage } from "./pages/agents.js";
import { bridgePage } from "./pages/bridge.js";
import { contextPage } from "./pages/context.js";
import { modelsPage } from "./pages/models.js";
import { workersPage } from "./pages/workers.js";
import { applyRaw, invoke, loadCatalog, loadFile, loadSchema, onDirty, S, saveFile, setRender } from "./state.js";

const PAGES = { models: ["Models", modelsPage], agents: ["Agents", agentsPage], context: ["Context", contextPage], advanced: ["Advanced", advancedPage], workers: ["Workers", workersPage], bridge: ["Bridge", bridgePage] };
// The sidebar says whose settings a page holds: what Claude Code can hand work to through the bridge (what the
// app is for), then OpenCode's own configuration, which the OpenCode workers run on.
const GROUPS = [
  ["Workers", "What Claude Code can hand work to", ["workers", "bridge"]],
  ["OpenCode", "Its own settings, for OpenCode workers", ["models", "agents", "context", "advanced"]],
];

export function go(id) {
  return act(() => {
    if (S.page === "advanced" && id !== "advanced") applyRaw();
    S.page = id;
    render();
    $("#content").scrollTop = 0;
    $("#content").focus();
  });
}

function nav() {
  $("#nav").replaceChildren(
    ...GROUPS.flatMap(([title, hint, ids]) => [
      el("div", { class: "navgroup", title: hint }, title, el("small", { text: hint })),
      ...ids.map((id) => button(PAGES[id][0], () => go(id), S.page === id ? "navitem on" : "navitem", { "aria-current": S.page === id ? "page" : null })),
    ]),
  );
}

function render() {
  nav();
  const content = $("#content");
  const y = content.scrollTop;
  const page = el("div", { class: "page" });
  content.replaceChildren(page);
  PAGES[S.page][1](page);
  content.scrollTop = y;
  $("#filepath").textContent = S.path + (S.exists ? "" : " (not created yet)");
  $("#schemasource").textContent = { live: "Schema: live from opencode.ai", cached: "Schema: last downloaded copy", bundled: "Schema: built-in snapshot" }[S.schemaSource] || "";
}
setRender(render);

onDirty(() => {
  $("#savebar").hidden = !S.dirty;
  document.title = `${S.dirty ? "• " : ""}Workers Studio`;
});

const save = () => act(async () => {
  $("#save").disabled = true;
  try {
    const r = await saveFile();
    render();
    const backup = r.backup ? el("span", { class: "muted", text: "Backup written beside the file. " }) : null;
    // worker changes reach Claude by themselves; only opencode.json needs OpenCode to reload
    if (r.revision) notice(el("span", {}, "Saved. ", backup, button("Reload OpenCode", reload, "linkish"), " to apply it now."), "ok");
    else notice(el("span", {}, "Saved. ", backup, r.workers ? "Claude sessions pick up the worker list within seconds." : ""), "ok");
  } finally {
    $("#save").disabled = false;
  }
});
const reload = () => act(async () => {
  if (S.dirty) throw Error("Save your changes first, then reload OpenCode.");
  notice("Reloading OpenCode…");
  notice(await invoke("opencode_reload"), "ok");
  loadCatalog().then(render);
});
// A reload re-reads the file; a restart is a new service: plugins, MCP servers and providers start again,
// and a service that failed at boot is replaced. Sessions that are working are interrupted, so it asks.
const restart = () => act(async () => {
  if (S.dirty) throw Error("Save your changes first, then restart OpenCode.");
  const active = await invoke("opencode_active");
  confirmDialog("Restart OpenCode?", restartWarning(active), "Restart", () => act(async () => {
    notice("Restarting OpenCode…");
    notice(await invoke("opencode_restart"), "ok");
    await loadCatalog();
    render();
    if (S.catalogError) notice(`OpenCode restarted, but its model list still fails (${S.catalogError}).`, "error");
  }));
});
const discard = () => confirmDialog("Discard your changes?", "This reloads the file from disk.", "Discard", () => act(async () => {
  await loadFile();
  render();
  notice("Changes discarded.", "ok");
}));

$("#save").onclick = save;
$("#discard").onclick = discard;
$("#reload").onclick = reload;
$("#restart").onclick = restart;
$("#docs").onclick = (e) => {
  e.preventDefault();
  act(() => invoke("open_url", { url: e.currentTarget.href }));
};
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (S.dirty) save();
  }
});
{
  const win = window.__TAURI__.window.getCurrentWindow();
  win.onCloseRequested((e) => {
    if (!S.dirty) return;
    e.preventDefault();
    confirmDialog("Close without saving?", "Your unsaved changes will be lost.", "Close anyway", () => win.destroy());
  });
}

act(async () => {
  notice("Loading…");
  await Promise.all([loadSchema(), loadFile(), loadCatalog()]);
  render();
  if (S.catalogError) notice(el("span", {}, `Couldn't read OpenCode's model list (${S.catalogError}); model pickers show only this file's models. `, button("Restart OpenCode", restart, "linkish")), "error");
  else notice("", "info");
});
