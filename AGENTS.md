# AGENTS.md

Minimal local picture server. One process, no auth, no database, no bundler, no tests.

## Run

`npm start` runs `node server.js` and listens on `127.0.0.1` only, port `PORT` or `3000`. There is no watch mode. Restart the process after changing `server.js`. `frontend/index.html` is read on each `GET /`, so a page refresh is enough after editing it.

## Layout

- `server.js` is the whole API. ESM (`"type": "module"`).
- `frontend/index.html` is the whole site: markup, CSS, and script in one file. Do not add a bundler, framework, or extra frontend files.
- `images/` is the store. The server creates it on startup. Files here are local data and must stay untracked.

## API

- `POST /upload` expects multipart field name `file`. PNG and JPEG only, 50 MB cap. The filename is sanitized (`safeName`); a colliding name overwrites. Response is `{ name }`.
- `GET /list` returns `{ images: string[] }`, sorted filenames, not objects.
- `GET /fetch/:photoID` streams the file. The id is the filename, not a generated id.
- `GET /` sends `frontend/index.html`. Nothing else is served as static files (no `/favicon.ico`).

## Do not

- Do not commit anything under `images/` except `images/.gitkeep`. `.gitignore` ignores `images/*` and un-ignores the keep file.
- Do not add authentication, encryption, or a database. Storage stays a folder of files.
- Do not bind beyond `127.0.0.1`.
