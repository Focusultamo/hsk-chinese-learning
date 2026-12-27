import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

const COMPRESSIBLE = new Set([".html", ".css", ".js", ".json", ".svg"]);

// Only serve public frontend files; block server code, rules, dotfiles, and node_modules.
function resolvePublicPath(urlPath) {
  let decoded = "/";
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0]);
  } catch (_) {
    return null;
  }
  const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  if (!rel || rel.includes("..") || rel.startsWith(".")) return null;

  const allowed =
    rel === "index.html" ||
    rel === "firebase-applet-config.json" ||
    rel.startsWith("css/") ||
    rel.startsWith("js/") ||
    rel.startsWith("data/");
  if (!allowed) return null;

  const full = path.resolve(__dirname, rel);
  if (!full.startsWith(__dirname + path.sep)) return null;
  return full;
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  const filePath = resolvePublicPath(req.url || "/");
  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const cacheControl =
      ext === ".html" || filePath.endsWith("firebase-applet-config.json")
        ? "no-cache"
        : "public, max-age=3600";

    const headers = {
      "Content-Type": contentType,
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff"
    };

    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const shouldGzip = COMPRESSIBLE.has(ext) && /\bgzip\b/i.test(acceptEncoding);

    if (req.method === "HEAD") {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    if (shouldGzip) {
      headers["Content-Encoding"] = "gzip";
      headers["Vary"] = "Accept-Encoding";
      res.writeHead(200, headers);
      fs.createReadStream(filePath).pipe(zlib.createGzip({ level: 6 })).pipe(res);
    } else {
      headers["Content-Length"] = String(stat.size);
      res.writeHead(200, headers);
      fs.createReadStream(filePath).pipe(res);
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`HSK Standard Course Studio listening on http://localhost:${PORT}`);
});
