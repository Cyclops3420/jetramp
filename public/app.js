/* JetRamp Frontend — 1-Click Best-Rate Router + Scramjet 2.1 Proxy Workspace */

const COIN_ALIASES = {
  monero: "XMR", xmr: "XMR",
  bitcoin: "BTC", btc: "BTC", xbt: "BTC",
  litecoin: "LTC", ltc: "LTC",
  ethereum: "ETH", eth: "ETH",
  tether: "USDT", usdt: "USDT",
  "usd-coin": "USDC", usdc: "USDC",
  solana: "SOL", sol: "SOL",
  dogecoin: "DOGE", doge: "DOGE",
  "bitcoin-cash": "BCH", bch: "BCH",
  zcash: "ZEC", zec: "ZEC",
};

const QUICK_BOOKMARKS = [
  { label: "Trocador.app", url: "https://trocador.app/en/" },
  { label: "RetoSwap (Haveno)", url: "https://retoswap.com/" },
  { label: "Bisq", url: "https://bisq.network/" },
  { label: "Monerica", url: "https://monerica.com/" },
  { label: "ChangeNOW", url: "https://changenow.io/" },
  { label: "SimpleSwap", url: "https://simpleswap.io/" },
  { label: "Hodl Hodl", url: "https://hodlhodl.com/" },
];

const state = {
  coins: [],
  p2pDirectory: [],
  spot: { prices: {}, changes: {}, source: "Loading…" },
  coin: "XMR",
  amount: 100,
  address: "",
  card: "all",
  mode: "direct", // "direct" | "proxy"
  auto: false,
  quotesData: null,
  autoTimer: null,
  autoSeconds: 4,
  proxy: {
    controller: null,
    frame: null,
    initPromise: null,
    currentUrl: "",
  },
};

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    /* ignore */
  }
  return "";
}

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2600);
}

function parseUrlParams() {
  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const q = new URLSearchParams(window.location.search);

  let coin = null;
  let address = "";
  let amount = null;
  let initialTab = "router";

  if (pathParts[0] === "proxy") {
    initialTab = "proxy";
  } else if (pathParts[0] === "p2p") {
    initialTab = "p2p";
  } else if (pathParts[0] === "buy" && pathParts[1]) {
    coin = COIN_ALIASES[pathParts[1].toLowerCase()] || null;
    if (pathParts[2]) address = decodeURIComponent(pathParts[2]);
    if (pathParts[3] && Number(pathParts[3]) > 0) amount = Number(pathParts[3]);
  } else if (pathParts[0] && COIN_ALIASES[pathParts[0].toLowerCase()]) {
    coin = COIN_ALIASES[pathParts[0].toLowerCase()];
    if (pathParts[1]) address = decodeURIComponent(pathParts[1]);
    if (pathParts[2] && Number(pathParts[2]) > 0) amount = Number(pathParts[2]);
  }

  const qCoin = q.get("crypto") || q.get("currency") || q.get("coin") || q.get("to");
  if (qCoin && COIN_ALIASES[qCoin.toLowerCase()]) coin = COIN_ALIASES[qCoin.toLowerCase()];

  const qAddr = q.get("address") || q.get("wallet") || q.get("addr");
  if (qAddr) address = qAddr.trim();

  const qAmt = Number(q.get("amount") || q.get("usd") || q.get("fiat"));
  if (Number.isFinite(qAmt) && qAmt >= 1) amount = qAmt;

  const qCard = (q.get("card") || "").toLowerCase();
  if (["all", "visa", "mastercard", "applepay", "googlepay", "amex"].includes(qCard)) {
    state.card = qCard;
  }

  const qMode = (q.get("mode") || "").toLowerCase();
  if (qMode === "proxy" || qMode === "direct") state.mode = qMode;

  state.auto = q.get("auto") === "1" || q.get("auto") === "true";
  if (coin) state.coin = coin;
  if (address) state.address = address;
  if (amount) state.amount = Math.min(50000, Math.max(1, amount));

  return { initialTab, proxyTarget: q.get("url") || "" };
}

function buildShareUrl(includeAuto = false) {
  const base = window.location.origin;
  const params = new URLSearchParams();
  if (state.amount && state.amount !== 100) params.set("amount", String(state.amount));
  if (state.card !== "all") params.set("card", state.card);
  if (state.mode !== "direct") params.set("mode", state.mode);
  if (includeAuto) params.set("auto", "1");

  const path = state.address
    ? `/${state.coin.toLowerCase()}/${encodeURIComponent(state.address.trim())}`
    : `/${state.coin.toLowerCase()}`;

  const qs = params.toString();
  return `${base}${path}${qs ? `?${qs}` : ""}`;
}

function updateShareBar() {
  $("shareUrlInput").value = buildShareUrl($("shareAutoCheck").checked);
}

function syncBrowserUrl() {
  const next = buildShareUrl(false);
  try {
    const u = new URL(next);
    window.history.replaceState(null, "", u.pathname + u.search);
  } catch {
    /* ignore */
  }
  updateShareBar();
}

function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach((b) => {
    const active = b.dataset.tab === tabName;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".view").forEach((v) => {
    v.classList.toggle("active", v.id === `view-${tabName}`);
  });
}

function updateAmountChips() {
  document.querySelectorAll(".quick-amounts .chip").forEach((c) => {
    c.classList.toggle("active", Number(c.dataset.amount) === Number(state.amount));
  });
}

function updateCardChips() {
  document.querySelectorAll(".brand-chip").forEach((b) => {
    b.classList.toggle("active", b.dataset.card === state.card);
  });
}

function updateModeUI() {
  $("modeDirectBtn").classList.toggle("active", state.mode === "direct");
  $("modeProxyBtn").classList.toggle("active", state.mode === "proxy");
  $("modeNote").textContent =
    state.mode === "direct"
      ? "Card checkouts use Direct HTTPS so Visa/Mastercard 3DS & anti-fraud work cleanly and card details never traverse the proxy."
      : "Scramjet Proxy opens target sites inside the sandboxed Wisp/Epoxy browser tab. Note: some card processors block proxied 3DS frames.";
}

function renderCoinSelectors() {
  const sel = $("coinSelect");
  sel.innerHTML = state.coins
    .map(
      (c) =>
        `<option value="${escapeHtml(c.code)}"${c.code === state.coin ? " selected" : ""}>${escapeHtml(c.code)} — ${escapeHtml(c.name)} (${escapeHtml(c.tag)})</option>`
    )
    .join("");

  const popular = ["XMR", "BTC", "LTC", "USDT", "USDC", "SOL"];
  $("coinQuickPills").innerHTML = popular
    .map(
      (code) =>
        `<button type="button" class="coin-pill${code === state.coin ? " active" : ""}" data-coin="${code}">${code}</button>`
    )
    .join("");

  $("coinQuickPills").querySelectorAll(".coin-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.coin = btn.dataset.coin;
      renderCoinSelectors();
      validateCurrentAddress();
      updateSpotReadout();
      syncBrowserUrl();
      fetchQuotes();
    });
  });
}

function updateSpotReadout() {
  const price = state.spot.prices?.[state.coin];
  const change = state.spot.changes?.[state.coin];
  if (!price) {
    $("spotReadout").textContent = `1 ${state.coin} ≈ —`;
    return;
  }
  const formatted = price < 1 ? price.toFixed(4) : price.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const chgStr = typeof change === "number" ? ` (${change >= 0 ? "+" : ""}${change.toFixed(1)}%)` : "";
  $("spotReadout").textContent = `1 ${state.coin} ≈ $${formatted}${chgStr}`;
}

let validateAbort = null;
async function validateCurrentAddress() {
  const el = $("addressStatus");
  const addr = state.address.trim();
  if (!addr) {
    el.textContent = "Optional for browsing rates · required for auto-prefill";
    el.className = "addr-status";
    return;
  }
  if (validateAbort) validateAbort.abort();
  validateAbort = new AbortController();
  try {
    const res = await fetch(
      `/api/validate?coin=${encodeURIComponent(state.coin)}&address=${encodeURIComponent(addr)}`,
      { signal: validateAbort.signal }
    );
    const data = await res.json();
    if (data.valid) {
      el.textContent = `✓ Valid ${state.coin} ${data.kind}`;
      el.className = "addr-status ok";
    } else {
      el.textContent = `✕ ${data.reason || "Invalid address format"}`;
      el.className = "addr-status bad";
    }
  } catch {
    /* aborted */
  }
}

function formatCards(cards = []) {
  const labels = {
    visa: "Visa",
    mastercard: "MC",
    applepay: "Apple Pay",
    googlepay: "G Pay",
    amex: "Amex",
  };
  return cards.map((c) => labels[c] || c).join(" · ");
}

function launchTarget(url) {
  const safe = safeHttpUrl(url);
  if (!safe) {
    showToast("Invalid launch URL");
    return;
  }
  if (state.mode === "proxy") {
    switchTab("proxy");
    navigateScramjet(safe);
  } else {
    window.open(safe, "_blank", "noopener,noreferrer");
  }
}

function renderQuotes(data) {
  state.quotesData = data;
  $("priceSourceText").textContent = data.priceSource || "Live";
  if (data.spotPriceUsd) {
    state.spot.prices[data.coin.code] = data.spotPriceUsd;
    state.spot.changes[data.coin.code] = data.spotChange24h;
    updateSpotReadout();
  }

  const best = data.bestQuote;
  const xmrNote = $("xmrNote");
  xmrNote.classList.toggle("hidden", data.coin.code !== "XMR");

  if (!best) {
    $("bestMain").innerHTML = `<p class="muted">No matching routes for this filter. Try selecting "All Cards".</p>`;
    $("bestActions").innerHTML = "";
    $("quotesList").innerHTML = "";
    $("quoteCountText").textContent = "0 routes";
    return;
  }

  const addrLabel = state.address.trim()
    ? best.addressPrefilled
      ? `Address pre-filled (${state.address.trim().slice(0, 7)}…${state.address.trim().slice(-5)})`
      : "Paste address at checkout"
    : "No address set";

  $("bestMain").innerHTML = `
    <div class="best-provider-line">
      <span class="best-provider-name">${escapeHtml(best.name)}</span>
      <span style="display:flex;gap:6px;flex-wrap:wrap">
        ${best.inRange ? "" : `<span class="tag tag-warn">Min $${best.minUsd}</span>`}
        <span class="tag tag-accent">${escapeHtml(best.quoteSource)}</span>
        <span class="tag">${escapeHtml(best.routeLabel)}</span>
      </span>
    </div>
    <div class="best-amount">${Number(best.receiveAmount).toLocaleString("en-US", { maximumFractionDigits: data.coin.decimals })}<span>${escapeHtml(best.receiveCoin)}</span></div>
    <div class="best-meta">
      <span>Effective: <strong>$${Number(best.effectiveRateUsd).toLocaleString("en-US", { maximumFractionDigits: data.coin.code === "DOGE" ? 4 : 2 })}/${escapeHtml(best.receiveCoin)}</strong></span>
      <span>Est. fees: <strong>$${best.totalFeeUsd.toFixed(2)} (${best.totalFeePct}%)</strong></span>
      <span>ETA: <strong>${escapeHtml(best.speed)}</strong></span>
      <span>${escapeHtml(addrLabel)}</span>
    </div>
  `;

  if (best.routeType === "2step" && best.steps?.length === 2) {
    $("bestActions").innerHTML = `
      <div class="step-buttons">
        <button type="button" class="btn btn-primary" data-launch="${escapeHtml(best.steps[0].url)}">1. Buy LTC (${escapeHtml(best.name.split(" → ")[0])}) →</button>
        <button type="button" class="btn btn-secondary" data-launch="${escapeHtml(best.steps[1].url)}">2. Swap LTC → ${escapeHtml(data.coin.code)} →</button>
      </div>
    `;
  } else {
    $("bestActions").innerHTML = `
      <button type="button" class="btn btn-primary btn-full" data-launch="${escapeHtml(best.launchUrl)}">
        Continue with ${escapeHtml(best.name)} · Buy ${escapeHtml(data.coin.code)} →
      </button>
    `;
  }

  $("bestActions").querySelectorAll("[data-launch]").forEach((btn) => {
    btn.addEventListener("click", () => launchTarget(btn.dataset.launch));
  });

  $("quoteCountText").textContent = `${data.quotes.length} routes ranked`;
  $("quotesList").innerHTML = data.quotes
    .map((q) => {
      const actionBtns =
        q.routeType === "2step" && q.steps?.length === 2
          ? `<button type="button" class="btn btn-primary btn-xs" data-launch="${escapeHtml(q.steps[0].url)}">Step 1</button>
             <button type="button" class="btn btn-secondary btn-xs" data-launch="${escapeHtml(q.steps[1].url)}">Step 2</button>`
          : `<button type="button" class="btn ${q.isBest ? "btn-primary" : "btn-secondary"} btn-xs" data-launch="${escapeHtml(q.launchUrl)}">Launch →</button>`;

      return `
        <article class="quote-row${q.isBest ? " is-best" : ""}${q.inRange ? "" : " out-range"}">
          <div class="quote-row-top">
            <div class="quote-name">
              <span>${escapeHtml(q.name)}</span>
              ${q.isBest ? '<span class="tag tag-accent">Best</span>' : ""}
              ${q.routeType === "2step" ? '<span class="tag tag-warn">2-Step</span>' : `<span class="tag">${escapeHtml(q.badge)}</span>`}
            </div>
            <div class="quote-receive">${Number(q.receiveAmount).toLocaleString("en-US", { maximumFractionDigits: data.coin.decimals })} ${escapeHtml(q.receiveCoin)}</div>
          </div>
          <div class="quote-row-sub">
            <span>$${q.totalFeeUsd.toFixed(2)} (${q.totalFeePct}%) · ${escapeHtml(formatCards(q.cards))} · ${escapeHtml(q.speed)}</span>
            <div class="quote-row-actions">
              <button type="button" class="btn btn-ghost btn-xs" data-proxy-open="${escapeHtml(q.swapUrl || q.launchUrl)}" title="Browse via Scramjet proxy">Proxy</button>
              ${actionBtns}
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  $("quotesList").querySelectorAll("[data-launch]").forEach((btn) => {
    btn.addEventListener("click", () => launchTarget(btn.dataset.launch));
  });
  $("quotesList").querySelectorAll("[data-proxy-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab("proxy");
      navigateScramjet(btn.dataset.proxyOpen);
    });
  });

  if (state.auto) {
    state.auto = false;
    startAutoLaunch(best);
  }
}

function startAutoLaunch(best) {
  const banner = $("autoBanner");
  const text = $("autoBannerText");
  banner.classList.remove("hidden");
  state.autoSeconds = 4;
  text.textContent = `Auto-launching best rate (${best.name}) in ${state.autoSeconds}s…`;

  clearInterval(state.autoTimer);
  state.autoTimer = setInterval(() => {
    state.autoSeconds -= 1;
    if (state.autoSeconds <= 0) {
      clearInterval(state.autoTimer);
      banner.classList.add("hidden");
      launchTarget(best.launchUrl);
    } else {
      text.textContent = `Auto-launching best rate (${best.name}) in ${state.autoSeconds}s…`;
    }
  }, 1000);

  $("autoCancelBtn").onclick = () => {
    clearInterval(state.autoTimer);
    banner.classList.add("hidden");
    showToast("Auto-launch cancelled");
  };
  $("autoNowBtn").onclick = () => {
    clearInterval(state.autoTimer);
    banner.classList.add("hidden");
    launchTarget(best.launchUrl);
  };
}

let quoteFetchSeq = 0;
async function fetchQuotes(force = false) {
  const seq = ++quoteFetchSeq;
  const params = new URLSearchParams({
    coin: state.coin,
    amount: String(state.amount),
    card: state.card,
  });
  if (state.address.trim()) params.set("address", state.address.trim());
  if (force) params.set("refresh", "1");

  try {
    const res = await fetch(`/api/quotes?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (seq !== quoteFetchSeq) return;
    renderQuotes(data);
  } catch {
    if (seq !== quoteFetchSeq) return;
    $("bestMain").innerHTML = `<p class="muted">Could not reach quote endpoint. Click Refresh to retry.</p>`;
  }
}

function renderP2PDirectory() {
  $("p2pGrid").innerHTML = state.p2pDirectory
    .map(
      (d) => `
      <article class="card p2p-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <h3>${escapeHtml(d.name)}</h3>
          <span class="tag tag-accent">${escapeHtml(d.type)}</span>
        </div>
        <p class="p2p-note">${escapeHtml(d.note)}</p>
        <div class="p2p-meta"><strong>Assets:</strong> ${escapeHtml(d.assets.join(", "))}</div>
        <div class="p2p-meta"><strong>Rails:</strong> ${escapeHtml(d.rails)}</div>
        <div class="p2p-meta"><strong>KYC:</strong> ${escapeHtml(d.kyc)}</div>
        <div class="p2p-actions">
          <button type="button" class="btn btn-primary btn-sm" data-p2p-proxy="${escapeHtml(d.url)}">Open in Scramjet</button>
          <a class="btn btn-ghost btn-sm" href="${escapeHtml(d.url)}" target="_blank" rel="noopener noreferrer">Direct ↗</a>
        </div>
      </article>
    `
    )
    .join("");

  $("p2pGrid").querySelectorAll("[data-p2p-proxy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab("proxy");
      navigateScramjet(btn.dataset.p2pProxy);
    });
  });
}

function renderBookmarks() {
  $("proxyBookmarks").innerHTML = QUICK_BOOKMARKS.map(
    (b) => `<button type="button" class="chip" data-bm="${escapeHtml(b.url)}">${escapeHtml(b.label)}</button>`
  ).join("");
  $("proxyBookmarks").querySelectorAll("[data-bm]").forEach((btn) => {
    btn.addEventListener("click", () => navigateScramjet(btn.dataset.bm));
  });
}

/* ==================== Scramjet 2.1 + Epoxy + Wisp ==================== */
function setProxyStatus(kind, label) {
  const dot = $("proxyStatusDot");
  dot.className = `proxy-lock ${kind}`;
  $("proxyStatusLabel").textContent = label;
}

async function ensureScramjet() {
  if (state.proxy.frame) return state.proxy.frame;
  if (state.proxy.initPromise) return state.proxy.initPromise;

  state.proxy.initPromise = (async () => {
    setProxyStatus("busy", "Booting Scramjet…");

    if (!("serviceWorker" in navigator)) {
      throw new Error("Service Workers require HTTPS or localhost.");
    }
    if (typeof window.$scramjetController === "undefined") {
      throw new Error("Scramjet controller API failed to load.");
    }

    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    const sw = reg.active || reg.waiting || reg.installing;
    if (!sw) throw new Error("Service Worker failed to activate.");

    // Dynamically import bundled Epoxy TLS transport (self-contained WASM)
    const { default: EpoxyTransport } = await import("/epoxy/index.mjs");
    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wispUrl = `${wsProto}//${window.location.host}/wisp/`;

    const transport = new EpoxyTransport({ wisp: wispUrl });
    const controller = new window.$scramjetController.Controller({
      serviceworker: sw,
      transport,
      config: {
        prefix: "/~/sj/",
        scramjetPath: "/scramjet/scramjet.js",
        wasmPath: "/scramjet/scramjet.wasm",
        injectPath: "/controller/controller.inject.js",
      },
      scramjetConfig: {
        flags: { sourcemaps: false },
      },
    });

    await controller.wait();
    const iframe = $("proxyFrame");
    const frame = controller.createFrame(iframe);

    state.proxy.controller = controller;
    state.proxy.frame = frame;
    $("proxyBackBtn").disabled = false;
    $("proxyFwdBtn").disabled = false;
    $("proxyReloadBtn").disabled = false;
    setProxyStatus("ready", "Scramjet Ready");
    return frame;
  })().catch((err) => {
    state.proxy.initPromise = null;
    setProxyStatus("err", "Proxy Error");
    throw err;
  });

  return state.proxy.initPromise;
}

function normalizeProxyInput(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return safeHttpUrl(trimmed);
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    return safeHttpUrl(`https://${trimmed}`);
  }
  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
}

async function navigateScramjet(rawUrl) {
  const url = normalizeProxyInput(rawUrl);
  if (!url) return;
  $("proxyUrlInput").value = url;
  state.proxy.currentUrl = url;

  try {
    const frame = await ensureScramjet();
    $("proxyEmpty").classList.add("hidden");
    $("proxyFrame").classList.remove("hidden");
    setProxyStatus("busy", "Loading…");
    frame.go(url);
    setTimeout(() => setProxyStatus("ready", "Proxied · Wisp"), 900);
  } catch (err) {
    showToast(err.message || "Could not start Scramjet proxy");
    $("proxyEmpty").classList.remove("hidden");
    $("proxyEmpty").querySelector("p").textContent =
      `${err.message || "Scramjet failed to initialize."} You can still open sites directly via the Direct button.`;
  }
}

/* ==================== Bootstrap ==================== */
async function init() {
  const { initialTab, proxyTarget } = parseUrlParams();

  $("amountInput").value = String(state.amount);
  $("addressInput").value = state.address;
  updateAmountChips();
  updateCardChips();
  updateModeUI();
  updateShareBar();
  renderBookmarks();

  // Tab bindings
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  $("openProxyQuickBtn").addEventListener("click", () => switchTab("proxy"));

  // Amount bindings
  let debounceTimer;
  const scheduleQuotes = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => fetchQuotes(), 220);
  };

  $("amountInput").addEventListener("input", (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val) && val > 0) {
      state.amount = Math.min(50000, val);
      updateAmountChips();
      syncBrowserUrl();
      scheduleQuotes();
    }
  });
  document.querySelectorAll(".quick-amounts .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.amount = Number(btn.dataset.amount);
      $("amountInput").value = String(state.amount);
      updateAmountChips();
      syncBrowserUrl();
      fetchQuotes();
    });
  });

  // Coin select
  $("coinSelect").addEventListener("change", (e) => {
    state.coin = e.target.value;
    renderCoinSelectors();
    validateCurrentAddress();
    updateSpotReadout();
    syncBrowserUrl();
    fetchQuotes();
  });

  // Address input
  $("addressInput").addEventListener("input", (e) => {
    state.address = e.target.value.trim();
    validateCurrentAddress();
    syncBrowserUrl();
    scheduleQuotes();
  });
  $("pasteAddrBtn").addEventListener("click", async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        state.address = txt.trim();
        $("addressInput").value = state.address;
        validateCurrentAddress();
        syncBrowserUrl();
        fetchQuotes();
        showToast("Address pasted");
      }
    } catch {
      showToast("Clipboard permission denied — paste manually");
    }
  });

  // Card brand filters
  document.querySelectorAll(".brand-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.card = btn.dataset.card;
      updateCardChips();
      syncBrowserUrl();
      fetchQuotes();
    });
  });

  // Launch mode
  $("modeDirectBtn").addEventListener("click", () => {
    state.mode = "direct";
    updateModeUI();
    syncBrowserUrl();
  });
  $("modeProxyBtn").addEventListener("click", () => {
    state.mode = "proxy";
    updateModeUI();
    syncBrowserUrl();
  });

  // Share link copy
  $("shareAutoCheck").addEventListener("change", updateShareBar);
  $("copyShareBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("shareUrlInput").value);
      showToast("Payment link copied!");
    } catch {
      $("shareUrlInput").select();
      showToast("Selected link — press Ctrl+C");
    }
  });

  $("refreshBtn").addEventListener("click", () => {
    showToast("Refreshing live rates…");
    fetchQuotes(true);
  });

  // Proxy browser controls
  $("proxyUrlForm").addEventListener("submit", (e) => {
    e.preventDefault();
    navigateScramjet($("proxyUrlInput").value);
  });
  $("proxyBackBtn").addEventListener("click", () => state.proxy.frame?.back());
  $("proxyFwdBtn").addEventListener("click", () => state.proxy.frame?.forward());
  $("proxyReloadBtn").addEventListener("click", () => state.proxy.frame?.reload());
  $("proxyPopoutBtn").addEventListener("click", () => {
    const u = safeHttpUrl(state.proxy.currentUrl || $("proxyUrlInput").value);
    if (u) window.open(u, "_blank", "noopener,noreferrer");
  });
  $("proxyLaunchDefaultBtn").addEventListener("click", () => navigateScramjet("https://trocador.app/en/"));

  // Load metadata + initial quotes
  try {
    const meta = await fetch("/api/meta").then((r) => r.json());
    state.coins = meta.coins || [];
    state.p2pDirectory = meta.p2pDirectory || [];
    state.spot = meta.spot || state.spot;
    $("priceSourceText").textContent = state.spot.source || "Live";
    renderCoinSelectors();
    renderP2PDirectory();
    updateSpotReadout();
  } catch {
    $("priceSourceText").textContent = "Offline fallback";
  }

  await Promise.all([validateCurrentAddress(), fetchQuotes()]);

  switchTab(initialTab);
  if (initialTab === "proxy" && proxyTarget) {
    navigateScramjet(proxyTarget);
  }
}

init();
