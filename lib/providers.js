import crypto from "node:crypto";
import { COINS, COIN_MAP, normalizeCoin } from "./crypto.js";

export const CARD_BRANDS = [
  { id: "all", label: "All Cards" },
  { id: "visa", label: "Visa" },
  { id: "mastercard", label: "Mastercard" },
  { id: "applepay", label: "Apple Pay" },
  { id: "googlepay", label: "Google Pay" },
  { id: "amex", label: "Amex" },
];

export const P2P_DIRECTORY = [
  {
    id: "retoswap",
    name: "RetoSwap (Haveno)",
    url: "https://retoswap.com/",
    assets: ["XMR", "BTC", "LTC", "ETH", "USDT"],
    rails: "Bank Transfer · Cash · Zelle · Revolut · Wise",
    type: "Decentralized P2P DEX",
    kyc: "No KYC (P2P Escrow)",
    note: "Top Monero-native P2P DEX powered by Haveno multisig escrow. Direct card payments are generally excluded due to chargeback risk.",
  },
  {
    id: "bisq",
    name: "Bisq",
    url: "https://bisq.network/",
    assets: ["BTC", "XMR"],
    rails: "Zelle · Bank · Revolut · Wise · Cash by Mail",
    type: "Decentralized P2P",
    kyc: "No KYC (2-of-2 Multisig)",
    note: "Non-custodial peer-to-peer exchange. Swap BTC acquired via card or bank straight into XMR inside Bisq.",
  },
  {
    id: "hodlhodl",
    name: "Hodl Hodl",
    url: "https://hodlhodl.com/",
    assets: ["BTC"],
    rails: "Bank · Revolut · Wise · Gift Cards · Cash",
    type: "Global P2P Escrow",
    kyc: "No KYC",
    note: "Global P2P Bitcoin marketplace using non-custodial multisig contracts.",
  },
  {
    id: "peach",
    name: "Peach Bitcoin",
    url: "https://peachbitcoin.com/",
    assets: ["BTC"],
    rails: "Bank · Revolut · Wise · PayPal · Gift Cards",
    type: "Peer-to-Peer Mobile",
    kyc: "Low / No KYC",
    note: "Focused on peer-to-peer Bitcoin trades between individuals worldwide.",
  },
  {
    id: "localcoinswap",
    name: "LocalCoinSwap",
    url: "https://localcoinswap.com/",
    assets: ["BTC", "ETH", "USDT", "USDC", "SOL"],
    rails: "Bank · Gift Cards · Cash · Select Wallets",
    type: "P2P Marketplace",
    kyc: "Varies by seller",
    note: "Multi-coin non-custodial P2P marketplace with flexible local payment options.",
  },
  {
    id: "trocador",
    name: "Trocador.app",
    url: "https://trocador.app/en/",
    assets: ["XMR", "BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH", "ZEC"],
    rails: "Crypto-to-XMR Swap Aggregator",
    type: "Privacy Swap Aggregator",
    kyc: "Rates exchanges by KYC policy",
    note: "Compares live rates across instant swap desks (great for Step 2: LTC/USDC → XMR).",
  },
  {
    id: "monerica",
    name: "Monerica",
    url: "https://monerica.com/",
    assets: ["XMR"],
    rails: "Directory of XMR Onramps & Merchants",
    type: "Monero Ecosystem Hub",
    kyc: "Varies",
    note: "Curated community directory of places to acquire and spend Monero.",
  },
];

// Provider definitions with transparent fee models (used when live partner API keys are absent).
const ONRAMP_PROVIDERS = [
  {
    id: "guardarian",
    name: "Guardarian",
    badge: "Fast Card",
    type: "direct-onramp",
    supportedCoins: ["BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH"],
    directXmr: false,
    cards: ["visa", "mastercard", "applepay", "googlepay"],
    feePct: 3.1,
    spreadPct: 1.0,
    fixedUsd: 0.99,
    minUsd: 20,
    maxUsd: 15000,
    speed: "5–15 min",
    kyc: "Tiered KYC",
    regionNote: "Direct Visa/Mastercard/Apple Pay/Google Pay onramp (delisted XMR; use 2-step LTC → XMR).",
    buildUrl: ({ coin, amountUsd, address }) => {
      const u = new URL("https://guardarian.com/calculator/v2");
      u.searchParams.set("default_from_amount", String(amountUsd));
      u.searchParams.set("default_fiat_currency", "USD");
      u.searchParams.set("default_crypto_currency", coin);
      u.searchParams.set("swap_enabled", "true");
      if (process.env.GUARDARIAN_API_KEY) {
        u.searchParams.set("partner_api_token", process.env.GUARDARIAN_API_KEY);
      }
      if (address) u.searchParams.set("payout_address", address);
      return { url: u.toString(), addressPrefilled: Boolean(address), signed: false };
    },
  },
  {
    id: "ramp",
    name: "Ramp Network",
    badge: "Low Spread",
    type: "direct-onramp",
    supportedCoins: ["BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH"],
    directXmr: false,
    cards: ["visa", "mastercard", "applepay", "googlepay"],
    feePct: 2.49,
    spreadPct: 0.8,
    fixedUsd: 0.0,
    minUsd: 20,
    maxUsd: 20000,
    speed: "2–10 min",
    kyc: "Light KYC",
    regionNote: "Widely supported US/EU/Global.",
    buildUrl: ({ coin, amountUsd, address }) => {
      const u = new URL("https://app.ramp.network/");
      u.searchParams.set("swapAsset", coin);
      u.searchParams.set("fiatCurrency", "USD");
      u.searchParams.set("fiatValue", String(amountUsd));
      if (address) u.searchParams.set("userAddress", address);
      if (process.env.RAMP_HOST_API_KEY) u.searchParams.set("hostApiKey", process.env.RAMP_HOST_API_KEY);
      return { url: u.toString(), addressPrefilled: Boolean(address), signed: false };
    },
  },
  {
    id: "transak",
    name: "Transak",
    badge: "Global Cards",
    type: "direct-onramp",
    supportedCoins: ["BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH"],
    directXmr: false,
    cards: ["visa", "mastercard", "applepay", "googlepay", "amex"],
    feePct: 2.9,
    spreadPct: 0.9,
    fixedUsd: 0.99,
    minUsd: 15,
    maxUsd: 25000,
    speed: "3–10 min",
    kyc: "Standard KYC",
    regionNote: "Supports Visa, Mastercard, Apple/Google Pay & Amex where enabled.",
    buildUrl: ({ coin, amountUsd, address }) => {
      const u = new URL("https://global.transak.com/");
      u.searchParams.set("fiatCurrency", "USD");
      u.searchParams.set("fiatAmount", String(amountUsd));
      u.searchParams.set("cryptoCurrencyCode", coin);
      if (address) u.searchParams.set("walletAddress", address);
      if (process.env.TRANSAK_API_KEY) u.searchParams.set("apiKey", process.env.TRANSAK_API_KEY);
      return { url: u.toString(), addressPrefilled: Boolean(address), signed: false };
    },
  },
  {
    id: "mercuryo",
    name: "Mercuryo",
    badge: "High Approval",
    type: "direct-onramp",
    supportedCoins: ["BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH"],
    directXmr: false,
    cards: ["visa", "mastercard", "applepay", "googlepay"],
    feePct: 3.45,
    spreadPct: 0.7,
    fixedUsd: 0.0,
    minUsd: 30,
    maxUsd: 10000,
    speed: "2–8 min",
    kyc: "Fast KYC",
    regionNote: "Strong card acceptance rates globally.",
    buildUrl: ({ coin, amountUsd, address }) => {
      const u = new URL("https://exchange.mercuryo.io/");
      u.searchParams.set("type", "buy");
      u.searchParams.set("fiat_currency", "USD");
      u.searchParams.set("currency", coin);
      u.searchParams.set("amount", String(amountUsd));
      u.searchParams.set("fix_amount", "true");
      if (process.env.MERCURYO_WIDGET_ID) u.searchParams.set("widget_id", process.env.MERCURYO_WIDGET_ID);
      let signed = false;
      if (address) {
        u.searchParams.set("address", address);
        if (process.env.MERCURYO_SECRET) {
          const sig = crypto
            .createHash("sha512")
            .update(`${address}${process.env.MERCURYO_SECRET}`)
            .digest("hex");
          u.searchParams.set("signature", sig);
          signed = true;
        }
      }
      return { url: u.toString(), addressPrefilled: Boolean(address), signed };
    },
  },
  {
    id: "moonpay",
    name: "MoonPay",
    badge: "Major Brand",
    type: "direct-onramp",
    supportedCoins: ["BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH"],
    directXmr: false,
    cards: ["visa", "mastercard", "applepay", "googlepay", "amex"],
    feePct: 3.9,
    spreadPct: 0.9,
    fixedUsd: 1.99,
    minUsd: 20,
    maxUsd: 30000,
    speed: "3–10 min",
    kyc: "Standard KYC",
    regionNote: "Broad US/EU card support including Visa, Mastercard & Amex.",
    buildUrl: ({ coin, amountUsd, address }) => {
      const u = new URL("https://buy.moonpay.com/");
      u.searchParams.set("baseCurrencyCode", "usd");
      u.searchParams.set("baseCurrencyAmount", String(amountUsd));
      u.searchParams.set("currencyCode", coin.toLowerCase());
      if (process.env.MOONPAY_PUBLIC_KEY) u.searchParams.set("apiKey", process.env.MOONPAY_PUBLIC_KEY);
      let signed = false;
      if (address) {
        u.searchParams.set("walletAddress", address);
        if (process.env.MOONPAY_SECRET_KEY) {
          const sig = crypto
            .createHmac("sha256", process.env.MOONPAY_SECRET_KEY)
            .update(u.search)
            .digest("base64");
          u.searchParams.set("signature", sig);
          signed = true;
        }
      }
      return { url: u.toString(), addressPrefilled: Boolean(address), signed };
    },
  },
  {
    id: "paybis",
    name: "Paybis",
    badge: "Zero 1st Fee*",
    type: "direct-onramp",
    supportedCoins: ["BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH"],
    directXmr: false,
    cards: ["visa", "mastercard", "applepay", "googlepay"],
    feePct: 2.99,
    spreadPct: 1.0,
    fixedUsd: 0.0,
    minUsd: 10,
    maxUsd: 20000,
    speed: "5–15 min",
    kyc: "Standard KYC",
    regionNote: "Supports 180+ countries; card fees vary by issuer.",
    buildUrl: ({ coin, amountUsd }) => {
      const slug = COIN_MAP[coin]?.coingeckoId || coin.toLowerCase();
      const u = new URL(`https://paybis.com/buy-${slug}/`);
      u.searchParams.set("fiat_currency", "USD");
      u.searchParams.set("fiat_amount", String(amountUsd));
      return { url: u.toString(), addressPrefilled: false, signed: false };
    },
  },
  {
    id: "banxa",
    name: "Banxa",
    badge: "High Limits",
    type: "direct-onramp",
    supportedCoins: ["BTC", "LTC", "ETH", "USDT", "USDC", "SOL", "DOGE", "BCH"],
    directXmr: false,
    cards: ["visa", "mastercard", "applepay", "googlepay"],
    feePct: 2.8,
    spreadPct: 1.1,
    fixedUsd: 0.99,
    minUsd: 25,
    maxUsd: 50000,
    speed: "5–15 min",
    kyc: "Standard KYC",
    regionNote: "High card limits across major regions.",
    buildUrl: ({ coin, amountUsd, address }) => {
      const u = new URL("https://checkout.banxa.com/");
      u.searchParams.set("coinType", coin);
      u.searchParams.set("fiatType", "USD");
      u.searchParams.set("fiatAmount", String(amountUsd));
      if (address) u.searchParams.set("walletAddress", address);
      return { url: u.toString(), addressPrefilled: Boolean(address), signed: false };
    },
  },
];

// Non-custodial instant swap partners for Step 2 (e.g. LTC → XMR / ZEC)
const SWAP_PROVIDERS = [
  {
    id: "changenow",
    name: "ChangeNOW",
    swapSpreadPct: 0.75,
    speed: "5–15 min",
    buildSwapUrl: ({ fromCoin, toCoin, fromAmount, address }) => {
      const u = new URL("https://changenow.io/exchange");
      u.searchParams.set("from", fromCoin.toLowerCase());
      u.searchParams.set("to", toCoin.toLowerCase());
      u.searchParams.set("amount", String(fromAmount));
      if (address) u.searchParams.set("toAddress", address);
      return u.toString();
    },
  },
  {
    id: "simpleswap",
    name: "SimpleSwap",
    swapSpreadPct: 0.85,
    speed: "5–20 min",
    buildSwapUrl: ({ fromCoin, toCoin, fromAmount, address }) => {
      const u = new URL("https://simpleswap.io/exchange");
      u.searchParams.set("from", fromCoin.toLowerCase());
      u.searchParams.set("to", toCoin.toLowerCase());
      u.searchParams.set("amount", String(fromAmount));
      if (address) u.searchParams.set("toAddress", address);
      return u.toString();
    },
  },
  {
    id: "exolix",
    name: "Exolix",
    swapSpreadPct: 0.6,
    speed: "5–15 min",
    buildSwapUrl: ({ fromCoin, toCoin, fromAmount, address }) => {
      const u = new URL("https://exolix.com/");
      u.searchParams.set("from", fromCoin.toUpperCase());
      u.searchParams.set("to", toCoin.toUpperCase());
      u.searchParams.set("amount", String(fromAmount));
      if (address) u.searchParams.set("address", address);
      return u.toString();
    },
  },
  {
    id: "trocador",
    name: "Trocador (Aggregator)",
    swapSpreadPct: 0.5,
    speed: "5–20 min",
    buildSwapUrl: ({ fromCoin, toCoin, fromAmount, address }) => {
      const u = new URL("https://trocador.app/en/");
      u.searchParams.set("ticker_from", fromCoin.toLowerCase());
      u.searchParams.set("ticker_to", toCoin.toLowerCase());
      u.searchParams.set("amount_from", String(fromAmount));
      if (address) u.searchParams.set("address", address);
      return u.toString();
    },
  },
];

// Simple in-memory cache for spot prices (30s TTL)
let spotCache = {
  fetchedAt: 0,
  source: "fallback",
  prices: {},
  changes: {},
};

const FALLBACK_PRICES = {
  XMR: 380,
  BTC: 49000,
  LTC: 42,
  ETH: 1580,
  USDT: 1,
  USDC: 1,
  SOL: 60,
  DOGE: 0.05,
  BCH: 280,
  ZEC: 35,
};

async function fetchJsonWithTimeout(url, opts = {}, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...opts,
      signal: ctrl.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "JetRamp/1.0",
        ...(opts.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getSpotPrices(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && spotCache.fetchedAt && now - spotCache.fetchedAt < 30_000) {
    return spotCache;
  }

  // Primary: CoinGecko keyless simple price endpoint
  try {
    const ids = COINS.map((c) => c.coingeckoId).join(",");
    const data = await fetchJsonWithTimeout(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`
    );
    const prices = {};
    const changes = {};
    for (const coin of COINS) {
      const entry = data[coin.coingeckoId];
      if (entry && typeof entry.usd === "number" && entry.usd > 0) {
        prices[coin.code] = entry.usd;
        changes[coin.code] = typeof entry.usd_24h_change === "number" ? entry.usd_24h_change : 0;
      }
    }
    if (Object.keys(prices).length >= 5) {
      spotCache = { fetchedAt: now, source: "CoinGecko Live", prices, changes };
      return spotCache;
    }
  } catch {
    // Fall through to Kraken
  }

  // Secondary: Kraken keyless public ticker
  try {
    const pairs = COINS.map((c) => c.krakenPair).join(",");
    const data = await fetchJsonWithTimeout(
      `https://api.kraken.com/0/public/Ticker?pair=${pairs}`
    );
    const result = data.result || {};
    const prices = { USDT: 1, USDC: 1 };
    const changes = {};
    for (const coin of COINS) {
      const entry = result[coin.krakenPair] || Object.entries(result).find(([k]) => k.includes(coin.code))?.[1];
      if (entry?.c?.[0]) {
        const p = Number(entry.c[0]);
        if (Number.isFinite(p) && p > 0) {
          prices[coin.code] = p;
          const open = Number(entry.o);
          changes[coin.code] = open > 0 ? ((p - open) / open) * 100 : 0;
        }
      }
    }
    if (Object.keys(prices).length >= 4) {
      spotCache = { fetchedAt: now, source: "Kraken Live", prices, changes };
      return spotCache;
    }
  } catch {
    // Fall through to cached/fallback
  }

  if (Object.keys(spotCache.prices).length > 0) {
    return { ...spotCache, source: `${spotCache.source} (cached)` };
  }
  return { fetchedAt: now, source: "Reference Fallback", prices: { ...FALLBACK_PRICES }, changes: {} };
}

// Optional live partner API quotes when deployer sets API keys in Render env vars
async function fetchOptionalLiveQuotes({ coin, amountUsd, address }) {
  const liveMap = {};

  const tasks = [];

  if (process.env.GUARDARIAN_API_KEY) {
    tasks.push(
      (async () => {
        try {
          const u = new URL("https://api-payments.guardarian.com/v1/estimate");
          u.searchParams.set("from_currency", "USD");
          u.searchParams.set("to_currency", coin);
          u.searchParams.set("from_amount", String(amountUsd));
          const d = await fetchJsonWithTimeout(u.toString(), {
            headers: { "x-api-key": process.env.GUARDARIAN_API_KEY },
          });
          if (Number(d?.value) > 0) {
            liveMap.guardarian = {
              receiveAmount: Number(d.value),
              source: "Live API Quote",
            };
          }
        } catch {
          /* ignore */
        }
      })()
    );
  }

  if (process.env.CHANGENOW_API_KEY && address) {
    tasks.push(
      (async () => {
        try {
          const u = new URL("https://api.changenow.io/v2/exchange/estimated-amount");
          u.searchParams.set("fromCurrency", "ltc");
          u.searchParams.set("toCurrency", coin.toLowerCase());
          u.searchParams.set("fromAmount", "1");
          u.searchParams.set("flow", "standard");
          const d = await fetchJsonWithTimeout(u.toString(), {
            headers: { "x-changenow-api-key": process.env.CHANGENOW_API_KEY },
          });
          if (Number(d?.toAmount) > 0) {
            liveMap.changenow_ltc_rate = Number(d.toAmount);
          }
        } catch {
          /* ignore */
        }
      })()
    );
  }

  if (process.env.EXOLIX_API_KEY) {
    tasks.push(
      (async () => {
        try {
          const u = new URL("https://api.exolix.com/api/v2/rate");
          u.searchParams.set("coinFrom", "LTC");
          u.searchParams.set("coinTo", coin);
          u.searchParams.set("amount", "1");
          const d = await fetchJsonWithTimeout(u.toString(), {
            headers: { Authorization: process.env.EXOLIX_API_KEY },
          });
          if (Number(d?.toAmount) > 0) {
            liveMap.exolix_ltc_rate = Number(d.toAmount);
          }
        } catch {
          /* ignore */
        }
      })()
    );
  }

  await Promise.all(tasks);
  return liveMap;
}

function roundTo(num, decimals) {
  const f = 10 ** decimals;
  return Math.round(num * f) / f;
}

function computeOnrampEstimate(provider, amountUsd, spotPrice) {
  const pctFeeUsd = (amountUsd * provider.feePct) / 100;
  const spreadUsd = (amountUsd * provider.spreadPct) / 100;
  const totalFeeUsd = Math.min(amountUsd * 0.4, pctFeeUsd + spreadUsd + provider.fixedUsd);
  const netUsd = Math.max(0, amountUsd - totalFeeUsd);
  const receiveAmount = spotPrice > 0 ? netUsd / spotPrice : 0;
  return {
    totalFeeUsd: roundTo(totalFeeUsd, 2),
    totalFeePct: roundTo((totalFeeUsd / amountUsd) * 100, 2),
    netUsd: roundTo(netUsd, 2),
    receiveAmount,
  };
}

export async function getQuotes({ coin: rawCoin, amount, card = "all", address = "", force = false }) {
  const coinCode = normalizeCoin(rawCoin);
  const coin = COIN_MAP[coinCode];
  const amountUsd = Math.min(50000, Math.max(1, Number(amount) || 100));
  const cardFilter = CARD_BRANDS.some((b) => b.id === card) ? card : "all";
  const cleanAddr = String(address || "").trim();

  const [spot, liveApi] = await Promise.all([
    getSpotPrices(force),
    fetchOptionalLiveQuotes({ coin: coinCode, amountUsd, address: cleanAddr }),
  ]);

  const targetSpot = spot.prices[coinCode] || FALLBACK_PRICES[coinCode] || 1;
  const ltcSpot = spot.prices.LTC || FALLBACK_PRICES.LTC;
  const quotes = [];

  // 1) Direct card-to-crypto routes for providers supporting the requested coin + card brand
  for (const p of ONRAMP_PROVIDERS) {
    if (!p.supportedCoins.includes(coinCode)) continue;
    if (cardFilter !== "all" && !p.cards.includes(cardFilter)) continue;

    const est = computeOnrampEstimate(p, amountUsd, targetSpot);
    let receiveAmount = est.receiveAmount;
    let totalFeeUsd = est.totalFeeUsd;
    let totalFeePct = est.totalFeePct;
    let quoteSource = "Live Spot Est.";

    if (liveApi[p.id]?.receiveAmount) {
      receiveAmount = liveApi[p.id].receiveAmount;
      const impliedNet = receiveAmount * targetSpot;
      totalFeeUsd = roundTo(Math.max(0, amountUsd - impliedNet), 2);
      totalFeePct = roundTo((totalFeeUsd / amountUsd) * 100, 2);
      quoteSource = liveApi[p.id].source;
    }

    const link = p.buildUrl({ coin: coinCode, amountUsd, address: cleanAddr });
    const inRange = amountUsd >= p.minUsd && amountUsd <= p.maxUsd;

    quotes.push({
      id: p.id,
      name: p.name,
      routeType: "direct",
      routeLabel: p.directXmr && coinCode === "XMR" ? "Direct Fiat → XMR*" : `Direct Card → ${coinCode}`,
      badge: p.badge,
      receiveAmount: roundTo(receiveAmount, coin.decimals),
      receiveCoin: coinCode,
      totalFeeUsd,
      totalFeePct,
      effectiveRateUsd: receiveAmount > 0 ? roundTo(amountUsd / receiveAmount, coinCode === "DOGE" ? 4 : 2) : 0,
      cards: p.cards,
      speed: p.speed,
      kyc: p.kyc,
      inRange,
      minUsd: p.minUsd,
      maxUsd: p.maxUsd,
      regionNote: p.regionNote,
      quoteSource,
      launchUrl: link.url,
      addressPrefilled: link.addressPrefilled,
      signed: link.signed,
      steps: [
        {
          label: `Buy ${coinCode} via ${p.name}`,
          url: link.url,
          detail: link.addressPrefilled
            ? `Sends directly to ${cleanAddr.slice(0, 8)}…${cleanAddr.slice(-6)}`
            : `Paste your ${coinCode} address at checkout`,
        },
      ],
    });
  }

  // 2) For privacy coins (XMR, ZEC), add smart 2-step routes: Card → LTC (low network fee) → target coin
  if (coin.swapOnlyPreferred) {
    const bridgeCoin = "LTC";
    const bridgeNetworkFeeUsd = 0.02;
    const bridgeOnramps = ONRAMP_PROVIDERS.filter(
      (p) => p.supportedCoins.includes(bridgeCoin) && (cardFilter === "all" || p.cards.includes(cardFilter))
    );

    // Choose the single best bridge onramp (preferring in-range, else lowest minimum)
    const rankedBridges = bridgeOnramps
      .map((p) => {
        const inRange = amountUsd >= p.minUsd && amountUsd <= p.maxUsd;
        return { provider: p, est: computeOnrampEstimate(p, amountUsd, ltcSpot), inRange };
      })
      .sort((a, b) => {
        if (a.inRange !== b.inRange) return a.inRange ? -1 : 1;
        if (!a.inRange && !b.inRange) return a.provider.minUsd - b.provider.minUsd;
        return b.est.receiveAmount - a.est.receiveAmount;
      });

    const bestBridge = rankedBridges[0];
    if (bestBridge) {
      for (const swap of SWAP_PROVIDERS) {
        const ltcAmount = roundTo(bestBridge.est.receiveAmount, 4);
        const ltcNetAfterTx = Math.max(0, ltcAmount * ltcSpot - bridgeNetworkFeeUsd);
        const swapSpreadPct = swap.swapSpreadPct;
        let finalTarget;
        let quoteSource = "Live Spot Est.";

        if (swap.id === "changenow" && liveApi.changenow_ltc_rate) {
          finalTarget = ltcAmount * liveApi.changenow_ltc_rate;
          quoteSource = "Live Swap Rate";
        } else if (swap.id === "exolix" && liveApi.exolix_ltc_rate) {
          finalTarget = ltcAmount * liveApi.exolix_ltc_rate;
          quoteSource = "Live Swap Rate";
        } else {
          const finalUsd = ltcNetAfterTx * (1 - swapSpreadPct / 100);
          finalTarget = targetSpot > 0 ? finalUsd / targetSpot : 0;
        }

        const totalFeeUsd = roundTo(Math.max(0, amountUsd - finalTarget * targetSpot), 2);
        const totalFeePct = roundTo((totalFeeUsd / amountUsd) * 100, 2);

        const step1 = bestBridge.provider.buildUrl({ coin: bridgeCoin, amountUsd, address: "" });
        const step2Url = swap.buildSwapUrl({
          fromCoin: bridgeCoin,
          toCoin: coinCode,
          fromAmount: ltcAmount,
          address: cleanAddr,
        });

        quotes.push({
          id: `${bestBridge.provider.id}-${swap.id}`,
          name: `${bestBridge.provider.name} → ${swap.name}`,
          routeType: "2step",
          routeLabel: `Card → ${bridgeCoin} → ${coinCode}`,
          badge: "Best Card Approval",
          receiveAmount: roundTo(finalTarget, coin.decimals),
          receiveCoin: coinCode,
          totalFeeUsd,
          totalFeePct,
          effectiveRateUsd: finalTarget > 0 ? roundTo(amountUsd / finalTarget, 2) : 0,
          cards: bestBridge.provider.cards,
          speed: `~10–25 min`,
          kyc: `${bestBridge.provider.kyc} + No-Account Swap`,
          inRange: bestBridge.inRange,
          minUsd: bestBridge.provider.minUsd,
          maxUsd: bestBridge.provider.maxUsd,
          regionNote: `Highest card approval for ${coinCode}: buy low-fee LTC via ${bestBridge.provider.name}, then auto-fill swap straight to your ${coinCode} address.`,
          quoteSource,
          launchUrl: step1.url,
          swapUrl: step2Url,
          addressPrefilled: Boolean(cleanAddr),
          signed: step1.signed,
          steps: [
            {
              label: `Step 1 · Buy ~${ltcAmount} LTC on ${bestBridge.provider.name}`,
              url: step1.url,
              detail: "Use Visa / Mastercard / Apple Pay / Google Pay; send LTC to the deposit address from Step 2.",
            },
            {
              label: `Step 2 · Swap LTC → ${coinCode} on ${swap.name}`,
              url: step2Url,
              detail: cleanAddr
                ? `Auto-fills destination ${cleanAddr.slice(0, 8)}…${cleanAddr.slice(-6)}`
                : `Enter your ${coinCode} wallet address`,
            },
          ],
        });
      }
    }
  }

  // Sort strictly by in-range first, then highest crypto received (best rate)
  quotes.sort((a, b) => {
    if (a.inRange !== b.inRange) return a.inRange ? -1 : 1;
    return b.receiveAmount - a.receiveAmount;
  });

  if (quotes.length > 0 && quotes[0].inRange) {
    quotes[0].isBest = true;
  }

  return {
    coin: { code: coin.code, name: coin.name, network: coin.network, decimals: coin.decimals, accent: coin.accent },
    amountUsd,
    cardFilter,
    spotPriceUsd: roundTo(targetSpot, targetSpot < 1 ? 4 : 2),
    spotChange24h: roundTo(spot.changes[coinCode] || 0, 2),
    priceSource: spot.source,
    updatedAt: new Date(spot.fetchedAt || Date.now()).toISOString(),
    partnerKeysActive: {
      guardarian: Boolean(process.env.GUARDARIAN_API_KEY),
      changenow: Boolean(process.env.CHANGENOW_API_KEY),
      exolix: Boolean(process.env.EXOLIX_API_KEY),
      moonpaySigned: Boolean(process.env.MOONPAY_PUBLIC_KEY && process.env.MOONPAY_SECRET_KEY),
      mercuryoSigned: Boolean(process.env.MERCURYO_WIDGET_ID && process.env.MERCURYO_SECRET),
    },
    bestQuote: quotes[0] || null,
    quotes,
  };
}
