# Cloud deployment notes

This repository includes the cloud implementation used by Job Radar. It does not create a Supabase project, provision secrets or register a Telegram webhook automatically. Use your own accounts and a separate bot for development.

## Components

- `edge.js`: public catalog API, Telegram-authenticated private API, authenticated webhook and internal workers.
- `api.js`: catalog search, favorites, profiles and translation routes.
- SQL files: private persistence, bounded source cache, queues, leases and scheduled tasks.
- `build-miniapp.mjs`: secret-free static frontend build; requires an explicit `MINI_API_URL`.

## Configuration outline

1. Create your own Supabase project. For a new installation, review and apply `schema.sql`, `runtime.sql`, `runtime-safety.sql`, `translation.sql`, `catalog.sql` and `profile.sql` as migrations, in that order. SQL files are implementation templates, not an idempotent installation command.
2. Create three Vault secrets: `jobradar_token` (your bot token), `jobradar_webhook` (a random webhook secret) and `jobradar_cron` (a separate random internal-worker secret). Enter their values securely in your own environment; never commit them.
3. Set the Edge Function environment variable `MINI_APP_ORIGIN` to the exact HTTPS origin of your frontend, with no trailing slash. Platform-provided Supabase server credentials stay in the function environment. `SUPABASE_SECRET_KEYS.default` or `SUPABASE_SERVICE_ROLE_KEY` is used only by server code.
4. Deploy `cloud/edge.js` and its imports as an Edge Function named `jobradar`, using `cloud/deno.json`. This function uses its own authentication. Its gateway JWT check must be configured consistently with that design: private API routes verify Telegram HMAC, webhook routes verify the Telegram secret header, and internal routes verify their separate secret.
5. Replace every `YOUR_PROJECT_REF` in `schedule.sql` with your project reference before reviewing and applying that scheduling template. Configure the Telegram webhook to the `/webhook` route with its `secret_token` matching `jobradar_webhook`.
6. Build the frontend with `MINI_API_URL=https://YOUR_PROJECT_REF.supabase.co/functions/v1/jobradar/`, then publish `cloud-miniapp/` to an HTTPS static host. Configure your bot's Mini App URL/menu through Telegram.
7. Verify the catalog, one signed test account, cross-account isolation, opt-in alerts, account deletion and scheduled imports before enabling public traffic. Review current provider attribution requirements and platform limits.

The frontend build requires your API address rather than silently using the live demo's backend. The Edge entry point also requires your frontend origin. The public demo links in the root README are for trying the application.

## Data access model

Private tables have RLS enabled and are closed to `anon` and `authenticated`. The backend service role accesses them after verifying Telegram identity. Telegram IDs are not Supabase Auth user IDs; adding generic `auth.uid()` policies would not implement this application's ownership checks.

Queued Telegram updates are deduplicated. Imports use leases and bounded batches. Alerts are opt-in; new subscribers baseline existing jobs. Account deletion removes personal rows, while backups may retain older data until the operator's retention period expires.

## Operating limits

Most sources refresh every six hours; Himalayas uses a daily TTL. Failed source caches expire after 48 hours. Translation uses MyMemory with a shared daily character allowance; the original description remains available when translation is partial or unavailable.

Platform hosting, third-party APIs and the translation provider have their own limits and terms. Public access to a feed does not automatically grant unrestricted redistribution rights. The repository includes no production user database or job-data export.

References: [Supabase Edge Functions](https://supabase.com/docs/guides/functions), [Telegram Bot API](https://core.telegram.org/bots/api), [Telegram Mini App validation](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app).
