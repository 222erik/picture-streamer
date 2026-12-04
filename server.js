import { createReadStream } from "node:fs";
import { mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import multipart from "@fastify/multipart";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGES_DIR = path.join(__dirname, "images");
const INDEX_PATH = path.join(__dirname, "frontend", "index.html");
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg"]);
const ALLOWED_EXTS = new Set([".png", ".jpg", ".jpeg"]);

await mkdir(IMAGES_DIR, { recursive: true });

const app = Fastify({ logger: true });

await app.register(multipart, {
  limits: { fileSize: 50 * 1024 * 1024 },
});

function safeSegment(segment) {
  const cleaned = segment.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
  if (!cleaned || cleaned === "." || cleaned === "..") return null;
  return cleaned;
}

// Relative path inside images/. Rejects absolute paths and "..".
function safeRel(input) {
  if (typeof input !== "string" || !input.trim()) return null;
  const normalized = path.posix.normalize(input.replaceAll("\\", "/"));
  if (path.posix.isAbsolute(normalized) || normalized.startsWith("../") || normalized === "..") {
    return null;
  }
  const segments = normalized.split("/").filter(Boolean);
  if (!segments.length) return null;
  const safe = [];
  for (const segment of segments) {
    const cleaned = safeSegment(segment);
    if (!cleaned) return null;
    safe.push(cleaned);
  }
  return safe.join("/");
}

function isImageName(rel) {
  return ALLOWED_EXTS.has(path.posix.extname(rel).toLowerCase());
}

function contentType(rel) {
  return path.posix.extname(rel).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
}

function insideImages(rel) {
  const resolved = path.resolve(IMAGES_DIR, rel);
  const root = path.resolve(IMAGES_DIR);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

async function walk(dir, prefix = "") {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      found.push(...(await walk(path.join(dir, entry.name), rel)));
    } else if (entry.isFile() && isImageName(rel)) {
      found.push(rel);
    }
  }
  return found;
}

app.get("/", async (_request, reply) => {
  const html = await readFile(INDEX_PATH);
  return reply.type("text/html").send(html);
});

app.post("/upload", async (request, reply) => {
  const saved = [];

  for await (const part of request.parts()) {
    if (part.type !== "file") continue;

    if (!ALLOWED_TYPES.has(part.mimetype)) {
      part.file.resume();
      return reply.code(400).send({ error: "Only PNG and JPEG are allowed" });
    }

    const raw = typeof part.fields.path?.value === "string" ? part.fields.path.value : part.filename;
    const rel = safeRel(raw);
    if (!rel || !isImageName(rel)) {
      part.file.resume();
      return reply.code(400).send({ error: "Path must end in .png, .jpg, or .jpeg" });
    }

    const dest = insideImages(rel);
    if (!dest) {
      part.file.resume();
      return reply.code(400).send({ error: "Invalid path" });
    }

    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, await part.toBuffer());
    saved.push(rel);
  }

  if (!saved.length) {
    return reply.code(400).send({ error: "No file provided" });
  }

  return { images: saved };
});

app.post("/rename", async (request, reply) => {
  const body = request.body ?? {};
  const from = safeRel(body.from);
  const to = safeRel(body.to);

  if (!from || !to || !isImageName(from) || !isImageName(to)) {
    return reply.code(400).send({ error: "Both paths must be PNG or JPEG files" });
  }

  const source = insideImages(from);
  const dest = insideImages(to);
  if (!source || !dest) {
    return reply.code(400).send({ error: "Invalid path" });
  }

  try {
    const info = await stat(source);
    if (!info.isFile()) throw new Error("not a file");
  } catch {
    return reply.code(404).send({ error: "Not found" });
  }

  await mkdir(path.dirname(dest), { recursive: true });
  await rename(source, dest);
  return { name: to };
});

app.post("/rename-folder", async (request, reply) => {
  const body = request.body ?? {};
  const from = safeRel(body.from);
  const to = safeRel(body.to);

  if (!from || !to) {
    return reply.code(400).send({ error: "Both paths are required" });
  }

  if (isImageName(from) || isImageName(to)) {
    return reply.code(400).send({ error: "Folder names cannot end in .png, .jpg, or .jpeg" });
  }

  if (to === from) {
    return { name: to };
  }

  if (to.startsWith(from + "/")) {
    return reply.code(400).send({ error: "Cannot move a folder into itself" });
  }

  const source = insideImages(from);
  const dest = insideImages(to);
  if (!source || !dest) {
    return reply.code(400).send({ error: "Invalid path" });
  }

  try {
    const info = await stat(source);
    if (!info.isDirectory()) throw new Error("not a folder");
  } catch {
    return reply.code(404).send({ error: "Folder not found" });
  }

  try {
    await mkdir(path.dirname(dest), { recursive: true });
    await rename(source, dest);
  } catch (error) {
    return reply.code(409).send({ error: "Rename failed: " + error.code });
  }

  return { name: to };
});

app.get("/list", async () => {
  const images = (await walk(IMAGES_DIR)).sort();
  return { images };
});

app.get("/fetch/*", async (request, reply) => {
  const rel = safeRel(request.params["*"]);

  if (!rel || !isImageName(rel)) {
    return reply.code(400).send({ error: "Not an image" });
  }

  const filePath = insideImages(rel);
  if (!filePath) {
    return reply.code(400).send({ error: "Invalid path" });
  }

  try {
    await stat(filePath);
  } catch {
    return reply.code(404).send({ error: "Not found" });
  }

  return reply.type(contentType(rel)).send(createReadStream(filePath));
});

const port = Number(process.env.PORT) || 3000;
await app.listen({ port, host: "127.0.0.1" });
