#!/usr/bin/env node
// Refreshes the "Latest releases" list in a profile README from
// faintsignallabs.com. Rewrites only the lines between the two markers.
//
//   node scripts/update-releases.mjs profile/README.md
import { readFileSync, writeFileSync } from "node:fs";

// RELEASES_URL overrides the source for local testing.
const SOURCE = process.env.RELEASES_URL ?? "https://faintsignallabs.com/releases/releases.json";
const PAGE = "https://faintsignallabs.com/releases/";
const START = "<!-- releases:start -->";
const END = "<!-- releases:end -->";
const NAMES = { holdingsrisk: "HoldingsRisk", costcatchr: "CostCatchr" };
const COUNT = 5;

const file = process.argv[2] ?? "README.md";
const readme = readFileSync(file, "utf8");
const a = readme.indexOf(START);
const b = readme.indexOf(END);
if (a < 0 || b < a) {
  console.error(`${file}: missing ${START} / ${END} markers`);
  process.exit(1);
}

const res = await fetch(SOURCE, { headers: { "Cache-Control": "no-cache" } });
if (!res.ok) {
  // Keep the current list rather than blanking it; the next run will retry.
  console.log(`::warning::${SOURCE} returned ${res.status}; README left unchanged`);
  process.exit(0);
}
const entries = (await res.json()).filter((e) => NAMES[e.product]).slice(0, COUNT);

// Markdown-safe: entries are public notes, but never let them break the list.
const md = (s) => String(s).replace(/[\\`*_[\]<>|]/g, (c) => `\\${c}`);
const day = (d) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const lines = entries.length
  ? entries.map((e) => `- **${NAMES[e.product]}** · ${day(e.date)} · [${md(e.title)}](${PAGE}#${e.id})`)
  : ["- No releases yet."];
const block = `${START}\n${lines.join("\n")}\n\n[All releases](${PAGE}) · [RSS](https://faintsignallabs.com/feed.xml)\n${END}`;
const next = readme.slice(0, a) + block + readme.slice(b + END.length);

if (next === readme) console.log("Releases list unchanged.");
else {
  writeFileSync(file, next);
  console.log(`Updated ${file} with ${entries.length} releases.`);
}
