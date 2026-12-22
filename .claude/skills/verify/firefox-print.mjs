// Usage: node .claude/skills/verify/firefox-print.mjs <out-dir> [A4|Letter] [margin-cm] [base-url]
// Needs a headless Firefox listening for WebDriver BiDi on port 9333 (see SKILL.md).
import { writeFileSync } from "node:fs";

const [out, format = "A4", marginCm, base = "http://localhost:4323"] =
  process.argv.slice(2);
if (!out)
  throw new Error(
    "Usage: firefox-print.mjs <out-dir> [A4|Letter] [margin-cm] [base-url]",
  );

const paperCm = { A4: [21, 29.7], Letter: [21.59, 27.94] };
const [width, height] = paperCm[format];
const pages = {
  en: "/",
  fr: "/fr/",
  amcis: "/amcis/",
  privacy: "/privacy/",
  "privacy-fr": "/fr/privacy/",
  404: "/404.html",
};

const socket = new WebSocket("ws://127.0.0.1:9333/session");
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});
let lastId = 0;
const pending = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  const request = pending.get(message.id);
  if (!request) return;
  pending.delete(message.id);
  if (message.type === "error") request.reject(new Error(message.message));
  else request.resolve(message.result);
};
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    pending.set(++lastId, { resolve, reject });
    socket.send(JSON.stringify({ id: lastId, method, params }));
  });

function printParams(context) {
  const params = { context, background: true, page: { width, height } };
  if (marginCm !== undefined) {
    const margin = Number(marginCm);
    params.margin = {
      top: margin,
      bottom: margin,
      left: margin,
      right: margin,
    };
  }
  return params;
}

await send("session.new", { capabilities: {} });
const { contexts } = await send("browsingContext.getTree");
const context = contexts[0].context;
for (const [name, path] of Object.entries(pages)) {
  // The deferred analytics script can hang and block the load event.
  await send("browsingContext.navigate", {
    context,
    url: base + path,
    wait: "interactive",
  });
  await new Promise((resolve) => setTimeout(resolve, 2500));
  const { data } = await send("browsingContext.print", printParams(context));
  writeFileSync(`${out}/${name}.pdf`, Buffer.from(data, "base64"));
}
// Firefox allows one BiDi session at a time: an unclosed one blocks the next run.
await send("session.end");
socket.close();
