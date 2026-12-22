# App Architecture Map

By [Mavero Digital](https://maverodigital.com.au/)

A [Claude Code](https://code.claude.com/docs) skill that reads your codebase and turns it into one interactive page: a map of the whole system, buttons that light up each flow, and short notes on everything in it.

![Architecture map of a fictional booking app, showing people, a website, a Cloudflare Worker and outside services joined by labelled arrows](docs/images/whole-system.png)

Pick a flow and the map shows its path, numbered to match the steps below.

![The same map with the "Book and pay" button selected: six numbered arrows are highlighted and everything else is faded](docs/images/flow-selected.png)

Both screenshots show made-up apps. The full pages are in [`examples`](examples).

## What you get

- **System map:** every platform, its real name and address, and what travels between them
- **Flow buttons:** the 3 to 6 journeys that matter, traced through the code
- **Platform inventory:** what each part is, where it lives, its status and the file that proves it
- **Settings and secrets:** names only, never values
- **Worth checking:** real gaps Claude noticed while reading

It follows light and dark mode and works on a phone.

![A reporting app's map in dark mode with the monthly build flow highlighted](docs/images/dark-mode.png)

<details>
<summary>See a full page, including the notes</summary>

![Full page with the map, flow cards, access table, rules, inventory, settings and checks](docs/images/full-page.png)

</details>

## Install

You need Claude Code and Node.js 18 or later. There is nothing else to install.

**As a plugin** (easiest to update). In Claude Code, run:

```
/plugin marketplace add neillh/architecture-map-skill
/plugin install app-architecture-map@mavero-digital
```

**As a personal skill**, available in all your projects:

```bash
git clone https://github.com/neillh/architecture-map-skill.git
mkdir -p ~/.claude/skills
cp -r architecture-map-skill/skills/architecture-map ~/.claude/skills/
```

**For one project**, so your whole team gets it: copy `skills/architecture-map` into that repo's `.claude/skills/` folder and commit it.

**Two editions:** this repo installs the full version, which uses a small layout script. The [`directory`](directory) folder holds a script-free edition for Anthropic's plugin directory. Install one or the other, not both.

## Use

Open Claude Code in your project and ask in your own words:

> Map the architecture of this app

Or call it directly. The plugin version includes the plugin's name:

| Installed as | Command |
|---|---|
| Skill | `/architecture-map` |
| Plugin | `/app-architecture-map:architecture-map` |

Add a focus or an audience if you like:

```
/architecture-map payments and refunds only
/architecture-map for a developer starting on Monday
/architecture-map for a non-technical client
```

Claude reads the project, writes the map, then publishes it as a private [artifact](https://code.claude.com/docs/en/artifacts) and gives you the link. If artifacts aren't available in your session, you get an HTML file that opens in any browser.

### Keep it current

Ask Claude to **update the architecture map** after a big change. It starts from the last version, checks what has changed since, and updates the same link.

### Files it adds

| File | What it is |
|---|---|
| `docs/architecture/architecture.json` | The description of your system. Edit it by hand if you like |
| `docs/architecture/index.html` | The finished page |

Don't want them in your repo? Tell Claude to build the map in a temporary folder.

## Before you share a map

A good map is also a good guide to your system for someone who shouldn't have one. Artifacts start private. Before you share one publicly, ask Claude for a version without internal hostnames, account names, admin addresses and the "Worth checking" notes.

The skill tells Claude not to open `.env` or credential files, and the build stops if the description contains something shaped like a common API key, token or password URL. That check can't catch every kind of secret, so read the page before you share it.

## How it works

Claude is good at reading code and poor at placing boxes by hand, so the work is split. Claude writes `architecture.json`, and a small script with no dependencies arranges the columns, routes arrows around boxes and finds clear space for labels.

You can run the script yourself:

```bash
node skills/architecture-map/scripts/render.mjs examples/acme-bookings.json my-map.html
```

The format is described in [`references/spec.md`](skills/architecture-map/references/spec.md). The page loads one web font from Google Fonts and falls back to system fonts offline.

## Limits

- Claude can only map what it can see. Anything set up by hand in a dashboard is missing unless you mention it.
- "In code" means just that. Claude marks something "live" only with evidence that it is running.
- Maps read best with 7 to 15 boxes. For a large system, make one overview and one map per area.

## Contributing

Issues and pull requests are welcome. If a map comes out badly, attach its `architecture.json` with private details removed; that is enough to reproduce the layout.

## Licence

[MIT](LICENSE)
