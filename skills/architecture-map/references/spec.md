# architecture.json

Only `title` and `columns` are required. In notes, `` `code` `` and `**bold**` work; everything else is plain text.

## Contents

- [Example](#example)
- [Page](#page)
- [Columns, zones and boxes](#columns-zones-and-boxes)
- [Arrows](#arrows)
- [Flows](#flows)
- [Notes below the map](#notes-below-the-map)
- [Fixing layout problems](#fixing-layout-problems)

## Example

```json
{
  "title": "Acme Notes architecture",
  "date": "3 March 2026",
  "lede": "A note-taking app: what runs where, and how a note gets saved and searched.",
  "columns": [
    { "label": "People", "items": [
      { "id": "user", "title": "Users", "lines": ["web browser"] }
    ]},
    { "items": [
      { "zone": "Vercel", "boxes": [
        { "id": "web", "title": "acme-notes", "address": "notes.acme.example", "main": true,
          "routes": [
            { "path": "/app", "does": "editor" },
            { "path": "/api/notes", "does": "save, list, delete" },
            { "path": "cron 02:00", "does": "nightly clean-up" }
          ] }
      ]}
    ]},
    { "label": "Services", "items": [
      { "id": "db", "title": "Postgres", "lines": ["users, notes, sessions"] },
      { "id": "search", "title": "Search index", "status": "pending", "lines": ["waiting for a key"] }
    ]}
  ],
  "edges": [
    { "from": "user", "to": "web", "label": "writes a note", "main": true },
    { "from": "web", "to": "db", "label": "saves", "main": true },
    { "from": "web", "to": "search", "label": "indexes", "status": "pending" }
  ],
  "flows": [
    { "pill": "Save a note", "title": "Someone saves a note", "steps": [
      { "title": "Types in the editor", "detail": "Saves after a one-second pause.", "via": ["user>web"] },
      { "title": "Session checked", "detail": "`requireUser()` runs first.", "at": ["web"] },
      { "title": "Row written", "detail": "One row per note in `notes`.", "via": ["web>db"] }
    ]}
  ],
  "inventory": [
    { "role": "Web app", "name": "`acme-notes`", "detail": "Next.js", "where": "Vercel", "status": "code", "source": "package.json" }
  ],
  "config": [
    { "title": "Web app", "items": [ { "name": "DATABASE_URL", "state": "unknown", "use": "Postgres" } ] }
  ],
  "checks": [
    { "title": "Deletes are permanent", "detail": "`deleteNote` removes the row, with no undo.", "source": "src/notes.ts:48" }
  ],
  "footer": "Drawn from commit `a1b2c3d`."
}
```

## Page

| Field | What it does |
|---|---|
| `title` | Page heading |
| `eyebrow`, `date` | Small line above the title. `eyebrow` defaults to "System map" |
| `lede` | One or two sentences under the title |
| `caption` | One or two sentences under the map: the single thing to take away |
| `legend` | Rename the line styles: `{ "main": "order path", "normal": "supporting", "pending": "…", "planned": "…" }` |
| `accent` | Highlight colour as 6-digit hex: `{ "light": "#0b6470", "dark": "#5fc7d3" }`. It must read clearly as text on white (light) and on near-black (dark) |
| `headings` | Rename sections: `{ "flows": "…", "inventory": "…", "config": "…", "checks": "…" }`. Use this when writing in another language |
| `overviewPill` | Text of the first button. Defaults to "Whole system" |
| `footer` | Last line. Record the commit here so an update knows where to start |
| `artifactUrl` | Where the page was published. Not shown; used to update the same page |

## Columns, zones and boxes

`columns` run left to right. Each has `items`, and an optional `label` shown above it (skipped if the first item is a zone, which has its own name). An item is either a box, or a zone: `{ "zone": "AWS", "boxes": [ … ] }`.

| Box field | What it does |
|---|---|
| `id` | Short unique name used by arrows |
| `title` | What people call it |
| `address` | Host, repo, bucket or region, in monospace |
| `lines` | Up to 5 short facts |
| `routes` | `[{ "path", "does" }]`. Endpoints, screens or cron jobs, 3 to 7 of them |
| `inner` | `[{ "title", "address", "lines" }]`. Parts that live inside, such as a database bound to a Worker |
| `main` | `true` for the one or two boxes at the heart of the system |
| `status` | `pending` (dashed) or `planned` (dotted). Leave out otherwise |

Boxes are placed automatically level with what they connect to. You control the column and the order within it.

## Arrows

`edges`: `{ "from", "to", "label", "main", "status", "both" }`. Point the arrow the way the request or message goes: whoever starts it is `from`. Use `"both": true` for a real two-way link such as a WebSocket, not for ordinary replies. When a service calls back on its own (a webhook), give it a separate arrow.

## Flows

Each flow becomes a card, and a button if any step has `via` or `at`.

- `pill`: button text, 1 to 4 words. `title`: a sentence-like name. `summary`: optional line.
- `steps[].title`, `steps[].detail`: what happens, then the detail worth knowing.
- `steps[].via`: arrows this step travels along, as `"from>to"`. The step's number appears on each. Reusing an arrow in several steps is fine.
- `steps[].at`: boxes to light up when work happens inside one and no arrow is crossed.

A step can also be a plain string if there is nothing to highlight.

## Notes below the map

**`sections`**: anything specific to this project, each with a `title`, an optional `intro`, and `cards` (`[{ "title", "detail", "tag" }]`), a `table` (`{ "head": [], "rows": [[]] }`), or both.

**`inventory`**: `role`, `name`, `detail`, `where`, `status` (`live`, `code`, `pending`, `planned`), `source` (a path or a list of paths).

**`config`**: groups of `{ "title", "items": [{ "name", "state", "use" }] }`. `state` is `set`, `needed`, `optional` or `unknown` (shown as "not checked"). Say `set` only if you confirmed the setting exists where the app runs. Names only, never values.

**`checks`**: `title`, `detail`, `source`.

## Fixing layout problems

| Problem | Try |
|---|---|
| "No clear space for the label" | Shorten it, or merge it with a parallel arrow |
| "Label sits on a line" | Look at the picture first. If it bothers you, shorten the label |
| Arrow takes a long detour | Reorder boxes in that column, or move one end a column closer |
| Two boxes with four arrows between them | Merge to one or two; put the detail in a flow |
| Map too wide | Fold a column into its neighbour as a second zone |
| Map too tall | Move minor boxes into another box's `lines` |
