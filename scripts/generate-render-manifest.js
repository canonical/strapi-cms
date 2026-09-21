#!/usr/bin/env node
/**
 * The render manifest: what the frontend needs to call each Vanilla
 * macro, and nothing else.
 *
 * ubuntu.com no longer knows anything about CMS components. It is given
 * a macro name, a bag of keyword arguments and the HTML for each slot,
 * and it calls that macro out of the vanilla-framework package. This
 * file is what lets the CMS produce that: for every macro Vanilla
 * ships, which file it lives in, which parameters it takes, and which
 * slots it fills through `caller()`.
 *
 * It is generated from the macros the CMS downloads at build time, so
 * it cannot drift from the version being rendered against. Upgrading
 * Vanilla regenerates it.
 *
 *   node scripts/generate-render-manifest.js [--version 4.59.0]
 */

const fs = require("fs");
const path = require("path");

const MACROS_DIR = path.join(
  __dirname,
  "..",
  "node_modules",
  "vanilla-framework",
  "templates",
  "_macros"
);

const OUT = path.join(__dirname, "..", "src", "render", "manifest.json");

/** The macro a file exists to define, ignoring its private helpers. */
const primaryMacro = (source, basename) => {
  const wanted = basename.replace(/-/g, "_");

  return (
    source.match(
      new RegExp(`\\{%-?\\s*macro\\s+(${wanted})\\s*\\(([\\s\\S]*?)\\)\\s*-?%\\}`)
    ) || source.match(/\{%-?\s*macro\s+(vf_[a-z_]+)\s*\(([\s\S]*?)\)\s*-?%\}/)
  );
};

/** Split a parameter list on commas that are not inside brackets. */
const splitParams = (raw) => {
  const params = [];
  let depth = 0;
  let current = "";

  for (const character of raw) {
    if ("([{".includes(character)) depth += 1;
    if (")]}".includes(character)) depth -= 1;

    if (character === "," && depth === 0) {
      if (current.trim()) params.push(current.trim());
      current = "";
      continue;
    }

    current += character;
  }

  if (current.trim()) params.push(current.trim());

  return params;
};

const slotsIn = (source) => [
  ...new Set(
    [...source.matchAll(/caller\(\s*['"]([a-z_]+)['"]\s*\)/g)].map((m) => m[1])
  ),
];

const build = (file) => {
  const basename = path.basename(file, ".jinja");
  const source = fs.readFileSync(path.join(MACROS_DIR, file), "utf8");
  const macro = primaryMacro(source, basename);

  if (!macro) {
    return null;
  }

  const [, name, rawParams] = macro;

  const params = splitParams(rawParams)
    .map((param) => param.split("=")[0].trim())
    // `caller` is how Jinja passes the call block, and `attrs` is a
    // free-form attribute bag. Neither is content.
    .filter((param) => param && !["caller", "attrs"].includes(param));

  return {
    name,
    template: `_macros/${basename}.jinja`,
    params,
    slots: slotsIn(source),
  };
};

const manifest = {};

for (const file of fs.readdirSync(MACROS_DIR).sort()) {
  if (!file.endsWith(".jinja")) {
    continue;
  }

  const entry = build(file);

  if (entry) {
    manifest[entry.name] = entry;
  }
}

// Read rather than require: the package's `exports` map refuses
// `./package.json`, so requiring it throws.
const version = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "node_modules",
      "vanilla-framework",
      "package.json"
    ),
    "utf8"
  )
).version;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(
  OUT,
  JSON.stringify({ version, macros: manifest }, null, 2) + "\n"
);

const withSlots = Object.values(manifest).filter((m) => m.slots.length).length;

console.log(
  `vanilla-framework ${version}: ${Object.keys(manifest).length} macros ` +
    `(${withSlots} with slots) -> ${path.relative(process.cwd(), OUT)}`
);
