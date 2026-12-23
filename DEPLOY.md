# Deploying to HostStack

Target stack, chosen for being EU-owned and free:

| Part | Provider | Notes |
|---|---|---|
| App | [HostStack](https://hoststack.dev) (Danish company, servers in Helsinki) | Free "Nano" service: 256 MB RAM, 0.25 vCPU, sleeps after 60 minutes idle |
| Database | HostStack Postgres (free "Starter": 512 MB RAM, 5 GB) | Linked to the service; `DATABASE_URL` is injected |
| Email | [Mailjet](https://www.mailjet.com) (EU-hosted SMTP) | Free: 6,000 emails/month, 200/day. Needs your domain |

Facts below come from each provider's own documentation as read in December 2026. Items marked
**(unverified)** were not confirmed from the docs: check them on the first deploy.

## What the app needs

| Variable | Value |
|---|---|
| `NEXTAUTH_URL` | The public URL users will use, e.g. `https://goals.example.com` (or the `*.hoststack.page` URL until the domain works). **Must match exactly**, because magic links are built from it. |
| `NEXTAUTH_SECRET` | A random secret: `openssl rand -base64 32`. Store as a secret. |
| `DATABASE_URL` | Injected by HostStack when the database is linked (step 3). |
| `EMAIL_SERVER_HOST` | `in-v3.mailjet.com` |
| `EMAIL_SERVER_PORT` | `587` (STARTTLS). If outbound SMTP is blocked, try `2525`. |
| `EMAIL_SERVER_USER` | Mailjet **API key**. Store as a secret. |
| `EMAIL_SERVER_PASSWORD` | Mailjet **secret key**. Store as a secret. |
| `EMAIL_FROM` | An address on the domain you validate in Mailjet, e.g. `Goals <login@example.com>` |
| `NODE_OPTIONS` | Optional safety net: `--max-old-space-size=150` makes V8 collect garbage harder before the container hits 256 MB (no swap; going over kills the process). Measured peak RSS without it was about 170 MB. |

The app creates its own database tables when it starts (`instrumentation.js`), so there is no
migration step. If `DATABASE_URL` is missing or the database is down, the app refuses to start and
the deploy fails its health check, so the previous version keeps serving.

## 1. Email (Mailjet)

1. Create a free Mailjet account (no card needed at signup).
2. Add and validate your sending domain. Mailjet shows the exact DNS records to add (SPF and DKIM;
   add DMARC too if you can). Add them where your domain's DNS is managed. Whether a single sender
   address can be validated instead of the whole domain was **not verified**; the domain is the safe route.
3. Get the API key and secret key from <https://app.mailjet.com/account/relay>.
4. Pick the From address, e.g. `login@yourdomain`.

## 2. Create the project and database

Dashboard or CLI. From the HostStack docs (CLI shown; `...` are IDs you get back):

```sh
hoststack db create --project prj_... --name goals-db --engine postgres --plan starter
```

`starter` is the free plan (one per user, no card). `micro` is paid (€4/month), so don't pick it by accident.

## 3. Create the web service

1. Connect your GitHub repo. Framework is auto-detected from the `next` dependency.
2. Defaults are right: install `npm install`, build `npm run build`, start `npm start`.
   No standalone output or Dockerfile is needed.
3. **Node version:** `.nvmrc` (`v26`) and `engines.node` (`26.x`) are both set. HostStack reads them in
   that order, and prints the chosen version at the top of the build log. **Check it says Node 26.**
   Node 26 support itself is **(unverified)**; if the build rejects it, change both files to `24`.
4. Link the database so `DATABASE_URL` is injected (takes effect on the next deploy):
   ```sh
   hoststack db link db_... --service svc_...
   ```
5. Set the environment variables from the table above. Secrets can be set with
   `hoststack env set svc_... KEY=value --secret` or in the dashboard. Note that secret variables are
   kept out of the build by default. That is fine here: the build needs no environment variables
   (tested: `next build` succeeds with none set).
6. **Health check:** set the path to `/api/health`. It returns 200 and never touches the database.
   (The default `/` also works, and returns 200 when signed out.)
7. Deploy. In the logs you should see no `DATABASE_URL` error; then open the URL.

## 4. Custom domain (free, automatic HTTPS)

- **Subdomain** (e.g. `goals.example.com`): add a `CNAME` to the service's `*.hoststack.page` hostname
  (shown on the service page).
- **Apex domain:** an `A` record to `204.168.149.149` plus the `TXT hoststack-verify=<token>` record HostStack shows.
- If DNS is on Cloudflare, use "DNS only" (grey cloud) until HostStack verifies it.
- Certificates come from Let's Encrypt and renew automatically.
- Then **update `NEXTAUTH_URL`** to the new address and redeploy.

## 5. Check it works

1. Open the site, click Sign in, enter your email, and confirm the email arrives (check spam the first time).
2. Follow the link, fill in your profile, use the +/- buttons, reload, and confirm the values stuck.
3. If the email does not send, look at the service logs for the SMTP error. Likely causes, in order:
   the From address or domain is not validated in Mailjet; wrong key/secret; outbound SMTP blocked
   on the platform (**unverified** either way, so try port `2525`).

## What to expect on the free tier

- **Sleeping:** the service sleeps after 60 minutes without traffic and wakes on the next request.
  The wake-up time is **not documented**, so the first visit after a quiet spell will be slower. A magic-link
  click after a long gap may also wake it.
- **Pausing:** with no card on file, a service with no visitor for 4 weeks is paused, and a database not used
  for 30 days is paused. Data is kept and resuming is one click. Visiting the site now and then avoids it.
- **Memory:** 256 MB hard limit and no swap. The app peaks around 170 MB, so there is headroom, but do not
  add heavy dependencies. If the service is killed for memory, the logs will show it.
- **Backups:** HostStack takes nightly Postgres dumps (last seven kept), with no point-in-time recovery.
  Whether this applies to the free database was **not verified**; check the database page.
- **Filesystem:** read-only apart from a small `/tmp`. The app writes no files.
- **Region:** Helsinki is the only live region.

## Unverified items to check on first deploy

- [ ] Build log shows Node 26
- [ ] Outbound SMTP works on port 587 (else use 2525)
- [ ] Database connection works without extra SSL settings (the internal connection string is used as given)
- [ ] The build does not run out of memory (the build memory limit is not documented)
- [ ] Free-tier backups exist
- [ ] Mailjet sender/domain validation rules (and the free daily limit of 200 emails)

## Rolling back

HostStack keeps the previous version serving if a new deploy fails its health check or start-up
(including a failed database connection). The schema only ever adds tables and columns, so an older
version of the app keeps working against a newer database.
