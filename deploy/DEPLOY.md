# Running DRAKENSTEEL in Docker (nginx)

This folder runs the forge in a small Linux container with nginx. The same setup works in two places:

- **On your own computer with Docker Desktop**: for testing, or for a table at home.
- **On a Linux server online**: with your own domain, HTTPS from Let's Encrypt (free, renews itself) and the security settings below.

The forge is a static site. nginx only serves the pages. Players still connect to each other the same way as on the GitHub site, so nothing else needs hosting.

---

## What's in this folder

| File | What it does |
|---|---|
| `Dockerfile` | Builds the image: nginx plus only the public site files (no source code). |
| `docker-compose.yml` | Runs the forge. On its own it is the Docker Desktop setup (http://localhost:8080). |
| `docker-compose.server.yml` | Adds HTTPS for a public server: port 443, Let's Encrypt and automatic renewal. |
| `.env.example` | Settings to copy into `.env`: domain, email, port and an optional DM password. |
| `nginx/` | The nginx config, security headers, TLS settings and the start-up script. |

---

## Part 1: Docker Desktop on your computer

1. Install **Docker Desktop** from docker.com.
   - On Windows, keep the "Use WSL 2" option on.
   - Start Docker Desktop and wait until it says it's running.
2. Get the forge files. In a terminal (PowerShell on Windows):

   ```bash
   git clone https://github.com/creeperx11/drakensteel.git
   ```

   ```bash
   cd drakensteel/deploy
   ```

3. Start it:

   ```bash
   docker compose up -d --build
   ```

4. Open **http://localhost:8080**. The player page is http://localhost:8080/Player.html and the DM page is http://localhost:8080/GrandForge.html.

You can also see and stop the container from the **Containers** tab in Docker Desktop (it is called `grandforge`).

**Players at home on the same Wi-Fi.** Docker Desktop only accepts this computer by default.
1. Copy `.env.example` to `.env` and set `WEB_PORT=8080`.
2. Run `docker compose up -d` again.
3. Players open `http://<your computer's IP>:8080/Player.html`.

Windows may ask to allow Docker through the firewall. Over plain http, a few "copy to clipboard" buttons may not work on other devices; that only goes away with HTTPS (Part 2).

**Updating** after new forge versions:

```bash
git pull
```

```bash
docker compose up -d --build
```

**Stopping:**

```bash
docker compose down
```

---

## Part 2: A Linux server online (HTTPS)

You need:
- a Linux server (VPS) with a public IP address. Ubuntu 24.04 is assumed below; 1 CPU and 1 GB RAM is plenty.
- a domain or subdomain, for example `forge.yourname.com`.

### Step 1: Point your domain at the server

At your domain provider, add a **DNS A record**: name `forge` (or whatever you want), value = the server's IP address. Wait until `ping forge.yourname.com` shows that IP.

If you use Cloudflare's orange-cloud proxy, set Cloudflare's SSL mode to **Full (strict)**. The simplest way is to leave the record grey (DNS only) until the certificate has been issued.

### Step 2: Secure the server itself

Log in as root once, create your own user and give it your SSH key:

```bash
adduser forge
```

```bash
usermod -aG sudo forge
```

```bash
rsync --archive --chown=forge:forge ~/.ssh /home/forge
```

Log in as `forge` in a **new** terminal to check that it works. Then turn off password and root logins:

```bash
printf 'PasswordAuthentication no\nPermitRootLogin no\n' | sudo tee /etc/ssh/sshd_config.d/99-hardening.conf
```

```bash
sudo systemctl restart ssh
```

Firewall (only SSH, HTTP and HTTPS):

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw enable
```

Automatic security updates, and blocking of SSH password guessing:

```bash
sudo apt update && sudo apt install -y unattended-upgrades fail2ban
```

```bash
sudo dpkg-reconfigure -plow unattended-upgrades
```

Docker ignores ufw for the ports it publishes. That's why this setup publishes only 80 and 443: don't add other ports to the compose files.

### Step 3: Install Docker

```bash
curl -fsSL https://get.docker.com | sudo sh
```

```bash
sudo usermod -aG docker $USER
```

Log out and back in so the group change applies.

### Step 4: Get the forge and set it up

```bash
git clone https://github.com/creeperx11/drakensteel.git && cd drakensteel/deploy
```

```bash
cp .env.example .env && chmod 600 .env && nano .env
```

In `.env`, set:
- `DOMAIN=forge.yourname.com`
- `EMAIL=` an address Let's Encrypt can send expiry warnings to
- `WEB_PORT=80`
- optionally `DM_PASSWORD=` (see "DM password" below)

### Step 5: Start it

```bash
docker compose -f docker-compose.yml -f docker-compose.server.yml up -d --build
```

What happens:
1. nginx starts on port 80 and answers only Let's Encrypt for the moment. Visitors see "getting its HTTPS certificate".
2. About 15 seconds later the `certbot` container asks Let's Encrypt for the certificate.
3. Within a minute nginx notices the certificate and switches itself to HTTPS. You don't need to restart anything.

Check progress with:

```bash
docker compose -f docker-compose.yml -f docker-compose.server.yml logs -f
```

Look for `forge: certificate changed, reloaded (server config)`. Then open **https://forge.yourname.com**.

To avoid typing both file names every time, add this line to `.env`:

```
COMPOSE_FILE=docker-compose.yml:docker-compose.server.yml
```

After that, plain `docker compose up -d --build` and `docker compose logs` use both files.

### Step 6: Point the D&D Beyond extension at your site

In the extension's side panel on D&D Beyond, click ⚙, enter `https://forge.yourname.com/Player.html` and click Save.

### Moving your saved forge data

Browsers keep the forge's saves per website. Your Armory, renown and other saves on the GitHub site **won't appear** on your new domain by themselves.
1. On the old site, use the forge's backup / "move to another device" export.
2. On the new site, import that file.

Do this on the DM's browser and on each player's browser.

### Renewal and updates

- Certificates renew by themselves: certbot checks twice a day and renews 30 days before expiry, and nginx reloads by itself.
- Update the forge with:

  ```bash
  git pull
  ```

  ```bash
  docker compose -f docker-compose.yml -f docker-compose.server.yml up -d --build
  ```

  Rebuilding also installs the latest security fixes for the nginx base image. Do it at least once a month, even when the forge hasn't changed.

---

## DM password (optional)

Set `DM_PASSWORD` (and optionally `DM_USER`, default `dm`) in `.env`, then run `up -d` again. The DM page then asks for a login, and the player page and TV display stay open.

Over plain http (Part 1 with other devices), the browser sends this password unencrypted, so only rely on it with HTTPS.

---

## Security settings included

**HTTPS**
- TLS 1.2 and 1.3 only, with modern ciphers (Mozilla "intermediate").
- HTTP redirects to HTTPS.
- HSTS for 2 years.
- Unknown host names are refused.

**Security headers on every page**
- `Content-Security-Policy`: the pages may only load from the site itself, plus the connection services the forge needs (PeerJS and three public MQTT brokers). Plugins are blocked. Only the site itself, D&D Beyond (for the extension panel) and browser extensions may show the forge inside a frame. This stops other sites embedding it.
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`: camera, location, payments, USB and ad-topics are switched off. The microphone is allowed only for the forge's own pages (for 🎙 voice commands, which are off until the DM switches them on).
- `Cross-Origin-Opener-Policy: same-origin`
- The nginx version is hidden.

**Requests**
- Only GET and HEAD are allowed (everything else returns 405).
- Small request size and timeout limits.
- Rate limit of 10 requests per second per IP, with bursts of up to 60, and 30 open connections per IP.
- Hidden files (`.env`, `.git`, …) return 404.

**The container**
- Contains only the public pages (no source, tests or tools).
- Runs with a read-only file system and with all Linux capabilities dropped except the four nginx needs.
- No privilege escalation.
- Limited to 256 MB of memory and 200 processes.
- Logs are size-capped.
- A health check runs at `/healthz`.

**Caching**
- Pages are re-checked on every visit, so updates show at once.
- Pictures are cached for a week.
- Pages are pre-compressed: the 680 KB player page downloads as about 200 KB.

**What stays outside this server.** Players' live connections use PeerJS and public MQTT brokers, exactly as on the GitHub site. CSP needs `'unsafe-inline'` for scripts because the forge is built as single-file pages with inline code.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| The page still says "getting its HTTPS certificate" | Check `docker compose logs certbot`. Usually the DNS A record doesn't point at the server yet, or port 80 is blocked by a firewall at your hosting provider. Certbot tries again every 10 minutes. |
| `required variable DOMAIN is missing` | You used `docker-compose.server.yml` without `.env`, or `DOMAIN` is empty in it. |
| `port is already allocated` | Something else is using port 80/443 (or 8080 locally). Stop it, or change `WEB_PORT`. |
| D&D Beyond panel stays blank | Make sure the ⚙ URL starts with `https://` and ends with `/Player.html`. |
| Too many requests (429) | Raise `rate`/`burst` in `nginx/nginx.conf` and `nginx/forge/site.inc`, then rebuild. |

## Buyer accounts and Stripe billing

Buyers make an account at drakensteel.com/account (email + password), choose a plan, pay on Stripe Checkout,
and their plan unlocks in the forge at drakensteel.com/app on any device they sign in on. License keys keep working.

Set these on the **drakensteel** worker (Cloudflare → Workers → drakensteel → Settings → Variables and Secrets):

| Name | Type | Value |
|---|---|---|
| STRIPE_SECRET_KEY | Secret | Stripe → Developers → API keys → Secret key (`sk_live_…`, or `sk_test_…` to test) |
| STRIPE_WEBHOOK_SECRET | Secret | Stripe → Developers → Webhooks → your endpoint → Signing secret (`whsec_…`) |
| STRIPE_PRICE_FULL_MONTHLY | Text | price id of Full DM, $15/month (`price_…`) |
| STRIPE_PRICE_FULL_YEARLY | Text | price id of Full DM, $150/year |
| STRIPE_PRICE_BASIC_MONTHLY | Text | price id of Basic, $8/month |
| STRIPE_PRICE_BASIC_YEARLY | Text | price id of Basic, $80/year |
| STRIPE_TRIAL_DAYS | Text | optional, e.g. 7 |
| STRIPE_TAX | Text | optional: `on` to charge tax with Stripe Tax (off by default; set up Settings → Tax first) |
| RESEND_API_KEY | Secret | for "forgot password" emails (resend.com) |
| MAIL_FROM | Text | e.g. `DRAKENSTEEL <no-reply@drakensteel.com>` |
| OWNER_EMAILS | Text | your own email, always Full |

Webhook endpoint: `https://drakensteel.com/api/stripe`, events: `checkout.session.completed`,
`customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.

### Lemon Squeezy instead of Stripe (used whenever a LEMON_CHECKOUT_* link is set)

Lemon Squeezy is the merchant of record, so it collects and pays sales tax and VAT. Set on the drakensteel worker:

| Name | Type | Value |
|---|---|---|
| LEMON_CHECKOUT_BASIC_MONTHLY | Text | checkout link of the Basic $8/month variant (Products → Basic → Share) |
| LEMON_CHECKOUT_BASIC_YEARLY | Text | checkout link of the Basic $80/year variant |
| LEMON_CHECKOUT_FULL_MONTHLY | Text | checkout link of the Full DM $15/month variant |
| LEMON_CHECKOUT_FULL_YEARLY | Text | checkout link of the Full DM $150/year variant |
| LEMON_VARIANT_BASIC | Text | the two Basic variant ids, comma-separated (otherwise anything named "Basic" counts as Basic) |
| LEMON_WEBHOOK_SECRET | Secret | the signing secret you typed when adding the webhook |
| LEMON_API_KEY | Secret | optional: fresh "Manage billing" links (Settings → API) |

Webhook (Settings → Webhooks → +): URL `https://drakensteel.com/api/lemon`, events `subscription_created`,
`subscription_updated`, `subscription_cancelled`, `subscription_resumed`, `subscription_expired`, `subscription_paused`,
`subscription_unpaused`, `subscription_payment_failed`, `subscription_payment_success`.

### Paddle (used whenever PADDLE_CLIENT_TOKEN and a PADDLE_PRICE_* are set; wins over Lemon Squeezy and Stripe)

Paddle is the merchant of record (it collects sales tax and VAT). Pages it checks before approval: /#pricing, /terms.html,
/refund.html, /privacy.html. Set on the drakensteel worker:

| Name | Type | Value |
|---|---|---|
| PADDLE_ENV | Text | `sandbox` while testing; remove it (or `production`) to go live |
| PADDLE_CLIENT_TOKEN | Text | Developer tools → Authentication → Client-side tokens (`test_…` or `live_…`) |
| PADDLE_API_KEY | Secret | Developer tools → Authentication → API keys (permissions: subscriptions read+write, customers read+write, customer portal sessions write) |
| PADDLE_WEBHOOK_SECRET | Secret | Developer tools → Notifications → your destination → secret key (`pdl_ntfset_…`) |
| PADDLE_PRICE_BASIC_MONTHLY / _YEARLY | Text | price ids (`pri_…`) of Basic $8/month and $80/year |
| PADDLE_PRICE_FULL_MONTHLY / _YEARLY | Text | price ids of Full DM $15/month and $150/year |

Notification destination: URL `https://drakensteel.com/api/paddle`, events `subscription.created`, `subscription.updated`,
`subscription.activated`, `subscription.canceled`, `subscription.past_due`, `subscription.paused`, `subscription.resumed`,
`subscription.trialing`. Checkout settings → Website approval: add drakensteel.com. Default payment link: `https://drakensteel.com/account`.

### Gumroad (used whenever a GUMROAD_PRODUCT_URL* is set; wins over Paddle, Lemon Squeezy and Stripe)

Two membership products, each with Monthly and Yearly prices: DRAKENSTEEL Basic ($8 / $80) and DRAKENSTEEL Full DM ($15 / $150).
Gumroad is the merchant of record (it collects sales tax and VAT). Set on the drakensteel worker:

| Name | Type | Value |
|---|---|---|
| GUMROAD_PRODUCT_URL_BASIC | Text | the Basic product link, `https://NAME.gumroad.com/l/...` |
| GUMROAD_PRODUCT_URL_FULL | Text | the Full DM product link |
| GUMROAD_SELLER_ID | Text | optional: your seller id (shown in Settings → Advanced next to Ping) |
| GUMROAD_PING_KEY | Secret | any long random text (it becomes part of the notice address) |
| GUMROAD_ACCESS_TOKEN | Secret | Settings → Advanced → Applications → create an application → Generate access token |

Then open `https://drakensteel.com/api/gumroad/setup?key=YOUR_PING_KEY` once: it registers the sale, refund, cancellation,
subscription_updated, subscription_ended and subscription_restarted notices to `/api/gumroad`. Every sale notice is checked
back with Gumroad's API before it counts, so a forged notice does nothing.
