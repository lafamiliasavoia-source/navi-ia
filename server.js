const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 3000);
const OLLAMA = "http://127.0.0.1:11434";
const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_BODY = 1024 * 1024;

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".ico": "image/x-icon"
};

function send(res, status, data, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
  res.end(typeof data === "string" ? data : JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > MAX_BODY) {
        reject(new Error("Requête trop volumineuse"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); }
      catch { reject(new Error("JSON invalide")); }
    });
    req.on("error", reject);
  });
}
async function authenticate(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const cfg = fs.readFileSync(path.join(PUBLIC_DIR, "config.js"), "utf8");
  const url = (cfg.match(/supabaseUrl:\s*"([^"]+)"/) || [])[1];
  const key = (cfg.match(/supabaseAnonKey:\s*"([^"]+)"/) || [])[1];
  if (!url || !key || url.includes("REMPLACER")) return false;
  const r = await fetch(url.replace(/\/$/, "") + "/auth/v1/user", {
    headers: { apikey: key, Authorization: "Bearer " + token }
  });
  return r.ok;
}
async function handle(req, res) {
  const pathname = new URL(req.url, "http://localhost").pathname;

  if (req.method === "GET" && pathname === "/api/status") {
    try {
      const r = await fetch(OLLAMA + "/api/tags");
      const data = await r.json();
      return send(res, 200, { ok: true, models: (data.models || []).map(m => m.name) });
    } catch {
      return send(res, 503, { ok: false, error: "Ollama ne répond pas. Lance Ollama sur ce PC." });
    }
  }

  if (req.method === "POST" && pathname === "/api/chat") {
    try {
      if (!(await authenticate(req))) return send(res, 401, { error: "Session invalide. Reconnecte-toi." });
      const body = await readBody(req);
      if (!Array.isArray(body.messages) || body.messages.length === 0)
        return send(res, 400, { error: "Aucun message fourni." });
      const model = String(body.model || "qwen3:0.6b").slice(0, 100);
      const messages = body.messages.slice(-30).map(m => ({
        role: ["system", "user", "assistant"].includes(m.role) ? m.role : "user",
        content: String(m.content || "").slice(0, 12000)
      }));
      const r = await fetch(OLLAMA + "/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages, stream: false })
      });
      const data = await r.json();
      if (!r.ok) return send(res, 502, { error: data.error || "Erreur Ollama" });
      return send(res, 200, { reply: data.message?.content || "" });
    } catch (e) {
      return send(res, 500, { error: e.message || "Erreur serveur" });
    }
  }

  if (req.method !== "GET") return send(res, 405, { error: "Méthode non autorisée" });
  let filePath = pathname === "/" ? path.join(PUBLIC_DIR, "index.html") :
    path.resolve(PUBLIC_DIR, "." + decodeURIComponent(pathname));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== path.join(PUBLIC_DIR, "index.html"))
    return send(res, 403, "Interdit", "text/plain; charset=utf-8");
  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, "Fichier introuvable", "text/plain; charset=utf-8");
    res.writeHead(200, { "Content-Type": mime[path.extname(filePath)] || "application/octet-stream", "X-Content-Type-Options": "nosniff" });
    res.end(data);
  });
}
http.createServer((req, res) => {
  handle(req, res).catch(() => send(res, 500, { error: "Erreur interne" }));
}).listen(PORT, "0.0.0.0", () => {
  console.log(`Navi-IA disponible : http://localhost:${PORT}`);
});