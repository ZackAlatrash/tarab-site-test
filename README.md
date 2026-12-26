# TARAB Arts website

Static site built with Astro. English at `/`, Dutch at `/nl/`. One non-technical editor changes the content through [Pages CMS](https://pagescms.org) (hosted); the code stays untouched.

## Run, build, test

Node 22.22.0 or newer (pinned in `.node-version`, which most version managers read; set `NODE_VERSION` in Cloudflare too; `package.json` `engines` says the same).

```sh
npm install
npm run dev        # local site with live reload
npm run build      # prebuild (video posters, Arabic font subset) + astro build -> dist/
npm test           # vitest unit tests (tests/unit)
npm run e2e        # Playwright browser tests (tests/e2e)
```

## How content works

- All text and photo references live in JSON files under `src/content/`. Components never hold copy.
- `src/lib/schemas.ts` holds one strict zod schema per file (`contentFiles`). A bad save (missing date, non-YouTube link, wrong key) fails the build with a plain-English message, so the live site stays as it was.
- Photos are `{ src: 'uploads/<file>', alt, caption?, credit?, focus? }` (sub-folders allowed: `uploads/<folder>/<file>`). Files live in `src/assets/uploads/`; the site makes the sizes and formats at build time.
- Forgiving on purpose, so a normal edit never stops the site: an English gold word that is not in its headline shows the headline without gold (the build prints a warning naming the file); a concert without a date is listed under "Also" (as "Date not known").
- Translatable text is `{ en, nl }`. An empty `nl` falls back to English.

| File | What it is |
|---|---|
| `concerts/*.json` | One file per concert (`visible` hides it) |
| `videos.json` | Films, choir performances, Maestro videos |
| `gallery.json`, `partners.json`, `quotes.json` | Lists |
| `home/*.json` | One file per homepage section; `home/sections.json` has the show/hide switches |
| `pages/anbi.json`, `pages/privacy.json` | Text pages (HTML from the rich-text editor) |
| `settings.json` | Contact details, social links, search and share text |
| `ui.json` | Buttons and labels |
| `a11y.json` | Strings read aloud by screen readers. Deliberately **not** in the CMS (developer-only, `developerFiles` in `schemas.ts`) |

## The CMS: `.pages.yml`

`.pages.yml` (repository root) defines the editing forms. Rules:

- Use only fields and options documented at <https://pagescms.org/docs/configuration/fields/>.
- Translatable text is `type: object` with sub-fields `en` (label "English") and `nl` (label "Nederlands").
- Every field has a plain-English `label` and a short `description` with an example. No technical words (the test checks this).
- Media: `src/assets/uploads` is written into content as `uploads/<file>`; JPG/PNG/WebP up to 15 MB, names made URL-safe.

`scripts/check-cms-config.mjs` exports `compare(pagesYml, schemaFields)`. It lists fields the CMS has but the schema doesn't, and required schema fields the CMS lacks. `tests/unit/cms-config.test.ts` runs it.

A Pages CMS save keeps only the fields `.pages.yml` describes and drops empty values (`""`, `null`, `[]`, `{}`). `tests/unit/cms-save.test.ts` simulates that save for every content file and checks the result still passes its schema. So a field the build needs must be in the form, and anything developer-only goes in its own file outside the CMS (like `a11y.json`).

### Adding a field

1. Add it to the zod schema in `src/lib/schemas.ts` (optional or with a default unless old content already has it).
2. Add it to the seed JSON in `src/content/`, and use it in the component.
3. Add the matching entry to `.pages.yml` with `label` and `description`.
4. Run `npm test`. The `cms-config` test fails if the schema and `.pages.yml` disagree; the `cms-save` test fails if a CMS save of the seed content would break the build.

New sections or layouts are code changes, not CMS changes.

## Nightly rebuild

`.github/workflows/nightly-rebuild.yml` calls a deploy hook every night at 02:00 UTC so "next concert" becomes "past concert" without anyone saving. It does nothing until the repository secret `CLOUDFLARE_DEPLOY_HOOK` is set (it prints a notice and succeeds). The hook URL comes from Cloudflare: Workers & Pages → tarab-site → Settings → Builds → Deploy Hooks (branch `main`).

## Hosting

Cloudflare Workers (static assets only, no server code), on tarabarts.nl. `wrangler.jsonc` tells Workers to serve `dist/` and answer unknown addresses with `dist/404.html`. Cloudflare builds on every push to `main` (each CMS save is a push): build command `npm run build`, deploy command `npx wrangler deploy`.
