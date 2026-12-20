# Deployment checklist

Nothing below has been done yet. The site has been built and tested locally only.

## Decide first
- Who owns the GitHub repository (the user, the friend, or a TARAB organisation).
- Which Cloudflare account hosts the site, and who gets build-failure emails (the site manager).
- The friend's email address for the Pages CMS invite.
- How tarabarts.com gets pointed at Cloudflare Pages (who controls the domain's DNS).

## Set up
1. Push this repository to GitHub (private is fine).
2. Cloudflare Pages: connect the repo; build command `npm run build`; output `dist`; Node from `.node-version` (22.22.0).
3. Preview builds (`*.pages.dev`) should set `PUBLIC_NOINDEX=1`; production must not.
4. Create a deploy hook; add it as the `CLOUDFLARE_DEPLOY_HOOK` secret so `.github/workflows/nightly-rebuild.yml` moves past concerts each night.
5. Turn on Cloudflare deploy-failure notifications to the site manager (the editor does not see build errors).
6. Pages CMS (app.pagescms.org): sign in with GitHub as the repo owner, open the repo, invite the friend by email.
7. Point tarabarts.com at the Pages project.

## Check live in Pages CMS before handing over
- Concert file names are created as expected (the date in the name is the creation date, not the concert date).
- List columns, sorting and search work with the dotted field paths in `.pages.yml`.
- An optional concert photo can be left empty without the form demanding its inner fields.
- Picking a year-only or month-only concert date works.
- The YouTube link and email patterns are applied in the form.
- A test save of every sidebar screen, including "Buttons and labels", followed by a successful build.
- Whether Pages CMS removes `false` values on save (booleans have defaults, so this should be harmless).

## Content still to supply
- ANBI page: real RSIN, KvK number, board members and policy text (placeholders say "[to be supplied]").
- Privacy page: proofread the EN and NL text.
- "Meet the singers" stays hidden until the singers agree to be shown.
- A real upcoming concert (the sample one is switched off).

## Known limits
- Phone first load is about 1.91 MB against a 2 MB budget; the hero video is about 72% of it.
- Deleting or moving a photo that is still used on the site stops updates until it is put back or replaced.
