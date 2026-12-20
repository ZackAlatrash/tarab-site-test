/**
 * Keeps `.pages.yml` (the editing forms) and the content model (`src/lib/schemas.ts`) in step.
 *
 *   compare(pagesYml, schemaFields) -> string[]   (empty = everything matches)
 *
 * `pagesYml` is the parsed `.pages.yml`; `schemaFields` is the export of `src/lib/schemas.ts`
 * (per content file: `{ path, required }[]` in dot paths, `[]` for list items).
 *
 * It reports:
 *  - a field in the CMS that the schema does not know (the build would refuse the saved file),
 *  - a required schema field the CMS does not offer (the editor could never fill it in),
 *  - a content file the CMS does not edit at all (when it has required fields),
 *  - a leaf whose `required: true` differs from the schema (fields inside an optional object are
 *    exempt: they must NOT be required, since the whole object may be left out).
 *
 * `screenReader.*` (the `ui.json` strings read aloud by screen readers) is deliberately kept out of
 * the CMS, so it is skipped on both sides. Those strings change only with the design.
 */

const SKIPPED = /^screenReader(\.|$)/;
const CONTENT_ROOT = 'src/content/';

/** Walk CMS fields into the same dot paths `schemaFields` uses, remembering each field's `required`. */
function cmsPaths(fields = [], prefix = '', out = new Map()) {
  for (const f of fields) {
    const path = prefix ? `${prefix}.${f.name}` : f.name;
    out.set(path, f.required === true);
    if (f.type === 'object' && Array.isArray(f.fields)) cmsPaths(f.fields, f.list ? `${path}[]` : path, out);
  }
  return out;
}

/**
 * Is this schema leaf really required of the editor? The schema flag is local ("required when its
 * parent exists"), so walk up: a field inside an OPTIONAL object (e.g. the photo of a concert without
 * one) is exempt, because the whole object may be absent. Items of a list are not exempt: once an
 * item is added its required fields must be filled.
 */
function effectivelyRequired(path, byPath) {
  if (!byPath.get(path)) return false;
  for (let i = 0; i < path.length; i++) {
    if (path[i] === '.' && byPath.get(path.slice(0, i)) === false) return false;
  }
  return true;
}

/** Every file/collection entry in the sidebar (groups are flattened), keyed by schema file name. */
function cmsEntries(items = [], map = new Map()) {
  for (const e of items) {
    if (e.type === 'group') cmsEntries(e.items, map);
    else if (typeof e.path === 'string' && e.path.startsWith(CONTENT_ROOT)) {
      const rel = e.path.slice(CONTENT_ROOT.length);
      map.set(e.type === 'collection' ? `${rel}/*.json` : rel, e);
    }
  }
  return map;
}

export function compare(pagesYml, zodSchemas) {
  const problems = [];
  const entries = cmsEntries(pagesYml?.content);

  for (const [file, fields] of Object.entries(zodSchemas)) {
    const entry = entries.get(file);
    const known = new Set(fields.map((f) => f.path));
    const required = fields.filter((f) => f.required && !SKIPPED.test(f.path));
    if (!entry) {
      if (required.length) problems.push(`${file}: not editable in the CMS (no entry for it in .pages.yml)`);
      continue;
    }
    const have = cmsPaths(entry.fields);
    const byPath = new Map(fields.map((f) => [f.path, f.required]));
    for (const p of have.keys()) if (!known.has(p) && !SKIPPED.test(p)) problems.push(`${file}: "${p}" is in the CMS but not in the schema`);
    for (const f of required) if (!have.has(f.path)) problems.push(`${file}: required field "${f.path}" is missing from the CMS`);
    // Leaves only (objects and lists of objects are containers): the CMS "required" must match the schema.
    const isLeaf = (p) => !fields.some((o) => o.path.startsWith(`${p}.`) || o.path.startsWith(`${p}[]`));
    for (const f of fields) {
      if (SKIPPED.test(f.path) || !have.has(f.path) || !isLeaf(f.path)) continue;
      const need = effectivelyRequired(f.path, byPath);
      if (need && !have.get(f.path)) problems.push(`${file}: "${f.path}" must be marked required in the CMS (the build needs it)`);
      if (!need && have.get(f.path)) problems.push(`${file}: "${f.path}" is marked required in the CMS but the build treats it as optional`);
    }
  }

  for (const file of entries.keys()) {
    if (!(file in zodSchemas)) problems.push(`${file}: edited in the CMS but has no schema`);
  }
  return problems;
}
