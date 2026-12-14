
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(helmet({
  contentSecurityPolicy: false
}));
app.use(express.json({ limit: "20kb" }));

const PORT = process.env.PORT || 3000;
const URL = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !ANON || !SERVICE) {
  throw new Error("Missing Supabase environment variables.");
}

const adminClient = createClient(URL, SERVICE, {
  auth: { persistSession: false }
});

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false
});

app.use("/api", limiter);

app.get("/api/config", (_req, res) => {
  res.json({
    supabaseUrl: URL,
    supabaseAnonKey: ANON
  });
});

async function requireUser(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ")
      ? header.slice(7)
      : "";

    if (!token) return res.status(401).json({ error: "Login required." });

    const { data, error } = await adminClient.auth.getUser(token);
    if (error || !data.user) {
      return res.status(401).json({ error: "Invalid login session." });
    }

    req.user = data.user;
    next();
  } catch {
    res.status(500).json({ error: "Authentication failed." });
  }
}

app.post("/api/play", requireUser, async (req, res) => {
  const { game, bet } = req.body || {};
  const allowed = ["slots", "wheel", "fishing", "rocket"];

  if (!allowed.includes(game) || bet !== 10) {
    return res.status(400).json({ error: "Invalid game or bet." });
  }

  try {
    const { data, error } = await adminClient.rpc("play_game", {
      p_user_id: req.user.id,
      p_game: game,
      p_bet: bet
    });

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error("Play error:", error.message);
    res.status(400).json({ error: "Game could not be completed." });
  }
});

app.post("/api/daily-bonus", requireUser, async (req, res) => {
  try {
    const { data, error } = await adminClient.rpc("claim_daily_bonus", {
      p_user_id: req.user.id
    });

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error("Bonus error:", error.message);
    res.status(400).json({ error: "Daily bonus could not be claimed." });
  }
});

app.use(express.static(__dirname));

app.get("*", (_req, res) => {
  res.sendFile(__dirname + "/index.html");
});

app.listen(PORT, () => {
  console.log("567 SLOTS 2 server running on port " + PORT);
});
