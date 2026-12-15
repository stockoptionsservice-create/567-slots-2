
/* 567 SLOTS 2 — Emerald Temple Demo Login
   Virtual coins only. Local browser testing only.
   Demo phone: 8319283919 | OTP: 123456
*/
const DEMO_PHONE = "8319283919";
const DEMO_OTP = "123456";
const STORE_PREFIX = "567_slots2_demo_";

let user = null;
let profile = null;
let activeGame = null;
let audioCtx = null;
let muted = false;
let demoMode = true;

const games = [
  {id:"slots",name:"DRAGON TEMPLE",image:"dragon-temple.webp",tone:680},
  {id:"wheel",name:"LUCKY WHEEL",image:"lucky-wheel.webp",tone:820},
  {id:"rocket",name:"TIGER RUSH",image:"tiger-rush.webp",tone:280},
  {id:"fishing",name:"TREASURE QUEEN",image:"treasure-queen.webp",tone:430},
  {id:"poker",name:"ROYAL JACKPOT",image:"royal-jackpot.webp",tone:560}
];

const $ = id => document.getElementById(id);

function toast(t) {
  $("toast").textContent = t;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2600);
}

function setAuthMessage(t) {
  $("authMessage").textContent = t;
}

function storageKey() {
  return STORE_PREFIX + user.phone;
}

function saveProfile() {
  if (!user || !profile) return;
  localStorage.setItem(storageKey(), JSON.stringify(profile));
}

function playTone(freq=520,duration=.12,type="sine") {
  if (muted) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.connect(g);
    g.connect(audioCtx.destination);
    g.gain.setValueAtTime(.07,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
    o.start();
    o.stop(audioCtx.currentTime+duration);
  } catch(e) {}
}

function soundFor(id) {
  const g = games.find(x => x.id === id);
  playTone(g?.tone || 520,.18,id === "rocket" ? "sawtooth" : "sine");
}

document.addEventListener("pointerdown", () => {
  if (audioCtx?.state === "suspended") audioCtx.resume();
},{once:true});

document.addEventListener("click",e => {
  if (e.target.closest("button")) playTone(500,.045);
},true);

function sendOtp() {
  const phone = $("phone").value.replace(/\D/g,"");
  if (phone !== DEMO_PHONE) {
    setAuthMessage("Demo testing number: 8319283919");
    return;
  }
  setAuthMessage("Demo OTP ready: enter 123456. No SMS will be sent.");
  $("otp").value = "";
  playTone(760,.2);
}

function verifyOtp() {
  const phone = $("phone").value.replace(/\D/g,"");
  const token = $("otp").value.trim();

  if (phone !== DEMO_PHONE) {
    setAuthMessage("Please enter the registered demo number.");
    return;
  }

  if (token !== DEMO_OTP) {
    setAuthMessage("Incorrect demo OTP. Please enter 123456.");
    return;
  }

  user = {phone: DEMO_PHONE};

  const saved = localStorage.getItem(storageKey());
  if (saved) {
    try {
      profile = JSON.parse(saved);
    } catch(e) {
      profile = null;
    }
  }

  if (!profile) {
    profile = {
      username: $("playerName").value.trim() || "Player",
      coins: 1000,
      played: 0,
      records: [],
      lastDaily: ""
    };
    saveProfile();
  } else if ($("playerName").value.trim()) {
    profile.username = $("playerName").value.trim();
    saveProfile();
  }

  enterApp();
  playTone(920,.28);
}

function enterApp() {
  $("authScreen").hidden = true;
  $("app").hidden = false;
  $("welcome").textContent = profile.username;
  renderGames();
  refresh();
}

function refresh() {
  if (!profile) return;

  $("coins").textContent = Number(profile.coins).toLocaleString();
  $("coinTotal").textContent = Number(profile.coins).toLocaleString();
  $("welcome").textContent = profile.username;
  $("played").textContent = profile.played || 0;

  loadRecords();
  loadLeaderboard();
}

function renderGames() {
  $("games").innerHTML = games.map(g => `
    <article class="game-card">
      <img src="${g.image}" alt="${g.name}" loading="lazy">
      <div class="game-card-body">
        <h3>${g.name}</h3>
        <button data-game="${g.id}">ENTER WORLD ›</button>
      </div>
    </article>
  `).join("");

  document.querySelectorAll("[data-game]").forEach(b => {
    b.addEventListener("click",() => openGame(b.dataset.game));
  });
}

function openGame(id) {
  activeGame = games.find(g => g.id === id);
  if (!activeGame) return;

  soundFor(id);
  $("gameTitle").textContent = activeGame.name;
  $("gameArt").style.backgroundImage = `url('${activeGame.image}')`;
  $("gameArt").textContent = "";
  $("gameMessage").textContent = "Ready? Each round costs 10 virtual coins.";
  $("gameModal").hidden = false;
}

function closeGame() {
  $("gameModal").hidden = true;
  activeGame = null;
}

function playGame() {
  if (!activeGame || !profile) return;

  if (profile.coins < 10) {
    $("gameMessage").textContent = "Not enough virtual coins!";
    return;
  }

  $("playBtn").disabled = true;
  profile.coins -= 10;

  const reward = Math.random() < 0.45
    ? Math.floor(Math.random() * 91) + 10
    : 0;

  profile.coins += reward;
  profile.played = (profile.played || 0) + 1;

  profile.records.unshift({
    game_name: activeGame.name,
    reward,
    created_at: new Date().toISOString()
  });

  profile.records = profile.records.slice(0,10);
  saveProfile();

  $("gameMessage").textContent =
    reward > 0
      ? `You won ${reward} virtual coins!`
      : "No treasure this round. Try again!";

  $("playBtn").disabled = false;
  if (reward > 0) playTone(980,.35);
  refresh();
}

function claimDaily() {
  if (!profile) return;

  const today = new Date().toLocaleDateString("en-CA");

  if (profile.lastDaily === today) {
    toast("Daily reward already claimed today.");
    return;
  }

  profile.coins += 100;
  profile.lastDaily = today;
  saveProfile();

  toast("Daily bonus: +100 virtual coins!");
  playTone(880,.3);
  refresh();
}

function loadRecords() {
  const data = profile.records || [];
  $("played").textContent = profile.played || 0;

  $("records").innerHTML = data.length
    ? data.map(r => `
      <p>
        <span>${escapeHtml(r.game_name)}</span>
        <b>${Number(r.reward).toLocaleString()} coins</b>
      </p>
    `).join("")
    : "No games played yet.";
}

function loadLeaderboard() {
  $("leaderboard").innerHTML = `
    <p>
      <span>1. ${escapeHtml(profile.username)}</span>
      <b>${Number(profile.coins).toLocaleString()} ◆</b>
    </p>
    <small>Local demo ranking only.</small>
  `;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g,c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));
}

function logout() {
  user = null;
  profile = null;
  location.reload();
}

function nav(tab) {
  document.querySelectorAll("[data-tab]").forEach(b => {
    b.classList.toggle("active",b.dataset.tab === tab);
  });

  const map = {
    home:"Welcome to the Emerald Temple!",
    bank:`Your balance: ${profile?.coins ?? 0} virtual coins.`,
    game:"Choose a world and start a fun round.",
    earn:"Claim your daily virtual coin treasure.",
    records:"Your recent game records are below."
  };

  toast(map[tab] || map.home);

  if (tab === "records") $("recordsPanel").scrollIntoView({behavior:"smooth"});
  if (tab === "game") $("gamesSection").scrollIntoView({behavior:"smooth"});
  if (tab === "earn") $("dailyBtn").scrollIntoView({behavior:"smooth",block:"center"});
  if (tab === "bank") $("coinTotal").scrollIntoView({behavior:"smooth",block:"center"});
  if (tab === "home") window.scrollTo({top:0,behavior:"smooth"});
}

$("sendOtpBtn").addEventListener("click",sendOtp);
$("verifyBtn").addEventListener("click",verifyOtp);
$("forgotBtn").addEventListener("click",() => {
  setAuthMessage("Enter your demo number and press SEND OTP.");
});
$("logoutBtn").addEventListener("click",logout);
$("dailyBtn").addEventListener("click",claimDaily);
$("dailyBtn2").addEventListener("click",claimDaily);
$("closeGame").addEventListener("click",closeGame);
$("playBtn").addEventListener("click",playGame);

$("soundBtn").addEventListener("click",() => {
  muted = !muted;
  $("soundBtn").textContent = muted ? "♪̸" : "♫";
  toast(muted ? "Sound off" : "Sound on");
});

document.querySelectorAll("[data-tab]").forEach(b => {
  b.addEventListener("click",() => nav(b.dataset.tab));
});

$("gameModal").addEventListener("click",e => {
  if (e.target === $("gameModal")) closeGame();
});

function boot() {
  setAuthMessage("Demo login: 8319283919 | OTP: 123456");
}

boot();
