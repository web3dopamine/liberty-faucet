# Liberty Chain Faucet

Testnet faucet for Liberty Chain (Chain ID 13370). Drips 0.1 LBRTY per request with a 24-hour cooldown per address.

## Stack

- Node.js 20 + Express + viem
- PostgreSQL 16 (drip ledger + cooldown enforcement)
- Cloudflare Turnstile (bot protection)
- Docker Compose

## Quick start

```bash
git clone https://github.com/web3dopamine/liberty-faucet.git
cd liberty-faucet
cp .env.example .env
# Edit .env with your values (see below)
docker compose up -d --build
```

## Environment variables

| Variable | Description |
|---|---|
| `RPC_URL` | Liberty Chain RPC endpoint (e.g. `https://testnet-rpc.libertychain.org`) |
| `FAUCET_PRIVATE_KEY` | Dedicated wallet private key (0x-prefixed). **Do not reuse mainnet wallets.** |
| `DRIP_AMOUNT_ETH` | Amount sent per drip (default `0.1`) |
| `COOLDOWN_HOURS` | Cooldown per address (default `24`) |
| `CHAIN_ID` | `13370` for Liberty testnet |
| `TURNSTILE_SECRET` | Cloudflare Turnstile secret key |
| `TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key (public) |
| `DB_PASSWORD` | Strong random password for Postgres |
| `MAX_PER_IP_PER_DAY` | Max drips per IP in 24h window (default `5`) |

## Generate faucet wallet

Use a fresh wallet — never reuse a wallet that holds anything else.

```bash
# With Foundry's cast
cast wallet new

# Or with viem in Node
node -e "import('viem/accounts').then(m => { const a = m.generatePrivateKey(); console.log('PK:', a); console.log('Addr:', m.privateKeyToAccount(a).address); })"
```

Fund the public address with LBRTY from your main wallet (e.g. 100 LBRTY = ~1000 drips).

## Get Turnstile keys

1. Go to https://dash.cloudflare.com/?to=/:account/turnstile
2. Add Site
   - Domain: `faucet.libertychain.org`
   - Widget Mode: **Managed**
3. Copy the site key (public) and secret key into `.env`

## DNS + reverse proxy

1. Cloudflare DNS: `faucet.libertychain.org` → A record → `65.109.115.131`, **orange cloud** (proxied)
2. Cloudflare SSL/TLS → **Flexible** mode (or per-hostname via Configuration Rules)
3. On Finland, route HTTP traffic for `faucet.libertychain.org` to `127.0.0.1:8547`:

   If using Blockscout's internal nginx proxy, add a server block there (same pattern as `testnet-rpc`).

   If using system nginx (recommended long-term):
   ```nginx
   server {
       listen 80;
       server_name faucet.libertychain.org;
       location / {
           proxy_pass http://127.0.0.1:8547;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }
   }
   ```

## API

### `GET /api/info`

Returns faucet status (address, balance, drip amount, cooldown, Turnstile site key).

### `POST /api/drip`

Body: `{ "address": "0x...", "turnstileToken": "..." }`

Returns: `{ "success": true, "txHash": "0x..." }` or `{ "error": "..." }`

### `GET /health`

Returns `{ "ok": true }` for monitoring.

## Operations

### Watch logs
```bash
docker compose logs -f faucet
```

### Check faucet balance
```bash
docker compose exec faucet node -e "import('./src/faucet.js').then(async m => console.log((await m.faucetBalance()).toString()))"
```

### Top drippers by IP (last 24h)
```bash
docker compose exec db psql -U faucet -c \
  "SELECT ip, COUNT(*) FROM drips WHERE created_at > NOW() - INTERVAL '24 hours' GROUP BY ip ORDER BY 2 DESC LIMIT 10;"
```

### Manually clear a cooldown (for an address you trust)
```bash
docker compose exec db psql -U faucet -c \
  "DELETE FROM drips WHERE LOWER(address) = LOWER('0xYourAddr');"
```

## Security notes

- The faucet wallet should hold only what it needs to drip. Refill periodically rather than depositing a huge balance.
- Set up an alert when balance drops below e.g. 10 LBRTY (see `scripts/balance-alert.sh`).
- Cloudflare WAF rules can block bot user-agents on `/api/drip`.
- `.env` must never be committed. Already in `.gitignore`.

## Roadmap

- [ ] Twitter/GitHub OAuth as alternative to Turnstile
- [ ] Discord bot (`!drip 0x...`)
- [ ] Telegram bot
- [ ] Admin dashboard (recent drips, abuse flags)

## License

MIT
