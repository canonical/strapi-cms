#!/usr/bin/env node
/**
 * Turn Vanilla Framework's Jinja macros into Strapi components.
 *
 * The macros are the contract between the CMS and the website: a page
 * renders through the same macro a hand-written template would use. So
 * the component an editor fills in should be derived from the macro
 * rather than typed out beside it and left to drift.
 *
 * Three sources, most reliable first:
 *
 *   the signature    every parameter and its default, which also gives
 *                    the type. Present in all 20 macros, by definition.
 *   the body         `{% if layout not in ['50-50', '25-75'] %}` guards,
 *                    which are the real enums. 17 of 20 have them.
 *   the doc comment  descriptions and which params are required. Least
 *                    reliable: 9 of 20 document nothing parseable, and
 *                    the rest disagree on format.
 *
 * What it cannot do, and does not pretend to: the shape of an `items`
 * or `tiers` array. A macro declares those as prose, so they come out
 * as `json` for a person to model properly as repeatable components.
 *
 * It does the whole job, so upgrading Vanilla is one command:
 *
 *   node scripts/generate-vanilla-components.js --version 4.59.0 --write
 *
 *   1. installs that version in ../ubuntu.com and copies its macros
 *   2. regenerates a component and a Jinja partial for each macro
 *   3. adds anything new to the Page dynamic zone
 *   4. adds anything new to COMPONENT_TEMPLATES
 *
 * Without --write it prints what it would do and touches nothing.
 * Existing components are left alone unless --force: the arrays a macro
 * documents as prose have to be modelled by hand, and a rebuild must
 * not throw that work away.
 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const MACROS_DIR =
  process.env.VANILLA_MACROS_DIR ||
  path.join(
    __dirname,
    "..",
    "..",
    "ubuntu.com",
    "static",
    "js",
    "modules",
    "vanilla-framework",
    "_macros"
  );

const COMPONENTS_DIR = path.join(__dirname, "..", "src", "components", "vanilla");
const PARTIALS_DIR = path.join(
  __dirname,
  "..",
  "..",
  "ubuntu.com",
  "templates",
  "_cms",
  "components"
);

const write = process.argv.includes("--write");
const force = process.argv.includes("--force");

const flagValue = (name) => {
  const at = process.argv.indexOf(name);

  return at === -1 ? "" : (process.argv[at + 1] || "").trim();
};

const SITE_DIR = path.join(__dirname, "..", "..", "ubuntu.com");
const CONTENT_PY = path.join(SITE_DIR, "webapp", "strapi", "content.py");
const PAGE_SCHEMA = path.join(
  __dirname,
  "..",
  "src",
  "api",
  "page",
  "content-types",
  "page",
  "schema.json"
);

/**
 * Put the requested Vanilla version in place and copy its macros over.
 *
 * The site owns that step already — its build installs VANILLA_VERSION
 * and vendors the macros — so this runs it rather than reimplementing
 * it, and then generates from whatever landed.
 */
const syncMacros = (version) => {
  if (!version) return;

  console.log(`Installing vanilla-framework@${version} and copying macros…\n`);

  execFileSync("yarn", ["run", "build-vanilla-macros"], {
    cwd: SITE_DIR,
    stdio: "inherit",
    env: { ...process.env, VANILLA_VERSION: version },
  });

  console.log("");
};

const installedVersion = () => {
  try {
    return require(
      path.join(SITE_DIR, "node_modules", "vanilla-framework", "package.json")
    ).version;
  } catch {
    return "unknown";
  }
};

/**
 * A macro whose arrays are documented as prose gives a `json` field,
 * which is a placeholder rather than something an editor can fill in.
 * Those are held back unless --all is passed, so --write only ever
 * ships components that actually work.
 */
const all = process.argv.includes("--all");

/** Vanilla's name for a pattern → the component this CMS already has. */
const ALREADY_EXPOSED = {
  "vf_basic-section": "section",
  "vf_cta-section": "cta-block",
  "vf_divided-section": "divided-list",
  "vf_equal-heights": "card-row",
  "vf_hero": "hero",
  "vf_logo-section": "logo-section",
  "vf_quote-wrapper": "quote",
  "vf_tab-section": "tabs",
  "vf_tiered-list": "tiered-list",
};

const read = (file) => fs.readFileSync(file, "utf8");

/** The macro a file is named after, not a helper defined alongside it. */
const primaryMacro = (source, basename) => {
  const wanted = basename.replace(/-/g, "_");
  const macros = [...source.matchAll(/\{%-?\s*macro\s+(vf_[a-z0-9_]+)\s*\(([\s\S]*?)\)\s*-?%\}/g)];

  return (
    macros.find((m) => m[1] === wanted) ??
    macros.find((m) => m[1].startsWith(wanted)) ??
    macros[0]
  );
};

/** Split a signature on commas that are not inside brackets or quotes. */
const splitParams = (raw) => {
  const params = [];
  let depth = 0;
  let quote = null;
  let current = "";

  for (const character of raw) {
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if ("[{(".includes(character)) {
      depth += 1;
    } else if ("]})".includes(character)) {
      depth -= 1;
    } else if (character === "," && depth === 0) {
      params.push(current.trim());
      current = "";
      continue;
    }

    current += character;
  }

  if (current.trim()) params.push(current.trim());

  return params.filter(Boolean);
};

const typeOf = (rawDefault) => {
  if (rawDefault === undefined) return { type: "string", required: true };
  const value = rawDefault.trim();

  if (value === "true" || value === "false") {
    return { type: "boolean", default: value === "true" };
  }
  if (/^-?\d+$/.test(value)) return { type: "integer", default: Number(value) };
  if (value.startsWith("[")) return { type: "json" };
  if (value.startsWith("{")) return { type: "json" };
  if (value === "None") return { type: "string" };

  const unquoted = value.replace(/^['"]|['"]$/g, "");

  return unquoted ? { type: "string", default: unquoted } : { type: "string" };
};

/**
 * Slot names, from the `caller("description")` calls in the body.
 *
 * A macro that calls `caller` is a call-block macro: invoking it as a
 * plain function raises "No caller defined". Each slot becomes a
 * richtext field, and the partial fills the slot from it.
 */
const slotsIn = (source) => [
  ...new Set(
    [...source.matchAll(/caller\(\s*['"]([a-z_-]+)['"]\s*\)/g)].map(
      (match) => match[1]
    )
  ),
];

const needsCaller = (source) => /caller\s*\(/.test(source);

/** Enum options, read from the guards the macro applies to itself. */
const enumsIn = (source) => {
  const found = {};

  for (const [, name, values] of source.matchAll(
    /if\s+([a-z_][a-z0-9_]*)\s+not\s+in\s+\[([^\]]+)\]/g
  )) {
    const options = values
      .split(",")
      .map((v) => v.trim().replace(/^['"]|['"]$/g, ""))
      .filter(Boolean);

    if (options.length > 1) found[name] = options;
  }

  return found;
};

/** Descriptions, where the macro happens to document them readably. */
const docsIn = (source) => {
  const header = source.split("#}")[0];
  const docs = {};

  for (const [, name, description] of header.matchAll(
    /^[#\s]*-\s+([a-z_][a-z0-9_]*)\s*\([^)]*\)[^:]*:\s*(.+)$/gm
  )) {
    docs[name] = description.trim().replace(/\s+/g, " ").slice(0, 200);
  }

  return docs;
};

/** Strapi enum values must be identifier-like; "50-50" is not. */
const usableEnum = (options) =>
  options.every((option) => /^[A-Za-z][A-Za-z0-9_-]*$/.test(option));

const titleCase = (name) =>
  name
    .replace(/^vf[_-]/, "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const build = (file) => {
  const basename = path.basename(file, ".jinja");
  const source = read(path.join(MACROS_DIR, file));
  const macro = primaryMacro(source, basename);

  if (!macro) return null;

  const [, macroName, rawParams] = macro;
  const enums = enumsIn(source);
  const docs = docsIn(source);
  const attributes = {};
  const notes = [];

  for (const param of splitParams(rawParams)) {
    const [rawName, ...rest] = param.split("=");
    const name = rawName.trim();

    // Jinja plumbing, not content.
    if (["caller", "attrs"].includes(name)) continue;

    const field = typeOf(rest.length ? rest.join("=") : undefined);

    if (enums[name]) {
      if (usableEnum(enums[name])) {
        field.type = "enumeration";
        field.enum = enums[name];
        if (field.default && !enums[name].includes(field.default)) {
          delete field.default;
        }
      } else {
        // e.g. layout "50-50": Strapi enum values cannot start with a
        // digit, so it stays a string and the options go in the text.
        field.type = "string";
        notes.push(`${name}: one of ${enums[name].join(", ")}`);
      }
    }

    if (field.type === "json") {
      notes.push(`${name}: shape undocumented; model it by hand`);
    }

    const description = [docs[name], notes.find((n) => n.startsWith(`${name}:`))]
      .filter(Boolean)
      .join(" — ");

    attributes[name] = description ? { ...field, description } : field;
  }

  const slots = slotsIn(source);

  for (const slot of slots) {
    const name = `slot_${slot.replace(/-/g, "_")}`;

    attributes[name] = {
      type: "richtext",
      description: `Fills the macro's "${slot}" slot`,
    };
  }

  return {
    basename,
    macroName,
    slots,
    usesCaller: needsCaller(source),
    notes,
    schema: {
      collectionName: `components_vanilla_${basename.replace(/-/g, "_")}s`,
      info: {
        displayName: titleCase(basename),
        description: `Generated from ${file} — Vanilla's ${macroName}`,
        icon: "layout",
      },
      options: {},
      attributes,
    },
  };
};

const partialFor = ({ basename, macroName, schema, slots, usesCaller }) => {
  const args = Object.keys(schema.attributes)
    .filter((name) => !name.startsWith("slot_"))
    .map((name) => `  ${name}=block.${name}`)
    .join(",\n");

  const header = `{# ${basename} — generated from Vanilla's ${macroName} #}
{% from "_macros/${basename}.jinja" import ${macroName} %}
{% set block = section.data %}
`;

  if (!usesCaller) {
    return `${header}
{{ ${macroName}(
${args}
) }}
`;
  }

  // A call-block macro: invoking it plainly raises "No caller defined".
  const branches = slots
    .map(
      (slot) =>
        `  {%- if slot == "${slot}" -%}{{ block.slot_${slot.replace(
          /-/g,
          "_"
        )} | safe }}{%- endif -%}`
    )
    .join("\n");

  return `${header}
{% call(slot) ${macroName}(
${args}
) %}
${branches || "  {{ caller() }}"}
{% endcall %}
`;
};

const requested =
  flagValue("--version") || (process.env.VANILLA_VERSION || "").trim();

if (requested && write) {
  syncMacros(requested.replace(/^v/, ""));
} else if (requested) {
  console.log(`Would install vanilla-framework@${requested} first.\n`);
}

const files = fs
  .readdirSync(MACROS_DIR)
  .filter((f) => f.endsWith(".jinja"))
  .sort();

const created = [];
const skipped = [];

for (const file of files) {
  const basename = path.basename(file, ".jinja");

  if (ALREADY_EXPOSED[basename]) {
    skipped.push(`${basename} → vanilla.${ALREADY_EXPOSED[basename]}`);
    continue;
  }

  const result = build(file);

  if (!result) {
    skipped.push(`${basename} (no macro found)`);
    continue;
  }

  const slug = basename.replace(/^vf[_-]/, "");
  const componentPath = path.join(COMPONENTS_DIR, `${slug}.json`);
  const partialPath = path.join(PARTIALS_DIR, `_${slug}.html`);

  const unfinished = Object.values(result.schema.attributes).some(
    (field) => field.type === "json"
  );

  const exists = fs.existsSync(componentPath);

  created.push({ slug, result, componentPath, partialPath, unfinished, exists });

  const shouldWrite = write && (all || !unfinished) && (force || !exists);

  if (shouldWrite) {
    fs.writeFileSync(
      componentPath,
      JSON.stringify(result.schema, null, 2) + "\n"
    );
    fs.writeFileSync(partialPath, partialFor(result));
  }
}

/** Everything the CMS should now offer, whether new this run or not. */
const wanted = created
  .filter(({ unfinished }) => all || !unfinished)
  .map(({ slug }) => `vanilla.${slug}`);

/** Add anything missing to the Page's dynamic zone. */
const wireDynamicZone = () => {
  const schema = JSON.parse(fs.readFileSync(PAGE_SCHEMA, "utf8"));
  const zone = schema.attributes.sections;
  const missing = wanted.filter((name) => !zone.components.includes(name));

  if (missing.length && write) {
    zone.components.push(...missing);
    fs.writeFileSync(PAGE_SCHEMA, JSON.stringify(schema, null, 2) + "\n");
  }

  return missing;
};

/**
 * Add anything missing to COMPONENT_TEMPLATES.
 *
 * A component the website does not know about is logged and skipped, so
 * leaving this to a person means a pattern that quietly renders nothing.
 * The entry is wrapped when it would run past the line length the
 * repository lints to.
 */
const wireAllowlist = () => {
  const source = fs.readFileSync(CONTENT_PY, "utf8");
  const missing = wanted.filter((name) => !source.includes(`"${name}":`));

  if (!missing.length || !write) return missing;

  const entries = missing
    .map((name) => {
      const slug = name.replace("vanilla.", "");
      const line = `    "${name}": "_cms/components/_${slug}.html",`;

      return line.length <= 79
        ? line
        : `    "${name}": (\n        "_cms/components/_${slug}.html"\n    ),`;
    })
    .join("\n");

  const at = source.indexOf("COMPONENT_TEMPLATES");
  const close = source.indexOf("\n}", at);

  fs.writeFileSync(
    CONTENT_PY,
    source.slice(0, close) + "\n" + entries + source.slice(close)
  );

  return missing;
};

const zoneAdded = wireDynamicZone();
const allowlistAdded = wireAllowlist();

console.log(`Vanilla macros in ${path.relative(process.cwd(), MACROS_DIR)}\n`);

for (const line of skipped) console.log(`  skipped  ${line}`);

console.log("");

for (const { slug, result, unfinished, exists } of created) {
  const fields = Object.keys(result.schema.attributes);
  const held = unfinished && !all;
  const kept = exists && !force;
  const verb = held
    ? "held back"
    : kept
      ? "kept"
      : write
        ? "wrote"
        : "would write";

  console.log(`  ${verb.padEnd(11)} vanilla.${slug}`);

  if (kept && !held) continue;
  console.log(`           ${fields.length} fields: ${fields.join(", ")}`);
  for (const note of result.notes) console.log(`           ! ${note}`);
}

console.log(`\nvanilla-framework ${installedVersion()}`);

const line = (label, names) =>
  console.log(
    `  ${label.padEnd(22)} ${names.length ? names.join(", ") : "nothing"}`
  );

line(write ? "dynamic zone" : "dynamic zone would gain", zoneAdded);
line(write ? "allowlist" : "allowlist would gain", allowlistAdded);

const held = created.filter(({ unfinished }) => unfinished && !all);

if (held.length) {
  console.log(
    `\n${held.length} held back: their arrays need modelling as ` +
      `repeatable components by hand. --all writes them anyway.`
  );
}

const kept = created.filter(({ exists }) => exists).length;

if (kept && !force) {
  console.log(
    `\n${kept} already existed and were left alone, so hand-modelling ` +
      `survives. --force regenerates them.`
  );
}

if (!write) console.log("\nNothing written. Re-run with --write.");
