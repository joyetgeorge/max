// OpenCode has no Claude Code hooks, so a small OpenCode plugin (generated into the app's data
// folder) forwards its server events to the app's hook server. `opencode --standalone` runs the
// private server that loads it; the hook URL (with the workspace id) comes from the environment.
const fs = require('fs');
const path = require('path');

// Kept as a string so it can be written next to the app's data: it runs inside OpenCode's Bun
// server, not here. Plain JS, no template literals — this file itself is a template.
const PLUGIN_SOURCE = `import { Plugin } from "@opencode/plugin"

const base = process.env.PINO_OPENCODE_HOOK

function post(event, data) {
  if (!base) return
  fetch(base + "/" + event, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data || {}),
  }).catch(() => {})
}

export default Plugin.define({
  id: "pino.status",
  async setup(ctx) {
    if (!base) return
    const controller = new AbortController()
    const tools = new Map()
    const types = [
      "session.execution.started",
      "session.execution.succeeded",
      "session.execution.failed",
      "session.execution.interrupted",
      "session.tool.input.started",
      "session.tool.called",
      "session.tool.success",
      "session.tool.failed",
      "session.idle",
      "permission.asked",
      "permission.replied",
    ]
    ;(async () => {
      for await (const e of ctx.event.subscribe({ signal: controller.signal, types })) {
        const d = e.data || {}
        switch (e.type) {
          case "session.execution.started":
            post("UserPromptSubmit", {})
            break
          case "session.tool.input.started":
            tools.set(d.id, d.name)
            break
          case "session.tool.called": {
            const name = tools.get(d.id) || "tool"
            post("PreToolUse", {
              tool_name: name.charAt(0).toUpperCase() + name.slice(1),
              tool_input: d.input || {},
            })
            break
          }
          case "session.tool.success":
          case "session.tool.failed":
            tools.delete(d.id)
            post("PostToolUse", {})
            break
          case "permission.asked": {
            const what = [d.action, (d.resources || []).join(", ")].filter(Boolean).join(" ")
            post("Notification", { message: "OpenCode needs permission: " + (what || "continue").slice(0, 160) })
            break
          }
          case "permission.replied":
            post("PostToolUse", {})
            break
          case "session.idle":
          case "session.execution.succeeded":
          case "session.execution.failed":
          case "session.execution.interrupted":
            post("Stop", {})
            break
        }
      }
    })().catch(() => {})
    return () => controller.abort()
  },
})
`;

// Write the plugin directory (OpenCode wants a directory in `plugins`) and return it.
function ensure(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'index.js');
  let current = '';
  try {
    current = fs.readFileSync(file, 'utf8');
  } catch {
    /* first launch */
  }
  if (current !== PLUGIN_SOURCE) fs.writeFileSync(file, PLUGIN_SOURCE, { mode: 0o600 });
  return dir;
}

module.exports = { ensure, PLUGIN_SOURCE };
