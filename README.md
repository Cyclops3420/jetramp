# JetRamp

Sleek **1-click USD-to-crypto best-rate router** and **Scramjet 2.1 + Epoxy TLS + Wisp-JS** web proxy wrapper, ready to deploy on **Render** (`onrender.com`).

## Features

- **URL-driven wallet & coin targeting**:
  - Path format: `/:coin/:address` (e.g. `/xmr/48edfHu7V9Z84YzzMa6fUueoELZ9ZRXq9VetWzYGzKt52XU5xvqgzYnDK9URnRoJMk1j8nLwEVsaSWJ4fhdUyZijBGUicoD`)
  - With amount: `/xmr/<address>/250` or `/xmr/<address>?amount=250`
  - Query format: `/?crypto=xmr&address=<address>&amount=250&card=visa&auto=1`
  - Instant HTTP redirect link: `/go/xmr/<address>?amount=250&card=mastercard`
- **Built-in Monero (`XMR`) support** plus `BTC`, `LTC`, `ETH`, `USDT`, `USDC`, `SOL`, `DOGE`, `BCH`, and `ZEC` with live format validation (standard `4…`, subaddress `8…`, integrated `4…` for XMR, Bech32/Taproot for BTC, etc.).
- **Best-rate comparison**:
  - Fetches live spot prices from **CoinGecko** (keyless) with automatic **Kraken** fallback.
  - Compares card rails across **Visa, Mastercard, Apple Pay, Google Pay, and Amex**.
  - Ranks **Direct Card Onramps** (Ramp, Transak, Mercuryo, MoonPay, Paybis, Banxa, Guardarian) and **2-Step Card → LTC → XMR routes** (low ~$0.02 LTC network fee + instant non-custodial swap via ChangeNOW / SimpleSwap / Exolix / Trocador with destination XMR address pre-filled, since mainstream card onramps including Guardarian no longer sell XMR directly).
  - Optional partner API keys automatically upgrade estimates to live API quotes and enable server-side URL signing (`MOONPAY_SECRET_KEY`, `MERCURYO_SECRET`).
- **Real Scramjet 2.1 Web Proxy**:
  - Powered by `@mercuryworkshop/scramjet` `2.1`, `@mercuryworkshop/scramjet-controller` `0.1`, `@mercuryworkshop/epoxy-transport` `3.0`, and `@mercuryworkshop/wisp-js` `0.5`.
  - Wisp relay hardened against SSRF (`allow_private_ips: false`, `allow_loopback_ips: false`, `port_whitelist: [80, 443]`, stream limits).
  - Built-in **P2P Desks** directory (RetoSwap/Haveno, Bisq, Hodl Hodl, Peach Bitcoin, LocalCoinSwap, Trocador, Monerica).

> **Note on Card Checkouts & Proxy Mode:** Card processors enforce 3DS, PCI-DSS origin checks, and anti-fraud scripts that often block proxied frames — and raw card numbers should never traverse a proxy server. JetRamp defaults card checkouts to **Direct Checkout** (pre-filling currency, USD amount, and destination address on the provider's HTTPS origin) while keeping the **Scramjet Proxy** tab ready for browsing P2P marketplaces, swap comparators, and explorers.

## Deploy to Render (`onrender.com`)

1. Push this directory to a GitHub/GitLab repository:
   ```bash
   git init
   git add .
   git commit -m "Initial JetRamp release"
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   ```
2. Open [dashboard.render.com](https://dashboard.render.com/) → **New** → **Blueprint**.
3. Connect your repository, review the detected `render.yaml` (`jetramp` Node.js web service), and click **Apply**.
4. *(Optional)* Add any partner API keys in Render **Environment** to unlock live swap/onramp API quotes and signed MoonPay/Mercuryo checkout URLs.

## Local Development

```bash
npm install
npm start
# Open http://localhost:10000
```

## API Endpoints

| Route | Description |
| --- | --- |
| `GET /health` | Render health check |
| `GET /api/meta` | Supported coins, card brands, P2P directory, live spot prices |
| `GET /api/validate?coin=XMR&address=...` | Validates wallet address format |
| `GET /api/quotes?coin=XMR&amount=250&card=visa&address=...` | Ranked live quotes & deep-links |
| `GET /go/:coin/:address?amount=250&card=visa` | Direct 302 redirect to best-rate checkout |
| `WS /wisp/` | Wisp v2 WebSocket relay for Scramjet / Epoxy |
