import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1";
const FIREBASE_AUTH_UPSTREAM = "vital-nova-0vg3r.firebaseapp.com";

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
const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade"
]);
const FORWARDED_REQ_HEADERS = [
  "accept",
  "accept-encoding",
  "accept-language",
  "content-type",
  "content-length",
  "cookie",
  "user-agent",
  "x-requested-with"
];

const FIREBASE_APPLET_CONFIG = JSON.parse(
  fs.readFileSync(path.join(__dirname, "firebase-applet-config.json"), "utf-8")
);

function serveFirebaseInitJson(req, res) {
  const reqHost = String(req.headers.host || "").trim();
  const hostOnly = reqHost.split(":")[0];
  const authDomain =
    hostOnly.endsWith(".run.app") || hostOnly.endsWith(".cloud.run")
      ? reqHost
      : FIREBASE_APPLET_CONFIG.authDomain;
  const payload = JSON.stringify({
    apiKey: FIREBASE_APPLET_CONFIG.apiKey,
    authDomain,
    projectId: FIREBASE_APPLET_CONFIG.projectId,
    storageBucket: FIREBASE_APPLET_CONFIG.storageBucket,
    messagingSenderId: FIREBASE_APPLET_CONFIG.messagingSenderId,
    appId: FIREBASE_APPLET_CONFIG.appId
  });
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(req.method === "HEAD" ? undefined : payload);
}

// First-party reverse proxy for /__/auth/* and /__/firebase/* so Safari ITP
// never blocks or partitions Google Sign-In popups or auth relay iframes.
function proxyFirebaseAuth(req, res) {
  const rawUrl = req.url || "/";
  const pathname = rawUrl.split("?")[0];
  let decodedPath = "";
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch (_) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }
  if (
    decodedPath.includes("..") ||
    (!decodedPath.startsWith("/__/auth/") && !decodedPath.startsWith("/__/firebase/"))
  ) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  const upstreamHeaders = { host: FIREBASE_AUTH_UPSTREAM };
  for (const h of FORWARDED_REQ_HEADERS) {
    if (req.headers[h] !== undefined) upstreamHeaders[h] = req.headers[h];
  }

  const proxyReq = https.request(
    {
      hostname: FIREBASE_AUTH_UPSTREAM,
      port: 443,
      path: rawUrl,
      method: req.method,
      headers: upstreamHeaders,
      timeout: 15000
    },
    (proxyRes) => {
      const outHeaders = {};
      for (const [k, v] of Object.entries(proxyRes.headers)) {
        const lower = k.toLowerCase();
        if (HOP_BY_HOP_HEADERS.has(lower) || v === undefined) continue;
        if (lower === "cross-origin-opener-policy") continue;
        outHeaders[k] = v;
      }
      outHeaders["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups";
      res.writeHead(proxyRes.statusCode || 502, outHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("timeout", () => {
    proxyReq.destroy(new Error("Upstream auth proxy timeout"));
  });

  proxyReq.on("error", (err) => {
    console.error("Firebase auth proxy error:", err.message);
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    }
    res.end("Auth Proxy Error");
  });

  req.pipe(proxyReq);
}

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
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath === "/__/firebase/init.json" && (req.method === "GET" || req.method === "HEAD")) {
    serveFirebaseInitJson(req, res);
    return;
  }
  if (urlPath.startsWith("/__/auth/") || urlPath.startsWith("/__/firebase/")) {
    proxyFirebaseAuth(req, res);
    return;
  }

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
    const isCurriculumData = filePath.includes(`${path.sep}data${path.sep}`);
    const cacheControl = isCurriculumData ? "public, max-age=3600" : "no-cache";

    const headers = {
      "Content-Type": contentType,
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff"
    };
    if (ext === ".html") {
      headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups";
    }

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
