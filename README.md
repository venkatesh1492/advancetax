# Advance Tax Studio

Advance tax calculator for **S V T V P & Associates LLP**. It covers the Income-tax Act, 2025 and Finance Act, 2026, starting with Tax Year 2026-27.

- Entity-wise rates: individual, HUF, AOP/BOI, firm/LLP, domestic and foreign company, co-operative society, local authority.
- New vs old regime comparison, surcharge with marginal relief, rebate, MAT/AMT, and set-off of losses.
- Instalment schedule with interest u/s 424 and 425.
- Bulk computation from Excel templates.
- Client PDFs, saved client versions and an activity log.
- Every rate is editable in **Settings → Tax rates & rules**.

The app is a static website: plain HTML, CSS and JavaScript with no server or database. All client data stays in the browser of the PC using it.

## Repository layout

| Path | What it is |
|---|---|
| `site/` | **The website. This is the only folder that gets published.** |
| `site/js/engine.js` | Tax engine: every rate, limit and date lives in its `DEFAULTS` |
| `site/js/app.js`, `bulk.js`, `pdf.js`, `store.js` | Screens, bulk upload, PDF report, storage |
| `site/vendor/` | jsPDF, jsPDF-AutoTable, ExcelJS, JSZip (bundled; no CDN needed) |
| `site/sw.js`, `manifest.webmanifest` | Offline use and "Install as app" in Edge / Chrome |
| `tests/engine.test.js` | 39 worked test cases (`node tests/engine.test.js`) |
| `desktop/` | Optional Windows `.exe` wrapper (Go) that serves `site/` locally |
| `icon/` | Icon source and the script that builds the Windows icon resource |
| `netlify.toml` | Tells Netlify to publish `site/` |
| `vercel.json`, `.vercelignore` | Tell Vercel to publish `site/` only (no build) |
| `.github/workflows/` | Tests on every push; optional GitHub Pages deploy; optional `.exe` build |

## Put it on GitHub

1. On github.com, create a new repository, e.g. `advance-tax-studio`. **Private** is recommended (see the GitHub Pages note below).
2. Upload: choose **Add file → Upload files**, drag in the **contents** of this folder (including the hidden `.github` folder and `.gitignore`), then commit.
   With Git instead:
   ```
   git init
   git add .
   git commit -m "Advance Tax Studio"
   git branch -M main
   git remote add origin https://github.com/<your-account>/advance-tax-studio.git
   git push -u origin main
   ```
   Note: the browser upload sometimes skips hidden folders such as `.github`. If the **Actions** tab shows no workflows, upload that folder separately, or use Git or GitHub Desktop.

## Host it at advancetax.svtvp.in

### Option A: Netlify linked to GitHub (recommended; works with a private repository)

1. Netlify → **Add new project → Import an existing project → GitHub** → pick the repository.
   Netlify reads `netlify.toml` and publishes `site/`; leave the build command empty.
2. Project → **Domain management → Add a domain** → `advancetax.svtvp.in`.
   If Netlify asks for ownership verification, add the TXT record it shows in GoDaddy.
3. GoDaddy (svtvp.in → DNS):
   - **CNAME** `advancetax` → `<project-name>.netlify.app` (bare hostname, no `https://`, no `/`).
   - No A record for `advancetax`.
   - Do **not** move the name servers to Netlify: that would move email, the main site and `app.svtvp.in` as well.
4. HTTPS is issued automatically. From then on, **every commit to `main` goes live within about a minute.**

If you already have a drag-and-drop project on Netlify for this domain, either link that project to the repository (Project configuration → Build & deploy → Link repository), or remove the domain from the old project before adding it to the new one.

### Option A2: Vercel linked to GitHub

1. Vercel → **Add New → Project** → import `venkatesh1492/advancetax`.
2. Leave **Root Directory** as the repository root (`./`), not `desktop`. `vercel.json` sets *Framework: Other*, no build command and output directory `site`. `.vercelignore` keeps the Go desktop code out, so Vercel does not try to build it.
3. Project → **Settings → Domains** → add `advancetax.svtvp.in`. Then, in GoDaddy, set the `advancetax` CNAME to the value Vercel shows, replacing the Netlify value. Use only one host for the domain.

### Option B: GitHub Pages

1. GitHub Pages is free only for **public** repositories; private repositories need a paid GitHub plan. The code contains no secrets, but a public repository shows the firm's name and address to anyone.
2. Repository **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → Variables → New variable**: `DEPLOY_PAGES` = `true`.
4. Push to `main` (or run **Deploy site to GitHub Pages** from the Actions tab).
5. **Settings → Pages → Custom domain**: `advancetax.svtvp.in`, then tick **Enforce HTTPS** once it is available.
6. GoDaddy: **CNAME** `advancetax` → `<your-account>.github.io`.

Security headers in `site/_headers` apply on Netlify and Cloudflare Pages. GitHub Pages ignores them; the app still works there.

## Releasing an update

1. Edit files under `site/`.
2. Run `node tests/engine.test.js` and check it prints `FAILURES 0`. GitHub also runs this on every push (Actions → *Tax engine tests*).
3. In `site/sw.js`, change `VERSION` (e.g. to today's date and time) so installed copies refresh their offline cache.
4. Commit and push.

When a new Finance Act changes rates, edit `DEFAULTS` in `site/js/engine.js`, update the expected figures in `tests/engine.test.js`, and release as above. Users can also override rates for themselves in Settings without a code change.

## Windows .exe (optional)

The website is the main way to use the app. To also build the desktop version:

- **On GitHub:** Actions → **Build Windows desktop app** → **Run workflow**, then download the .exe from the run's Artifacts.
- **On a PC with Go 1.24+:** run `desktop/build.ps1` (PowerShell) or `desktop/build.sh`. The output goes to `dist/`.

The .exe is not code-signed, so Windows Smart App Control can block it. Signing needs a code-signing certificate in the firm's name.

## Data and privacy

- Clients, versions, settings and the activity log are kept in each browser's local storage (the .exe keeps them in `%AppData%\SVTVP Advance Tax`). Nothing is sent to the hosting server.
- Each PC has its own data. Move data between PCs with **Settings → Data & backup → Export / Import backup**.
- Clearing the browser's site data erases it, so export backups regularly.
- `robots.txt` and a `noindex` tag keep the site out of search engines. The site has no login, so anyone with the link can open the app, but they see only their own empty copy, never your data.

## Basis of the computation

Rates follow Finance Act, 2026 for Tax Year 2026-27:
- Slab, surcharge and cess rates unchanged.
- MAT at 14% and a final tax.
- Unexplained income under s. 195 at 30% plus a 25% surcharge.
- 25% company rate where Tax Year 2024-25 turnover is up to ₹400 crore.

Advance tax provisions: ss. 403–408. Interest: ss. 424–425. Presumptive income: s. 58. Section numbers are those of the Income-tax Act, 2025.
