// Tiny static server for local play: node serve.ts [port]
// Serves game/ only, with a path-traversal guard. Node built-ins only.
import { createServer } from "node:http";
import { readFile } from "node:fs";
import { join, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.argv[2]) || 8080;
const root = join(fileURLToPath(new URL(".", import.meta.url)), "game");
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const file = join(root, rel);
  if (file !== join(root, "index.html") && !file.startsWith(root + sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(port, () => console.log(`High Water Duel at http://localhost:${port}`));
