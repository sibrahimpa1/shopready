/** Serves demo-dist/ the way GitHub Pages does: under /shopready/, folders get a slash, 404.html for the rest. */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { gzipSync } from "node:zlib";

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".woff2": "font/woff2", ".woff": "font/woff", ".webmanifest": "application/manifest+json" };

export function serveDemo(port: number, dir: () => string = () => path.resolve(import.meta.dirname, "../demo-dist")): Promise<Server> {
  const server = createServer((req, res) => {
    const url = new URL(req.url!, "http://localhost");
    const root = dir();
    const inside = url.pathname.startsWith("/shopready/") ? path.join(root, path.normalize(decodeURIComponent(url.pathname.slice(10)))) : null;
    if (inside && !url.pathname.endsWith("/") && existsSync(inside) && statSync(inside).isDirectory()) return void res.writeHead(301, { location: `${url.pathname}/${url.search}` }).end();
    const file = inside && (url.pathname.endsWith("/") ? path.join(inside, "index.html") : inside);
    const found = file && existsSync(file);
    const send = found ? file : path.join(root, "404.html");
    const type = TYPES[path.extname(send)] ?? "application/octet-stream";
    const zip = !type.startsWith("font/");
    res.writeHead(found ? 200 : 404, { "content-type": type, "cache-control": "max-age=600", ...(zip ? { "content-encoding": "gzip" } : {}) });
    res.end(zip ? gzipSync(readFileSync(send)) : readFileSync(send));
  });
  return new Promise((done) => server.listen(port, () => done(server)));
}

if (process.argv[1] === import.meta.filename) {
  const port = Number(process.env.PORT ?? 3241);
  await serveDemo(port);
  console.log(`http://localhost:${port}/shopready/`);
}
