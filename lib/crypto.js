export const COINS = [
  {
    code: "XMR",
    name: "Monero",
    network: "Monero Mainnet",
    coingeckoId: "monero",
    krakenPair: "XXMRZUSD",
    decimals: 6,
    accent: "#ff6600",
    tag: "Privacy · 2-Step or Direct",
    example: "48edfHu7V9Z84YzzMa6fUueoELZ9ZRXq9VetWzYGzKt52XU5xvqgzYnDK9URnRoJMk1j8nLwEVsaSWJ4fhdUyZijBGUicoD",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a Monero (XMR) address" };
      if (/^4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}$/.test(addr)) {
        return { valid: true, kind: "Standard Address" };
      }
      if (/^8[0-9AB][1-9A-HJ-NP-Za-km-z]{93}$/.test(addr)) {
        return { valid: true, kind: "Subaddress" };
      }
      if (/^4[0-9AB][1-9A-HJ-NP-Za-km-z]{104}$/.test(addr)) {
        return { valid: true, kind: "Integrated Address" };
      }
      return {
        valid: false,
        reason: "Expected a 95-char (4…/8…) or 106-char (4…) Monero mainnet address",
      };
    },
    swapOnlyPreferred: true,
  },
  {
    code: "BTC",
    name: "Bitcoin",
    network: "Bitcoin Mainnet",
    coingeckoId: "bitcoin",
    krakenPair: "XXBTZUSD",
    decimals: 6,
    accent: "#f7931a",
    tag: "Direct Card Onramp",
    example: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a Bitcoin (BTC) address" };
      if (/^(bc1)[0-9a-z]{25,87}$/i.test(addr)) {
        return { valid: true, kind: addr.toLowerCase().startsWith("bc1p") ? "Taproot (Bech32m)" : "Native SegWit (Bech32)" };
      }
      if (/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(addr)) {
        return { valid: true, kind: addr.startsWith("3") ? "P2SH Address" : "Legacy P2PKH" };
      }
      return { valid: false, reason: "Expected a bc1…, 1…, or 3… Bitcoin mainnet address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "LTC",
    name: "Litecoin",
    network: "Litecoin Mainnet",
    coingeckoId: "litecoin",
    krakenPair: "XLTCZUSD",
    decimals: 5,
    accent: "#345d9d",
    tag: "Ultra-Low Fee Rail",
    example: "ltc1qw508d6qejxtdg4y5r3zarvary0c5xw7kgmn4n9",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a Litecoin (LTC) address" };
      if (/^(ltc1)[0-9a-z]{25,87}$/i.test(addr)) {
        return { valid: true, kind: "Native SegWit (Bech32)" };
      }
      if (/^[LM3][a-km-zA-HJ-NP-Z1-9]{26,33}$/.test(addr)) {
        return { valid: true, kind: "Legacy / P2SH Address" };
      }
      return { valid: false, reason: "Expected an ltc1…, L…, or M… Litecoin address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "ETH",
    name: "Ethereum",
    network: "Ethereum (ERC-20)",
    coingeckoId: "ethereum",
    krakenPair: "XETHZUSD",
    decimals: 5,
    accent: "#627eea",
    tag: "Direct Card Onramp",
    example: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter an Ethereum (ETH) address" };
      if (/^0x[0-9a-fA-F]{40}$/.test(addr)) return { valid: true, kind: "EVM Address" };
      return { valid: false, reason: "Expected a 0x… 40-hex EVM address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "USDT",
    name: "Tether USD",
    network: "ERC-20 / TRC-20 / SOL",
    coingeckoId: "tether",
    krakenPair: "USDTZUSD",
    decimals: 2,
    accent: "#26a17b",
    tag: "Stablecoin",
    example: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a USDT address" };
      if (/^0x[0-9a-fA-F]{40}$/.test(addr)) return { valid: true, kind: "ERC-20 / EVM Address" };
      if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(addr)) return { valid: true, kind: "TRC-20 (TRON) Address" };
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return { valid: true, kind: "SPL (Solana) Address" };
      return { valid: false, reason: "Expected an EVM (0x…), TRON (T…), or Solana address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "USDC",
    name: "USD Coin",
    network: "ERC-20 / Base / SOL",
    coingeckoId: "usd-coin",
    krakenPair: "USDCUSD",
    decimals: 2,
    accent: "#2775ca",
    tag: "Stablecoin",
    example: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a USDC address" };
      if (/^0x[0-9a-fA-F]{40}$/.test(addr)) return { valid: true, kind: "EVM Address" };
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return { valid: true, kind: "SPL (Solana) Address" };
      return { valid: false, reason: "Expected an EVM (0x…) or Solana address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "SOL",
    name: "Solana",
    network: "Solana Mainnet",
    coingeckoId: "solana",
    krakenPair: "SOLUSD",
    decimals: 4,
    accent: "#14f195",
    tag: "Direct Card Onramp",
    example: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a Solana (SOL) address" };
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return { valid: true, kind: "Base58 Address" };
      return { valid: false, reason: "Expected a 32–44 character base58 Solana address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "DOGE",
    name: "Dogecoin",
    network: "Dogecoin Mainnet",
    coingeckoId: "dogecoin",
    krakenPair: "XDGUSD",
    decimals: 2,
    accent: "#c2a633",
    tag: "Direct Card Onramp",
    example: "D7Y55r6hNkcqDVvGXN4k2oZ7hB4hG3X2wQ",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a Dogecoin (DOGE) address" };
      if (/^[DA9][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(addr)) return { valid: true, kind: "Mainnet Address" };
      return { valid: false, reason: "Expected a D…, A…, or 9… Dogecoin address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "BCH",
    name: "Bitcoin Cash",
    network: "Bitcoin Cash Mainnet",
    coingeckoId: "bitcoin-cash",
    krakenPair: "BCHUSD",
    decimals: 5,
    accent: "#0ac18e",
    tag: "Low-Fee Onramp",
    example: "bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a Bitcoin Cash (BCH) address" };
      if (/^(bitcoincash:)?[qp][0-9a-z]{41}$/i.test(addr)) return { valid: true, kind: "CashAddr" };
      if (/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(addr)) return { valid: true, kind: "Legacy Address" };
      return { valid: false, reason: "Expected a CashAddr (q…/p…) or legacy BCH address" };
    },
    swapOnlyPreferred: false,
  },
  {
    code: "ZEC",
    name: "Zcash",
    network: "Zcash Mainnet",
    coingeckoId: "zcash",
    krakenPair: "XZECZUSD",
    decimals: 5,
    accent: "#f4b728",
    tag: "Privacy · Swap or Direct",
    example: "t1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU",
    validate: (addr) => {
      if (!addr) return { valid: false, reason: "Enter a Zcash (ZEC) address" };
      if (/^t[13][a-km-zA-HJ-NP-Z1-9]{33}$/.test(addr)) return { valid: true, kind: "Transparent (t-addr)" };
      if (/^u1[0-9a-z]{60,}$/i.test(addr)) return { valid: true, kind: "Unified Address (u-addr)" };
      if (/^zs1[0-9a-z]{75}$/i.test(addr)) return { valid: true, kind: "Sapling Shielded (z-addr)" };
      return { valid: false, reason: "Expected a t1…/t3…, zs1…, or u1… Zcash address" };
    },
    swapOnlyPreferred: true,
  },
];

export const COIN_ALIASES = {
  monero: "XMR",
  xmr: "XMR",
  bitcoin: "BTC",
  btc: "BTC",
  xbt: "BTC",
  litecoin: "LTC",
  ltc: "LTC",
  ethereum: "ETH",
  eth: "ETH",
  tether: "USDT",
  usdt: "USDT",
  "usd-coin": "USDC",
  usdc: "USDC",
  solana: "SOL",
  sol: "SOL",
  dogecoin: "DOGE",
  doge: "DOGE",
  "bitcoin-cash": "BCH",
  bch: "BCH",
  zcash: "ZEC",
  zec: "ZEC",
};

export const COIN_MAP = Object.fromEntries(COINS.map((c) => [c.code, c]));

export function normalizeCoin(input) {
  if (!input || typeof input !== "string") return "XMR";
  const key = input.trim().toLowerCase();
  return COIN_ALIASES[key] || "XMR";
}

export function validateAddress(coinCode, address) {
  const coin = COIN_MAP[normalizeCoin(coinCode)];
  if (!coin) return { valid: false, reason: "Unsupported currency" };
  return coin.validate((address || "").trim());
}

export function listPublicCoins() {
  return COINS.map(({ validate, ...rest }) => rest);
}
