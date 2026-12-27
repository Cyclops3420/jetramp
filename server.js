import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import express from "express";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { controllerPath } from "@mercuryworkshop/scramjet-controller/path";
import { listPublicCoins, normalizeCoin, validateAddress } from "./lib/crypto.js";
import { CARD_BRANDS, P2P_DIRECTORY, getQuotes, getSpotPrices } from "./lib/providers.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

// Resolve bundled transport dist folders cleanly
const epoxyPath = path.dirname(require.resolve("@mercuryworkshop/epoxy-transport"));
const libcurlPath = path.dirname(require.resolve("@mercuryworkshop/libcurl-transport"));

// Configure Wisp relay with safe defaults (SSRF protection for public Render hosting)
wisp.options.allow_direct_ip = process.env.WISP_ALLOW_DIRECT_IPS === "true";
wisp.options.allow_private_ips = false;
wisp.options.allow_loopback_ips = false;
wisp.options.allow_udp_streams = false;
wisp.options.port_whitelist = [80, 443];
wisp.options.stream_limit_per_host = 40;
wisp.options.stream_limit_total = 250;
wisp.options.wisp_motd = "JetRamp Scramjet Wisp Relay";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

// Basic security headers for the shell app (proxied routes handled by Scramjet SW)
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (!req.path.startsWith("/~/sj/")) {
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
  }
  next();
});

// Static Scramjet 2.1 + Controller 0.1 + Transport bundles
// Paths match @mercuryworkshop/scramjet-controller defaults:
// /scramjet/scramjet.js, /scramjet/scramjet.wasm, /controller/controller.inject.js
app.use("/scramjet/", express.static(scramjetPath, { maxAge: "1h" }));
app.use("/controller/", express.static(controllerPath, { maxAge: "1h" }));
app.use("/epoxy/", express.static(epoxyPath, { maxAge: "1h" }));
app.use("/libcurl/", express.static(libcurlPath, { maxAge: "1h" }));

// Service Worker must never be aggressively cached and needs root scope
app.get("/sw.js", (_req, res) => {
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Service-Worker-Allowed", "/");
  res.sendFile(path.join(__dirname, "public", "sw.js"));
});

// Static frontend assets
app.use(express.static(path.join(__dirname, "public"), { maxAge: "5m" }));

// Health check for Render Blueprint
app.get("/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "jetramp",
    uptimeSec: Math.round(process.uptime()),
    wisp: "/wisp/",
    scramjetPrefix: "/~/sj/",
  });
});

// App metadata & supported coins/cards/P2P directory
app.get("/api/meta", async (_req, res) => {
  const spot = await getSpotPrices(false);
  res.json({
    coins: listPublicCoins(),
    cards: CARD_BRANDS,
    p2pDirectory: P2P_DIRECTORY,
    spot: {
      prices: spot.prices,
      changes: spot.changes,
      source: spot.source,
      updatedAt: new Date(spot.fetchedAt || Date.now()).toISOString(),
    },
    proxy: {
      engine: "Scramjet 2.1 + Epoxy TLS",
      wispPath: "/wisp/",
      prefix: "/~/sj/",
    },
  });
});

// Address validator endpoint
app.get("/api/validate", (req, res) => {
  const coin = normalizeCoin(req.query.coin || req.query.currency || "XMR");
  const address = String(req.query.address || "");
  res.json({ coin, address, ...validateAddress(coin, address) });
});

// Best-rate quote aggregator endpoint
app.get("/api/quotes", async (req, res) => {
  try {
    const coin = req.query.coin || req.query.currency || req.query.crypto || "XMR";
    const amount = req.query.amount || req.query.usd || req.query.fiat || 100;
    const card = String(req.query.card || "all").toLowerCase();
    const address = String(req.query.address || req.query.wallet || req.query.to || "");
    const force = req.query.refresh === "1";

    const result = await getQuotes({ coin, amount, card, address, force });
    res.json(result);
  } catch (err) {
    console.error("[/api/quotes] error:", err);
    res.status(502).json({ error: "Unable to fetch live quotes right now." });
  }
});

// Direct 1-click redirect endpoint: /go/:coin/:address?amount=250&card=visa
app.get(["/go/:coin/:address", "/go/:coin"], async (req, res) => {
  try {
    const coin = req.params.coin || req.query.coin || "XMR";
    const address = req.params.address || req.query.address || "";
    const amount = req.query.amount || req.query.usd || 100;
    const card = String(req.query.card || "all").toLowerCase();
    const result = await getQuotes({ coin, amount, card, address });
    if (!result.bestQuote?.launchUrl) {
      return res.redirect(302, "/");
    }
    return res.redirect(302, result.bestQuote.launchUrl);
  } catch {
    return res.redirect(302, "/");
  }
});

// SPA shell for clean payment link URLs:
//   /xmr/<address>
//   /xmr/<address>/<amount>
//   /buy/xmr/<address>
//   /?crypto=xmr&address=...&amount=250
const indexHtml = path.join(__dirname, "public", "index.html");
app.get([
  "/",
  "/proxy",
  "/p2p",
  "/buy/:coin",
  "/buy/:coin/:address",
  "/buy/:coin/:address/:amount",
  "/:coin",
  "/:coin/:address",
  "/:coin/:address/:amount",
], (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/~/sj/") || req.path.includes(".")) {
    return next();
  }
  return res.sendFile(indexHtml);
});

const server = http.createServer(app);

// Upgrade HTTP -> WebSocket for the Wisp relay at /wisp/
server.on("upgrade", (req, socket, head) => {
  try {
    const pathname = new URL(req.url || "/", "http://localhost").pathname;
    if (pathname === "/wisp/" || pathname === "/wisp") {
      wisp.routeRequest(req, socket, head);
    } else {
      socket.destroy();
    }
  } catch {
    socket.destroy();
  }
});

const PORT = Number(process.env.PORT) || 10000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`JetRamp listening on http://0.0.0.0:${PORT}`);
  console.log(`  Scramjet assets : /scramjet/ & /controller/`);
  console.log(`  Epoxy transport : /epoxy/index.mjs`);
  console.log(`  Wisp WebSocket  : /wisp/`);
});

// Graceful shutdown for Render zero-downtime deploys
process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
});
