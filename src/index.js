import express from "express";
import "dotenv/config";
import {
  migrate,
  getLastDripForAddress,
  countDripsForIpToday,
  recordDrip,
  getStats
} from "./db.js";
import { verifyTurnstile } from "./turnstile.js";
import {
  sendDrip,
  validAddress,
  faucetBalance,
  faucetAddress
} from "./faucet.js";
import { ipLimiter } from "./rateLimit.js";

const app = express();
app.set("trust proxy", 1); // Cloudflare → nginx → here
app.use(express.json({ limit: "10kb" }));
app.use(express.static("public"));

const COOLDOWN_MS = Number(process.env.COOLDOWN_HOURS) * 60 * 60 * 1000;
const MAX_PER_IP = Number(process.env.MAX_PER_IP_PER_DAY || 5);

app.get("/api/info", async (_req, res) => {
  try {
    const bal = await faucetBalance();
    res.json({
      faucetAddress,
      dripAmount: process.env.DRIP_AMOUNT_ETH,
      cooldownHours: Number(process.env.COOLDOWN_HOURS),
      chainId: Number(process.env.CHAIN_ID),
      balance: bal.toString(),
      turnstileSiteKey: process.env.TURNSTILE_SITE_KEY
    });
  } catch (err) {
    console.error("info error:", err);
    res.status(500).json({ error: "RPC unreachable" });
  }
});

app.get("/api/stats", async (_req, res) => {
  try {
    const stats = await getStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: "DB error" });
  }
});

app.post("/api/drip", ipLimiter, async (req, res) => {
  const { address, turnstileToken } = req.body || {};
  const ip = req.ip;

  if (!validAddress(address)) {
    return res.status(400).json({ error: "Invalid address" });
  }

  const captchaOk = await verifyTurnstile(turnstileToken, ip);
  if (!captchaOk) {
    return res.status(403).json({ error: "Captcha verification failed" });
  }

  const lastDrip = await getLastDripForAddress(address);
  if (lastDrip) {
    const elapsed = Date.now() - new Date(lastDrip).getTime();
    if (elapsed < COOLDOWN_MS) {
      const waitMin = Math.ceil((COOLDOWN_MS - elapsed) / 1000 / 60);
      const h = Math.floor(waitMin / 60);
      const m = waitMin % 60;
      const wait = h > 0 ? `${h}h ${m}m` : `${m}m`;
      return res.status(429).json({ error: `Cooldown active, try again in ${wait}` });
    }
  }

  const ipCount = await countDripsForIpToday(ip);
  if (ipCount >= MAX_PER_IP) {
    return res.status(429).json({ error: "IP daily limit reached" });
  }

  try {
    const { hash, value } = await sendDrip(address);
    await recordDrip({ address, ip, txHash: hash, amountWei: value });
    console.log(`Drip → ${address} | ${hash} | ip=${ip}`);
    res.json({ success: true, txHash: hash });
  } catch (err) {
    console.error("Drip failed:", err);
    res.status(500).json({
      error: "Drip failed: " + (err.shortMessage || err.message || "unknown error")
    });
  }
});

app.get("/health", (_req, res) => res.json({ ok: true }));

const port = Number(process.env.PORT || 3000);

await migrate();
app.listen(port, () => {
  console.log(`Liberty Faucet listening on :${port}`);
  console.log(`Faucet address: ${faucetAddress}`);
  console.log(`Chain ID: ${process.env.CHAIN_ID}`);
  console.log(`Drip: ${process.env.DRIP_AMOUNT_ETH} LBRTY | Cooldown: ${process.env.COOLDOWN_HOURS}h`);
});
