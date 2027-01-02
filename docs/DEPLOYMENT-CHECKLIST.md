# Deployment checklist

## Decided (26 Dec 2026)
- Domain: **tarabarts.nl**, registered at GoDaddy in the friend's account. Nameservers moved to Cloudflare (finley / martha.ns.cloudflare.com); the .nl registry shows them.
- The old tarabarts.com expired and was re-registered by someone else in Nov 2026. Nothing on the site may point to it; the contact address is set in the CMS under Settings (and written out in the Privacy and ANBI texts).
- Hosting: the friend's Cloudflare account, free plan. Cloudflare no longer offers new Pages projects, so the site runs on **Workers** (static files only, see `wrangler.jsonc`).
- Code: stays in the user's GitHub account. The friend edits through Pages CMS by email invite and needs no GitHub account.

## Set up
1. Workers & Pages → Create → import the GitHub repository (only this repository). Build command `npm run build`; deploy command `npx wrangler deploy`; preview builds off.
2. Build variables: `NODE_VERSION` = `22.22.0`. Until launch also `PUBLIC_NOINDEX` = `1` (keeps search engines away); remove it at launch and redeploy.
3. Custom domain: add tarabarts.nl and www.tarabarts.nl to the Worker once the domain shows Active.
4. Optional, not in use: Email Routing for info@tarabarts.nl → the friend's inbox (he confirms the link Cloudflare emails him); let Cloudflare add the MX records.
5. Deploy hook: Worker → Settings → Builds → Deploy Hooks, branch `main`; add the URL as the `CLOUDFLARE_DEPLOY_HOOK` repository secret so `.github/workflows/nightly-rebuild.yml` moves past concerts each night.
6. Build-failure notifications to the friend (and the user if wanted); the editor does not see build errors in the CMS.
7. Pages CMS (app.pagescms.org): open the repository, invite the friend by email.
8. Optional after launch: turn off the `workers.dev` address so the site only answers on tarabarts.nl.

## Checked live in Pages CMS (21 Dec 2026, private test repo)
- Saving Settings, Videos and Buttons and labels keeps hidden fields and only drops empty Dutch boxes; the site builds from the saved files.
- A new concert with only a name saves without asking for photo details; its file name uses the creation date; the site builds with it.
- Deleting a concert works; single screens offer no delete.
- List columns, sorting, search and folded list names work with the dotted field paths.
- Still worth a look with the friend: the YouTube link, phone and email checks in the form.

## Content still to supply
- ANBI page: real RSIN, KvK number, board members and policy text (placeholders say "[to be supplied]"). The page is hidden until then: Pages → ANBI information → Visible on the website.
- Privacy page: proofread the EN and NL text.
- "Meet the singers" stays hidden until the singers agree to be shown.
- A real upcoming concert (the sample one is switched off).

## Known limits
- Phone first load is about 1.91 MB against a 2 MB budget; the hero video is about 72% of it.
- Deleting or moving a photo that is still used on the site stops updates until it is put back or replaced.
