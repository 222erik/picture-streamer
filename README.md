# picture-streamer

A minimal local picture server. One Node.js process, one HTML page, and a folder of image files. No database, no accounts, no build step.

Upload PNG and JPEG photos, browse them in a grid, open them full screen, rename them, and organize them in subfolders.

## Requirements

- Node.js 20 or newer
- npm

## Run

```bash
npm install
npm start
```

Open <http://127.0.0.1:3000>.

Set `PORT` to listen elsewhere:

```bash
PORT=8080 npm start
```

The server binds to `127.0.0.1` only and has no authentication. It is meant for your own machine, not for exposing to a network.

There is no watch mode. Restart the process after changing `server.js`; `frontend/index.html` is read on every request, so a page refresh is enough for frontend edits.

## Usage

- **Upload** — pick one or more PNG/JPEG files.
- **Upload folder** — pick a folder; it is copied into `images/` with the same name, so uploading a folder called `trips` stores its photos under `images/trips/`.
- **Rename** — click the pencil beside a photo's name, or beside a folder heading to rename the whole folder. Enter or clicking away saves, Escape cancels.
- **Random** — opens the viewer on a random photo.
- **Viewer** — click a thumbnail to open it full screen. Use the arrow buttons, the arrow keys, or swipe to move between photos; Escape or the Close button exits.

Photos are grouped by subfolder with a heading per folder. A photo's label is its filename without the extension, capitalized, so `trips/river.png` shows as **River** under the **Trips** heading. Root-level photos appear first with no heading.

## Storage

Everything lives under `images/`, including subfolders:

```
images/
├── dog.jpg
└── capys/
    ├── capy1.jpg
    └── capy2.jpg
```

The folder is created on startup. It is local data and is gitignored, except for `images/.gitkeep`.

## API

All image paths are relative to `images/` and may contain `/`.

| Route | Description |
| --- | --- |
| `POST /upload` | Multipart. Each file needs a `file` part and a `path` field with its relative path; without `path` the filename is used. `path=trips/river.png` stores `images/trips/river.png`. PNG/JPEG only, 50 MB per file. Returns `{ images: string[] }`. |
| `POST /rename` | JSON `{ from, to }`, both relative file paths. Renames or moves a photo. Returns `{ name }`. |
| `POST /rename-folder` | JSON `{ from, to }`, both relative folder paths. Renames or moves a folder and its contents. Returns `{ name }`. |
| `GET /list` | Returns `{ images: string[] }`, the recursive relative paths, sorted. |
| `GET /fetch/*` | Streams the file at the nested path. |
| `GET /` | Sends `frontend/index.html`. |

Path segments are sanitized, and absolute paths or `..` are rejected. Uploading or renaming onto an existing path overwrites it.

## Layout

- `server.js` — the whole API (ESM).
- `frontend/index.html` — the whole site: markup, CSS, and script in one file.
- `images/` — the photo store.

See `AGENTS.md` for the constraints that apply when changing the code.
