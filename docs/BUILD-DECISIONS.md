# Build decisions log (rulings made during the build)

Spec: docs/specs/2026-12-20-tarab-site-cms-design.md (reachable). Repo: site/ (local only, branch main, no remote). Init commit 93b2a3a by controller (git init + README + .gitignore) — Task 1 builds on it.

## Pre-flight scan

| Tasks | Produces → consumes | Finding | Ruling |
|---|---|---|---|
| T2 ↔ T3 | T3 seed image names (SEED.md) → T2 seed JSON `src` | Plan runs them in parallel but T2 needs T3's names | Run T3 before T2 (T4 in parallel with T3). Order: T1 → (T3 ∥ T4) → T2 → T5 → (T6 ∥ T7) → T8 |
| T2 ↔ T7 | zod schemas → compare() checker | Checker needs schema introspection | T2 exports a plain `schemaFields` map (file → field paths, required flags) alongside zod schemas for T7 to compare against |
| T2 ↔ T8 | getConcerts(now) → variant "stale" needs a mocked build-time now | No mechanism specified | `getConcerts()` defaults `now` to `process.env.TARAB_NOW ? new Date(TARAB_NOW) : new Date()` |
| T4 ↔ T5 | posterPath, subset font → Player/Media posters, @font-face | consistent | — |
| T5 ↔ T6 | Contact/Gallery components → T6 edits links | sequential, consistent | — |
| T6 ∥ T7 | disjoint files | parallel OK | commit only own paths; retry on index.lock |
| T1 | self-consistent (tests i18n, builds placeholders) | — | — |
| T2 | self-consistent; fixtures in tests/fixtures | — | — |
| T3 | test needs a first seed file → creates seeds before tests run | fine | — |
| T4 | test reads cmap → needs fontkit dev dep | allowed | — |
| T5 | e2e expects 11 sections with sample concert hidden | consistent with spec 7b.4 | — |
| T6 | sitemap integration | consistent | — |
| T7 | `.pages.yml` options must exist in Pages CMS docs | implementer verifies online | — |
| T8 | parity compares with D `?upcoming=0` | consistent | — |

Ruling: parallel implementers for disjoint-file task pairs (T3∥T4, T6∥T7) — the user explicitly asked for multiple agents; skill default is sequential — cost if wrong: an index.lock retry or a merge-free re-commit.

## Progress
Task 1: dispatched (BASE 93b2a3a, sonnet)
Task 1: implementer DONE_WITH_CONCERNS (67fb097) — concerns are observations (css paths → Task 5; 13MB videos in git OK; .claude-flow/.swarm untracked tool dirs → add to .gitignore in Task 2 dispatch). Review dispatched (sonnet).
Task 3: dispatched (BASE 67fb097, opus) in parallel with Task 4 (sonnet).
Task 1 review: spec ✅. Important#1 (relative hreflang/og URLs, no site/canonical) → Ruling: owned by Task 6 (plan sets astro site + seo there); carry into Task 6 dispatch — cost if wrong: one small Base.astro edit. Important#2 (uncommitted fontkit) → Ruling: not Task 1's change; it is Task 4 working in parallel (fontkit dev dep per its brief) — cost if wrong: none. Minor: site.css font paths → Task 5 makes them absolute.
Task 1: complete (commits 93b2a3a..67fb097, review clean after rulings)
Task 4: implementer DONE (f007b86). Concerns: WRfPQa6yBBQ seed poster 960x507 not 16:9 (Frame/poster CSS crops via object-fit — accept); prebuild before content shrinks subset → Ruling: Task 2 dispatch must re-run prebuild after content lands and commit the regenerated subset; live crop path untested → Task 8 runs a real build. Review dispatched (sonnet).
Task 4 review: spec ✅. Important: (a) prebuild overwrites committed seed subset when no content JSON; (b) seed posters block real maxres fetches + WRfPQa6yBBQ seed not 16:9. Entering fix round 1.
Task 4: minor (deferred): trim may over-crop dark edges (guard >30%)
Task 4: minor (deferred): offline worst case 15s x2 per ID sequential
Task 4: minor (deferred): ZWNJ/ZWJ/RLM not in BASIC set
Task 4: minor (deferred): subset-arabic CLI lacks .catch
Task 4: minor (deferred): no tests for fetchPosters crop/failure or prebuild order
Task 4: fix round 1/5 (2 addressed per implementer, re-review pending; commits f007b86..6941a42)
Task 4: fix round 1 re-review: both ADDRESSED.
Task 4: minor (deferred): smaller fetched posters re-downloaded every online build
Task 4: complete (commits 67fb097..6941a42, review clean)
Task 3: implementer DONE_WITH_CONCERNS (5b34895). Concerns: eager glob ships ~12MB originals in dist (deploy size only) → minor (deferred) for final review; type-check gap (TS7 vs astro check, missing @types/node) → Ruling: Task 2 adds @types/node; extra exports blurDataUrlFromFile/uploadPath accepted. Review dispatched (sonnet). Task 2 dispatched in parallel (BASE 5b34895, opus).
Task 3 review: approved, no Critical/Important.
Task 3: Ruling: focal point loses to D per-slot object-position (site.css 234,372,458,485,661) → Task 5 rewrites those rules as var(--pos, <D value>) and Frame sets --pos only when focus is given — carry into Task 5 dispatch.
Task 3: minor (deferred): upload path case-sensitivity (macOS vs Linux CI)
Task 3: minor (deferred): blur cache stale in dev on same-name replace
Task 3: minor (deferred): uploadPath depends on cwd
Task 3: minor (deferred): eager glob emits ~12MB originals to dist
Task 3: complete (commits 6941a42..5b34895, review clean)
Task 2: implementer DONE (055d871). Concerns: sections.json at home/ (spec) OK; sample flag dropped, venue T OK; ui.screenReader group → Task 7 compare must handle (carry); prebuild upgraded 6 posters but implementer reverted → Ruling: Task 5 runs prebuild online and commits upgraded posters; new ANBI/privacy copy needs proofreading → tell user later. Review dispatched (sonnet).
Task 2 review: spec ✅ except SEED.md missing og-choir-red-stage.jpg (minor). Important: schemas strip unknown keys silently (no .strict()). Fix round 1 includes the Important + cheap user-facing minors (NL accent empty → render without <em> instead of failing; SEED.md row; youtube tests for short forms).
Task 2: minor (deferred): future year-only concert always lands in Past (D behaviour)
Task 2: minor (deferred): parseYouTubeId accepts any host with ?v=
Task 2: fix round 1/5 (4 addressed per implementer; commits 055d871..7047c6f) — re-review dispatched. Task 5 dispatched in parallel (BASE 7047c6f, opus). Note for Task 5: use headlineHtml(h, locale).
Task 2: fix round 1 re-review: all 4 ADDRESSED, no new breakage.
Task 2: minor (deferred): Astro shows '****' path for root-level unknown keys
Task 2: complete (commits 5b34895..7047c6f, review clean)
Task 7: dispatched early (BASE 7047c6f, sonnet) in parallel with Task 5 — disjoint files; Ruling: T7 depends only on T2 — cost if wrong: small rebase-free re-commit.
Task 7: implementer DONE_WITH_CONCERNS (39306c3). Concerns: .pages.yml at site/ root (deploy repo = site/, OK); view columns/filename template + list wording unverified in live app → Ruling: verify during deployment session with the real Pages CMS (deferred, not blocking); poster git checkout in shared tree → warned Task 5. Review dispatched.
Task 7 review: spec ✅. Important: (1) compare() ignores required flags; (2) concert optional photo has required inner fields → may block saving concerts without photo. Fix round 1 (+ minor: drop 'Example: on' on switches).
Task 7: minor (deferred): jargon test doesn't scan pattern messages/option labels
Task 7: deferred live checks (deployment session): filename placeholders, dotted paths in view primary/sort/search, optional-object required behaviour, year-only date picking
Task 7: fix round 1/5 (3 addressed per implementer; 39306c3..79d28c3) — re-review dispatched.
Observation: some test run rewrites src/assets/video-posters (network fetch from a test?) → final review item: tests must not write into src/assets.
Task 7: fix round 1 re-review: 3 ADDRESSED, no new breakage.
Task 7: minor (deferred): photo field block duplicated inline after anchor split
Task 7: complete (commits 7047c6f..79d28c3, review clean)
Task 5: implementer DONE_WITH_CONCERNS (dcf9dae..7635d69, 4 commits). Concerns → Rulings: gallery <7 fallback = spec gap, fix; cancelled/postponed need visible label (EN/NL from ui) — fix; partner url → link the name, logo field has no place in D → remove logo from schema+CMS (tell user) — cost: re-add later for a partners page; ney loop gets the same 'loop' switch as hero/who — fix; navItems 5th arg accepted; preview --ignore-lock accepted; phone weight → Task 8 measures with compression; gallery/anbi/privacy 404 until Task 6. Review dispatched (opus).
Task 5 review: spec ✅. Important: javascript: URLs pass z.url() for socials/youtubeChannel. Fix round 1 = Important + ruled concerns (gallery <7 fallback, cancelled/postponed label, partner name link + drop logo field, ney loop switch) + cheap minors (t() trims whitespace NL, pruneStaleConcerts to src/lib with unit test incl. Amsterdam boundary, empty video lists hide their block, restore hero image preload).
Task 5: minor (deferred): unused ui.tickets in #tarab-data
Task 5: minor (deferred): work list tabindex adds desktop tab stop
Task 5: minor (deferred): Lang.astro global CSS outside site.css
Task 5: minor (deferred): ?upcoming=0/?static debug switches live in production
Task 5: fix round 1/5 (9 addressed per implementer; 7635d69..558963a) — re-review dispatched. Implementer calls: hero skips cancelled; nav keeps Next if only cancelled; empty taqasim hides whole block; otherProfiles empty lines → Task 6 skips.
Task 6: dispatched (BASE 558963a, sonnet) in parallel with Task 5 re-review (read-only).
Task 5: fix round 1 re-review: 9 ADDRESSED.
Task 5: minor (deferred): hero preload names AVIF only
Task 5: minor (deferred): gallery fallback CSS (:nth-last-child(odd) on phone) visually unverified → Task 8 variant screenshot
Task 5: complete (commits 79d28c3..558963a, review clean)
Task 6: implementer DONE (6d1bb02). Concerns accepted: og in og.ts; trailingSlash always (Cloudflare handles); ANBI/Privacy placeholders → tell user; 404 copy not CMS-editable (OK); og .jpeg. Review dispatched.
Task 6 review: spec ✅ w/ caveats. Important: (1) rich-text body <img> from uploads emitted with unresolved src → broken; (2) sitemap still generated with PUBLIC_NOINDEX. Fix round 1 + cheap minors (rel dead code, '..' in UPLOAD_SRC, offers only for upcoming, per-page descriptions).
Task 6: minor (deferred): Event lacks price/endDate/location fallback for Google rich results
Task 6: fix round 1/5 (6 addressed per implementer; 6d1bb02..deb143e) — re-review dispatched. Body-image permanent e2e → Ruling: Task 8 adds a build variant with an uploads image in privacy body.
Task 8: dispatched (BASE deb143e, opus) in parallel with Task 6 re-review (read-only).
Task 6: fix round 1 re-review: 6 ADDRESSED.
Task 6: minor (deferred): withUploadImages regex-parses attributes (relies on sanitize-html double quotes)
Task 6: minor (deferred): thin page descriptions
Task 6: complete (commits 558963a..deb143e, review clean)
Task 8: implementer DONE (034a5bb). Numbers: phone 1.86MB gz / 2.06MB raw, CLS 0.0012, axe 0, parity ±0.3% except choir (expected). Concerns: 140KB headroom (hero video 75%); e2e rewrites tracked parity files → dirty tree (fix candidate). Review dispatched.
Task 8 review: spec ✅. Important: (1) phone weight/CLS measured at DPR1 desktop UA — must use DPR3 isMobile; (2) e2e rewrites tracked parity artefacts every run. Fix round 1 (+ bad-date stderr regex).
Task 8: minor (deferred): variant reuse stamp keyed on ppid; few-photos fixed timeout; cls() observer leak; encodedDataLength excludes headers; parity serves parent dir
Task 8: fix round 1/5 (3 addressed per implementer; 034a5bb..d1cb0b8; DPR3 phone 1.91MB gz) — re-review + final whole-branch review dispatched in parallel.
Task 8: fix round 1 re-review: 3 ADDRESSED.
Task 8: minor (deferred): DPR3 phone budget margin ~86KB (hero clip 72%)
Task 8: complete (commits deb143e..d1cb0b8, review clean)
Final review (opus): verdict yes-with-fixes. Critical: CMS save of ui.json drops screenReader → build breaks. Important: build-only failures invisible to editor (EN gold word, exact-day no date, YouTube field unpatterned, media sub-folders); /live/ YouTube mismatch in fetch-posters; Node not pinned.
Ruling: screenReader moves to src/content/a11y.json outside the CMS; add a CMS-save simulation test over every content file — why: Pages CMS strips undescribed keys and empty values — cost if wrong: none (a11y strings stay developer-managed).
Ruling: missing/absent English gold word → render plain headline + build warning instead of failing (deviates from spec §7 "validation error") — why: a non-technical editor's normal headline edit must not freeze the site — cost if wrong: a headline may lose its gold word until someone notices.
Ruling: concert with precision "day" and empty date → treated as "unknown" precision (shown under "Also") + CMS hint — why: never block on a forgotten date — cost: a concert may show without a date.
Ruling: CMS YouTube field gets a pattern matching parseYouTubeId's accepted forms; fetch-posters and youtube.ts share one regex module — cost if wrong: an unusual valid link form rejected in the form (editor sees why).
Ruling: uploads/** sub-folders accepted (recursive glob + schema); EDITOR-GUIDE adds "don't delete or move photos that are in use"; deploy-failure notifications to the site manager are a deployment-session item — cost: a deleted photo still freezes updates until fixed.
Ruling: pin Node via .node-version (22.22.0) + engines; EDITOR-GUIDE timing "a few minutes"; sign-in wording kept (controller verified app.pagescms.org/sign-in shows Google + email on 20 Dec); zero orchestra photos / zero partners hide their blocks; filename template keeps creation date with a comment.
Final fix wave dispatched (opus, BASE d1cb0b8).
Final fix wave: DONE (d880ab4); 285 unit, 59 e2e green. Scoped re-review dispatched.
Final fix wave re-review: 7 ADDRESSED, no new breakage. Residual Important: optional concert photo with src but empty alt.en → build fails.
Ruling: fix the residual (load-bearing: a normal editor slip freezes the site) with one tiny targeted fix — optional concert photo's empty English description falls back to the concert title; also align the CMS email pattern with z.email(). Verified by controller with npm test + build — cost if wrong: alt text may duplicate the concert title.
Ruling: parked — Lang.astro unused `ui` prop; guide "after 5 minutes" vs "a few minutes" wording → change to "after 15 minutes" in the same fix.
Residual fix: 6584bc2 verified by controller (301 unit, build green, behaviour e2e 10/10 per fixer).
Final review: complete (93b2a3a..6584bc2).
