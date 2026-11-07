<div align="center">

# Job Radar

**Tech jobs and internships. Requirements first. Inside Telegram.**

[Web demo](https://jobradar-europe.agatt0.chatgpt.site/) · [Open in Telegram](https://t.me/euworkfinderbot) · [На русском](README.ru.md)

<table>
  <tr>
    <td align="center"><img src="docs/icons/javascript.svg" width="44" height="44" alt="Yellow JavaScript icon"><br><strong>JavaScript</strong><br><sub>ES modules</sub></td>
    <td align="center"><img src="docs/icons/nodejs.svg" width="44" height="44" alt="Node.js icon"><br><strong>Node.js</strong><br><sub>24+</sub></td>
    <td align="center"><img src="docs/icons/supabase.svg" width="44" height="44" alt="Supabase icon"><br><strong>Supabase</strong><br><sub>Edge Functions</sub></td>
    <td align="center"><img src="docs/icons/postgresql.svg" width="44" height="44" alt="PostgreSQL icon"><br><strong>PostgreSQL</strong><br><sub>Cloud storage</sub></td>
  </tr>
</table>

</div>

Job Radar brings English-language tech vacancies into a Telegram bot and Mini App, with a Russian/English interface. It helps compare the actual requirements before opening an application page: skills, experience, education, location restrictions and working arrangements.

**AI-assisted development:** Product requirements, UX decisions and iteration direction by [akoox](https://github.com/akoox). The implementation, automated tests and deployment setup were generated primarily by OpenAI Codex under my guidance. My contribution focused on defining the product, trying the interface, evaluating the experience and requesting changes.

## A look inside

<div align="center">
  <img src="docs/screenshots/catalog-en.jpg" alt="English desktop job catalog with company logos, technology icons and collapsible navigation" width="1280">
</div>

<details>
<summary>Career profile and country exclusions</summary>

<img src="docs/screenshots/profile-en.jpg" alt="English career profile with skills and job preferences" width="1280">

<img src="docs/screenshots/country-exclusions-en.jpg" alt="English country exclusion filter" width="560">

</details>

Screenshots show the English interface. Original-resolution images are included in this repository; vacancies and counts change as sources refresh.

## What it does

| Feature | How it works |
| --- | --- |
| Requirements-first reading | Required and preferred qualifications, responsibilities and the full original description stay accessible inside Telegram. |
| Tech roles and internships | Software, ML/AI, data, cybersecurity, cloud/DevOps, C#/.NET, mobile, QA and other technical fields; part-time roles have a separate filter. |
| Search and filters | Keywords, technologies, seniority, employment, work mode, country, multiple country exclusions, date and sorting. |
| Private career profile | Target role, skills, primary technology, location and preparation preferences; cloud sync for verified Telegram accounts, local drafts for browser visitors. |
| Preparation guidance | An approximate 1–100 entry-barrier score and a skills/project/interview preparation range based on starting level and weekly hours. |
| Saved roles and alerts | Saved listing snapshots and opt-in Telegram notifications using current search preferences. |
| RU/EN interface | English source listings with on-demand, quota-limited Russian translation through MyMemory in the cloud version. |
| Recognizable companies and skills | Bundled company marks, technology icons, dark/light themes and responsive navigation. |

The current configuration contains **45 feeds** and recognizes **68 countries**. Coverage is bounded: a supported country does not guarantee available listings there.

## Stack and architecture

| Layer | Technology |
| --- | --- |
| Mini App | HTML, CSS, vanilla JavaScript modules, Telegram WebApp SDK |
| Bot and local API | Node.js 24+, built-in HTTP server, Telegram Bot API |
| Local persistence | Built-in `node:sqlite` |
| Cloud backend | Supabase Edge Functions (Deno), PostgreSQL, Cron and Vault |
| Language detection / text | `franc-min`, `he` |
| Tests | Built-in `node:test`; 65 automated tests in the release snapshot |
| Live frontend hosting | Sites; the build produces static files for HTTPS hosting |

```mermaid
flowchart LR
    F[Public job feeds] --> I[Scheduled import and classification]
    I --> D[(PostgreSQL / cache)]
    T[Telegram bot and Mini App] --> E[Edge API]
    E --> D
    E --> V[Telegram signature verification]
    V --> P[(Private profiles and saved jobs)]
    C[Scheduled alert worker] --> D
    C --> B[Telegram messages]
```

The deployed bot uses a webhook and scheduled cloud workers, so it can run while my computer is off. The repository also includes a standalone Node.js polling mode with SQLite for local development.

The preparation score uses explicit heuristics. There is no LLM-based matching or trained hiring model in this version.

## Run locally

Use **Node.js 24+**, **pnpm 11.25.0** and a **separate test bot** from [BotFather](https://t.me/BotFather). Using a production token with an existing webhook will conflict with polling mode.

```sh
git clone https://github.com/akoox/jobradar.git
cd jobradar
pnpm install --frozen-lockfile
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env` for the last command. If pnpm is missing, install it with `npm install --global pnpm@11.25.0`.

Set `TELEGRAM_BOT_TOKEN` in your local `.env`. Leave `STORAGE_BACKEND=sqlite` for development, then run:

```sh
pnpm start
```

The local catalog is served at `http://127.0.0.1:8765/`. Send `/start` to your test bot to use chat commands. Telegram Mini App features involving a private account need an externally reachable **HTTPS** `MINI_APP_URL`; localhost alone is a browser preview.

### Check the project

```sh
pnpm test
pnpm run check:sources
```

Tests use local fixtures and do not need a Telegram token or a live Supabase project. The source check makes real network requests and reports provider availability.

### Build the static frontend

Point the build at **your own deployed backend**:

```sh
MINI_API_URL=https://YOUR_PROJECT_REF.supabase.co/functions/v1/jobradar/ pnpm run build:miniapp
```

PowerShell:

```powershell
$env:MINI_API_URL='https://YOUR_PROJECT_REF.supabase.co/functions/v1/jobradar/'
pnpm run build:miniapp
```

Publish the generated `cloud-miniapp/` directory to an HTTPS static host. See [deployment notes](cloud/README.md) for cloud configuration; cloning the repository does not provision cloud infrastructure.

## Sources and limits

Adapters cover Remotive, Arbeitnow, Greenhouse, Lever, Ashby, Himalayas, Jobicy, Remote OK and selected public employer careers systems. Employer configuration is in [`config/companies.json`](config/companies.json).

- LinkedIn and Glassdoor are supplementary external search links; their vacancies are **not automatically imported**. An optional authorized JSON feed can supply additional listings.
- Sources generally refresh every six hours; Himalayas refreshes daily. Failed feeds retain cache for up to 48 hours, then expire from the active catalog.
- Jobs may close between refreshes. A saved role is a snapshot, not confirmation that an opening remains active.
- Company prestige is a curated, subjective tier. Preparation scores are approximate and are **not offer probabilities**; degrees and required professional experience remain separate prerequisites.
- The cloud translation allowance is shared and limited. Long listings may have a clearly labelled partial translation. The local Node.js API serves originals.
- Excluding a country hides any listing explicitly naming it, including multi-location roles. Worldwide roles without an explicitly excluded country remain.
- Job text and trademarks belong to their respective owners. Source terms and attribution requirements still apply.

## Repository map

```text
miniapp/     Interface, profile, filters and bundled icon assets
src/         Bot logic, providers, classification, auth and storage
cloud/       Edge entry point, API, SQL schema and scheduling templates
config/      Employer board identifiers and curated company tiers
test/        Automated tests and provider fixtures
docs/        Screenshots and project notes
```

## Security and privacy

The public catalog is separate from personal data. Private API requests verify Telegram `initData` on the server; private Supabase tables are closed to browser roles. Server credentials stay on the server. The Git repository excludes environment files, runtime databases and user records. Read [SECURITY.md](SECURITY.md) for the access model and reporting guidance.

## Attribution and licensing

Third-party icon notices are retained in [BRAND_ASSETS.md](BRAND_ASSETS.md), [README icon sources](docs/ICON_ASSETS.md), [TECHNOLOGY_ASSETS.md](miniapp/TECHNOLOGY_ASSETS.md) and the [Devicon license](miniapp/DEVICON_LICENSE.txt).

No project-wide software license has been selected yet. Public source visibility does not grant an additional reuse license. Third-party assets retain their own licenses and trademark restrictions.
