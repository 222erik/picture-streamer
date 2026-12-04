# AGENTS.md

Minimal local picture server. One process, no auth, no database, no bundler, no tests.

## Run

`npm start` runs `node server.js` and listens on `127.0.0.1` only, port `PORT` or `3000`. There is no watch mode. Restart the process after changing `server.js`. `frontend/index.html` is read on each `GET /`, so a page refresh is enough after editing it.

## Layout

- `server.js` is the whole API. ESM (`"type": "module"`).
- `frontend/index.html` is the whole site: markup, CSS, and script in one file. Do not add a bundler, framework, or extra frontend files.
- `images/` is the store and may contain subfolders. The server creates it on startup. Files here are local data and must stay untracked.

## API

All image paths are relative to `images/` and may contain `/` (for example `foo/bar.png`).

- `POST /upload` is multipart. Each file needs a `file` part plus a `path` field holding its relative path; when `path` is absent the filename is used. Sending `path=foo/bar.png` stores `images/foo/bar.png`. PNG and JPEG only, 50 MB per file. Segments are sanitized and `..`/absolute paths are rejected; a colliding path overwrites. Response is `{ images: string[] }`.
- `POST /rename` takes JSON `{ from, to }` (both relative paths) and renames or moves the file. Same overwrite rule. Response is `{ name }`.
- `POST /rename-folder` takes JSON `{ from, to }` (both relative folder paths) and renames or moves the folder with its contents. Fails if the source is missing or the target is inside the source. Response is `{ name }`.
- `GET /list` returns `{ images: string[] }` of recursive relative paths, sorted.
- `GET /fetch/*` streams the file at the nested path.
- `GET /` sends `frontend/index.html`. Nothing else is served as static files (no `/favicon.ico`).

## Do not

- Do not commit anything under `images/` except `images/.gitkeep`. `.gitignore` ignores `images/*` and un-ignores the keep file.
- Do not add authentication, encryption, or a database. Storage stays a folder of files.
- Do not bind beyond `127.0.0.1`.
