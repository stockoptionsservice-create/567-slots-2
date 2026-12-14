
/* 567 SLOTS 2 - Virtual Coin Game */

const SUPABASE_URL = "YOUR_SUPABASE_URL";
const SUPABASE_PUBLISHABLE_KEY = "YOUR_SUPABASE_PUBLISHABLE_KEY";

const hasConfig =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_") &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_");

const db = hasConfig
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;

let user = null;
let profile = null;
let activeGame = null;

const games = [
  {id:"slots",name:"SLOTS",emoji:"🎰",tone:680},
  {id:"wheel",name:"LUCKY WHEEL",emoji:"🎡",tone:820},
  {id:"rocket",name:"ROCKET",emoji:"🚀",tone:280},
  {id:"fishing",name:"FISHING",emoji:"🦈",tone:430},
  {id:"poker",name:"POKER",emoji:"🃏",tone:560}
];

const $ = id => document.getElementById(id);

function message(text) {
  $("authMessage").textContent = text;
}

function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2600);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

function checkDB() {
  if (!db) {
    message("Please add your Supabase URL and publishable key in app.js.");
    return false;
  }
  return true;
}

async function sendOtp() {
  if (!checkDB()) return;

  try {
    const phone = $("phone").value.trim();

    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      message("Enter number with country code. Example: +919876543210");
      return;
    }

    const {error} = await db.auth.signInWithOtp({
      phone,
      options:{shouldCreateUser:true}
    });

    if (error) throw error;

    message("OTP sent. Please check your SMS.");
  } catch(error) {
    message(error.message);
  }
}

async function verifyOtp() {
  if (!checkDB()) return;

  try {
    const phone = $("phone").value.trim();
    const token = $("otp").value.trim();

    if (!phone || !token) {
      message("Enter mobile number and OTP.");
      return;
    }

    const {data,error} = await db.auth.verifyOtp({
      phone,
      token,
      type:"sms"
    });

    if (error) throw error;

    user = data.user;

    const name = $("playerName").value.trim() || "Player";

    const {error:profileError} = await db.rpc(
      "ensure_my_profile",
      {p_username:name}
    );

    if (profileError) throw profileError;

    await enterApp();

  } catch(error) {
    message(error.message);
  }
}

async function enterApp() {
  try {
    const {data,error} = await db
      .from("profiles")
      .select("id,username,coins")
      .eq("id",user.id)
      .single();

    if (error) throw error;

    profile = data;

    $("authScreen").hidden = true;
    $("app").hidden = false;

    renderGames();
    await refresh();

  } catch(error) {
    message(error.message);
  }
}

async function refresh() {
  if (!user) return;

  try {
    const {data,error} = await db
      .from("profiles")
      .select("username,coins")
      .eq("id",user.id)
      .single();

    if (error) throw error;

    profile = {...profile,...data};

    $("coins").textContent = Number(profile.coins).toLocaleString();
    $("coinTotal").textContent = Number(profile.coins).toLocaleString();
    $("welcome").textContent = profile.username;

    await loadRecords();
    await loadLeaderboard();

  } catch(error) {
    toast(error.message);
  }
}

function renderGames() {
  $("games").innerHTML = games.map(game => `
    <article class="game-card">
      <div class="game-emoji">${game.emoji}</div>
      <h3>${game.name}</h3>
      <button data-game="${game.id}">PLAY NOW ▶</button>
    </article>
  `).join("");

  document.querySelectorAll("[data-game]").forEach(button => {
    button.addEventListener("click", () => openGame(button.dataset.game));
  });
}

function openGame(id) {
  activeGame = games.find(game => game.id === id);

  if (!activeGame) return;

  $("gameTitle").textContent = activeGame.name;
  $("gameArt").textContent = activeGame.emoji;
  $("gameMessage").textContent = "Each round costs 10 virtual coins.";
  $("gameModal").hidden = false;
}

function closeGame() {
  $("gameModal").hidden = true;
  activeGame = null;
}

async function playGame() {
  if (!activeGame || !user) return;

  $("playBtn").disabled = true;
  $("gameMessage").textContent = "Playing...";

  try {
    const {data,error} = await db.rpc("play_virtual_game", {
      p_game:activeGame.id
    });

    if (error) throw error;

    $("gameArt").textContent = activeGame.emoji + " ✨";
    $("gameMessage").textContent =
      `${data.result_text} · ${data.reward} virtual coins`;

    await refresh();

  } catch(error) {
    $("gameMessage").textContent = error.message;
  } finally {
    $("playBtn").disabled = false;
  }
}

async function claimDaily() {
  if (!user) return;

  try {
    const {data,error} = await db.rpc("claim_daily_virtual_coins");

    if (error) throw error;

    toast(`Daily bonus: +${data.coins_added} virtual coins`);
    await refresh();

  } catch(error) {
    toast(error.message);
  }
}

async function loadRecords() {
  const {data,error} = await db
    .from("game_history")
    .select("game_name,reward,created_at")
    .eq("user_id",user.id)
    .order("created_at",{ascending:false})
    .limit(10);

  if (error) {
    $("records").textContent = error.message;
    return;
  }

  $("played").textContent = data.length;

  $("records").innerHTML = data.length
    ? data.map(record => `
      <p>${escapeHtml(record.game_name)} · ${Number(record.reward)} coins</p>
    `).join("")
    : "No games played yet.";
}

async function loadLeaderboard() {
  const {data,error} = await db
    .from("leaderboard_public")
    .select("username,coins")
    .order("coins",{ascending:false})
    .limit(10);

  if (error) {
    $("leaderboard").textContent = error.message;
    return;
  }

  $("leaderboard").innerHTML = data.length
    ? data.map((player,index) => `
      <p>${index+1}. ${escapeHtml(player.username)} — ${Number(player.coins).toLocaleString()} 🪙</p>
    `).join("")
    : "No players yet.";
}

async function logout() {
  if (db) await db.auth.signOut();
  location.reload();
}

function nav(tab) {
  const messages = {
    home:"Welcome to 567 SLOTS 2.",
    bank:"Your virtual coin balance.",
    game:"Choose your game.",
    earn:"Claim your daily reward.",
    records:"Your recent game records."
  };

  toast(messages[tab] || messages.home);

  if (tab === "records") {
    $("recordsPanel").scrollIntoView({behavior:"smooth"});
  }

  if (tab === "game") {
    $("games").scrollIntoView({behavior:"smooth"});
  }
}

$("sendOtpBtn").addEventListener("click",sendOtp);
$("verifyBtn").addEventListener("click",verifyOtp);
$("forgotBtn").addEventListener("click",() => {
  message("Request a new OTP. SMS provider must be enabled in Supabase.");
});
$("logoutBtn").addEventListener("click",logout);
$("dailyBtn").addEventListener("click",claimDaily);
$("dailyBtn2").addEventListener("click",claimDaily);
$("closeGame").addEventListener("click",closeGame);
$("playBtn").addEventListener("click",playGame);

document.querySelectorAll("[data-tab]").forEach(button => {
  button.addEventListener("click",() => nav(button.dataset.tab));
});

async function boot() {
  if (!checkDB()) return;

  try {
    const {data,error} = await db.auth.getSession();

    if (error) throw error;

    if (data.session) {
      user = data.session.user;
      await enterApp();
    }
  } catch(error) {
    message(error.message);
  }
}

boot();
