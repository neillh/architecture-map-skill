# Mavero App Architecture Map

By [Mavero Digital](https://maverodigital.com.au/)

This plugin adds one skill that reads your codebase and turns it into a single interactive page: a map of the whole system, buttons that light up each flow, and short notes on everything in it.

Pick a flow and the map shows its path, numbered to match the steps below. To see screenshots, visit the [project page](https://github.com/neillh/architecture-map-skill).

## What you get

- **System map:** every platform, its real name and address, and what travels between them
- **Flow buttons:** the 3 to 6 journeys that matter, traced through the code
- **Platform inventory:** what each part is, where it lives, its status and the file that proves it
- **Settings:** names only, never values
- **Worth checking:** real gaps Claude noticed while reading

It follows light and dark mode and works on a phone.

## Install

In Claude Code, run:

```
/plugin marketplace add neillh/architecture-map-skill
/plugin install mavero-app-architecture-map@mavero-digital
```

## How to use it

Open your project in Claude Code and ask in your own words. For example:

- "Map the architecture of this app"
- "Map how payments and refunds work, for a developer starting on Monday"
- "Update the architecture map with what changed since last time"

## What it does with your code

- The plugin is instructions and a page template. It contains no scripts, hooks or servers, and it installs nothing.
- Claude reads your project, writes one HTML page into a docs/architecture folder, and publishes it as a private artifact in your own Claude account. If artifacts aren't available, you get the HTML file.
- The plugin sends nothing to Mavero Digital or anyone else.
- Claude is told not to open environment files, credential files or key files, and to list settings by name only. Read the page before you share it.

## Before you share a map

A good map is also a good guide to your system for someone who shouldn't have one. Before you share one publicly, ask Claude for a version without internal hostnames, account names, admin addresses and the "Worth checking" notes.

## Limits

- Claude can only map what it can see. Anything set up by hand in a dashboard is missing unless you mention it.
- "In code" means just that. Claude marks something "live" only with evidence that it is running.
- Maps read best with 7 to 15 boxes. For a large system, make one overview and one map per area.

## Help and support

- **The skill doesn't start by itself:** ask for it by name, "use the architecture map skill".
- **You got a file instead of a link:** artifacts aren't available in that session. The HTML file opens in any browser.
- **The map looks tangled:** ask Claude to remove minor boxes or arrows, or to split the map by area.

For anything else, [open an issue](https://github.com/neillh/architecture-map-skill/issues) or email info@maverodigital.com.au. Please don't post private code in a public issue.

## Privacy

Mavero Digital doesn't collect your code, prompts or maps. Read the [privacy policy](https://github.com/neillh/architecture-map-skill/blob/main/PRIVACY.md).
