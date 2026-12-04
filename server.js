import { createReadStream } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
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

function safeName(filename) {
  const name = path.basename(filename ?? "image").replace(/[^a-zA-Z0-9._-]/g, "_");
  return name || "image";
}

function isImageName(name) {
  return ALLOWED_EXTS.has(path.extname(name).toLowerCase());
}

function contentType(name) {
  return path.extname(name).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
}

app.get("/", async (_request, reply) => {
  const html = await readFile(INDEX_PATH);
  return reply.type("text/html").send(html);
});

app.post("/upload", async (request, reply) => {
  const file = await request.file();

  if (!file) {
    return reply.code(400).send({ error: "No file provided" });
  }

  if (!ALLOWED_TYPES.has(file.mimetype)) {
    return reply.code(400).send({ error: "Only PNG and JPEG are allowed" });
  }

  const name = safeName(file.filename);
  if (!isImageName(name)) {
    return reply.code(400).send({ error: "Filename must end in .png, .jpg, or .jpeg" });
  }

  await writeFile(path.join(IMAGES_DIR, name), await file.toBuffer());
  return { name };
});

app.get("/list", async () => {
  const names = (await readdir(IMAGES_DIR)).filter(isImageName).sort();
  return { images: names };
});

app.get("/fetch/:photoID", async (request, reply) => {
  const name = path.basename(request.params.photoID);

  if (!isImageName(name)) {
    return reply.code(400).send({ error: "Not an image" });
  }

  const filePath = path.join(IMAGES_DIR, name);

  try {
    await stat(filePath);
  } catch {
    return reply.code(404).send({ error: "Not found" });
  }

  return reply.type(contentType(name)).send(createReadStream(filePath));
});

const port = Number(process.env.PORT) || 3000;
await app.listen({ port, host: "127.0.0.1" });
