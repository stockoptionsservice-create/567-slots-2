
"use strict";

let sb = null;
let currentUser = null;
let currentProfile = null;
let currentGame = null;
let activeCategory = "All";

const $ = id => document.getElementById(id);

const catalog = {
  Slots: [
    "777 Mega Slots", "Gold Rush", "Diamond Spin", "Lucky Fruits",
    "Royal Casino", "Dragon Treasure", "Super Jackpot", "Neon Slots",
    "Golden Bells", "Mega Fortune", "Wild Safari", "Lucky Sevens",
    "Treasure Hunt", "Mystic Gems", "Classic Slots"
  ],
  Wheel: [
    "Lucky Wheel", "Spin Master", "Color Wheel", "Mega Wheel",
    "Fortune Circle"
  ],
  Rocket: [
    "Rocket Rise", "Space Flight", "Moon Mission", "Sky Rocket",
    "Galaxy Rush"
  ],
  Fishing: [
    "Ocean King", "Gold Fishing", "Deep Sea", "Fish Hunter",
    "Treasure Ocean"
  ],
  Cards: [
    "Teen Patti", "Blackjack", "Poker Classic", "Andar Bahar",
    "Dragon Tiger", "Rummy", "Lucky Cards", "Card Battle",
    "Royal Flush", "High Low"
  ],
  Puzzle: [
    "Block Puzzle", "Number Master", "Jewel Match",
    "Brain Challenge", "Bubble Pop"
  ],
  Racing: [
    "Turbo Racing", "Street Race", "Super Bikes"
  ],
  Adventure: [
    "Jungle Quest", "Treasure Island"
  ]
};

const playableGames = {
  Slots: "slots",
  Wheel: "wheel",
  Rocket: "rocket",
  Fishing: "fishing"
};

function showMessage(id, text) {
  const el = $(id);
  if (el) el.textContent = String(text || "");
}

function setVisible(id, visible) {
  const el = $(id);
  if (el) el.hidden = !visible;
}

async function api(path, body = {}) {
  const { data: sessionData } = await sb.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) throw new Error("Please login first.");

  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify(body)
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || "Server request failed.");
  }

  return result;
}

async function refreshProfile() {
  if (!currentUser) return;

  const { data, error } = await sb
    .from("profiles")
    .select("*")
    .eq("id", currentUser.id)
    .single();

  if (error) {
    throw new Error(
      "Player profile not found. Please contact administrator."
    );
  }

  currentProfile = data;

  const coins = Number(data.coins || 0).toLocaleString();

  showMessage("coinTop", "🪙 " + coins);
  showMessage("coinBalance", coins);
  showMessage(
    "playerName",
    data.username || currentUser.email || "Player"
  );

  setVisible("adminPanel", data.role === "admin");
}

async function loadHistory() {
  if (!currentUser) return;

  const { data, error } = await sb
    .from("game_history")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw error;

  const box = $("history");
  if (!box) return;

  box.replaceChildren();

  if (!data || data.length === 0) {
    box.textContent = "No game records yet.";
    return;
  }

  data.forEach(item => {
    const row = document.createElement("div");
    row.className = "history-item";

    const name = document.createElement("strong");
    name.textContent = String(item.game || "Game");

    const detail = document.createElement("p");
    detail.textContent =
      "Bet: " + Number(item.bet || 0) +
      " | Payout: " + Number(item.payout || 0) + " coins";

    const date = document.createElement("small");
    date.textContent = item.created_at
      ? new Date(item.created_at).toLocaleString()
      : "";

    row.append(name, detail, date);
    box.appendChild(row);
  });
}

function renderCategories() {
  const box = $("categories");
  if (!box) return;

  box.replaceChildren();

  const categories = ["All", ...Object.keys(catalog)];

  categories.forEach(category => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = category;
    button.className =
      "category-btn" +
      (activeCategory === category ? " active" : "");

    button.addEventListener("click", () => {
      activeCategory = category;
      renderCategories();
      renderGames();
    });

    box.appendChild(button);
  });
}

function renderGames() {
  const box = $("games");
  if (!box) return;

  box.replaceChildren();

  const search = ($("search")?.value || "").trim().toLowerCase();

  Object.entries(catalog).forEach(([category, names]) => {
    if (activeCategory !== "All" && activeCategory !== category) {
      return;
    }

    names.forEach(name => {
      if (!name.toLowerCase().includes(search)) return;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "game-card";

      const title = document.createElement("strong");
      title.textContent = name;

      const type = document.createElement("small");
      type.textContent = category;

      card.append(title, type);

      card.addEventListener("click", () => {
        openGame(name, category);
      });

      box.appendChild(card);
    });
  });

  if (!box.children.length) {
    box.textContent = "No games found.";
  }
}

function openGame(name, category) {
  currentGame = { name, category };

  showMessage("gameTitle", name);

  const stage = $("gameStage");
  if (stage) {
    stage.replaceChildren();

    const heading = document.createElement("h2");
    heading.textContent = name;

    const description = document.createElement("p");
    description.textContent = playableGames[category]
      ? "Ready to play with virtual coins?"
      : "This game is coming soon.";

    stage.append(heading, description);
  }

  const supported = Boolean(playableGames[category]);

  const playButton = $("playNow");
  if (playButton) playButton.disabled = !supported;

  showMessage(
    "gameMessage",
    supported
      ? "Select PLAY NOW to start."
      : "This game is coming soon."
  );

  setVisible("gamePanel", true);
}

async function playGame() {
  if (!currentGame) {
    showMessage("gameMessage", "Please select a game.");
    return;
  }

  const gameType = playableGames[currentGame.category];

  if (!gameType) {
    showMessage("gameMessage", "This game is coming soon.");
    return;
  }

  const bet = Number($("bet")?.value || 10);

  if (bet !== 10) {
    showMessage("gameMessage", "Only 10 virtual coins are supported.");
    return;
  }

  const button = $("playNow");
  if (button) button.disabled = true;

  try {
    const result = await api("play", {
      game: gameType,
      bet: 10
    });

    showMessage(
      "gameMessage",
      (result.message || "Game completed.") +
      " Payout: " + Number(result.payout || 0) + " coins."
    );

    await refreshProfile();
    await loadHistory();

  } catch (error) {
    showMessage("gameMessage", error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function enterApp(session) {
  currentUser = session?.user || null;
  currentProfile = null;

  if (!currentUser) {
    setVisible("auth", true);
    setVisible("lobby", false);
    setVisible("gamePanel", false);
    setVisible("adminPanel", false);
    return;
  }

  setVisible("auth", false);
  setVisible("lobby", true);

  try {
    await refreshProfile();
    await loadHistory();

    activeCategory = "All";
    renderCategories();
    renderGames();

    showMessage("authMessage", "");

  } catch (error) {
    showMessage("authMessage", error.message);
  }
}

async function signup() {
  const email = $("email")?.value.trim();
  const password = $("password")?.value;

  if (!email || !password) {
    showMessage("authMessage", "Enter your email and password.");
    return;
  }

  if (password.length < 6) {
    showMessage("authMessage", "Password must be at least 6 characters.");
    return;
  }

  const button = $("signup");
  if (button) button.disabled = true;

  try {
    const { data, error } = await sb.auth.signUp({
      email,
      password
    });

    if (error) throw error;

    if (data.session) {
      await enterApp(data.session);
    } else {
      showMessage(
        "authMessage",
        "Account created. Check your email, verify it, then login."
      );
    }

  } catch (error) {
    showMessage("authMessage", error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function login() {
  const email = $("email")?.value.trim();
  const password = $("password")?.value;

  if (!email || !password) {
    showMessage("authMessage", "Enter your email and password.");
    return;
  }

  const button = $("login");
  if (button) button.disabled = true;

  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await enterApp(data.session);

  } catch (error) {
    showMessage("authMessage", error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function logout() {
  try {
    const { error } = await sb.auth.signOut();
    if (error) throw error;

    await enterApp(null);
    showMessage("authMessage", "You are logged out.");

  } catch (error) {
    showMessage("authMessage", error.message);
  }
}

async function dailyBonus() {
  const button = $("dailyBtn");
  if (button) button.disabled = true;

  try {
    const result = await api("daily-bonus");

    showMessage(
      "gameMessage",
      result.message || "Daily bonus claimed."
    );

    await refreshProfile();

  } catch (error) {
    showMessage("gameMessage", error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function shareGame() {
  try {
    if (navigator.share) {
      await navigator.share({
        title: "567 SLOTS 2",
        text: "Come and explore 567 SLOTS 2!",
        url: location.href
      });
    } else {
      await navigator.clipboard.writeText(location.href);
      alert("Game link copied.");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      alert("Unable to share the link.");
    }
  }
}

async function adminOverview() {
  const output = $("adminOutput");
  if (!output) return;

  try {
    if (currentProfile?.role !== "admin") {
      throw new Error("Admin access denied.");
    }

    const result = await api("admin/overview");
    output.textContent = JSON.stringify(result, null, 2);

  } catch (error) {
    output.textContent = error.message;
  }
}

async function startApp() {
  try {
    const response = await fetch("/api/config");

    if (!response.ok) {
      throw new Error("Server configuration could not load.");
    }

    const config = await response.json();

    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      throw new Error("Supabase configuration is incomplete.");
    }

    if (!window.supabase) {
      throw new Error("Supabase library did not load.");
    }

    sb = window.supabase.createClient(
      config.supabaseUrl,
      config.supabaseAnonKey
    );

    if ($("signup")) $("signup").addEventListener("click", signup);
    if ($("login")) $("login").addEventListener("click", login);
    if ($("logout")) $("logout").addEventListener("click", logout);
    if ($("dailyBtn")) $("dailyBtn").addEventListener("click", dailyBonus);
    if ($("playNow")) $("playNow").addEventListener("click", playGame);
    if ($("shareBtn")) $("shareBtn").addEventListener("click", shareGame);
    if ($("adminRefresh")) {
      $("adminRefresh").addEventListener("click", adminOverview);
    }

    if ($("search")) {
      $("search").addEventListener("input", renderGames);
    }

    if ($("closeGame")) {
      $("closeGame").addEventListener("click", () => {
        setVisible("gamePanel", false);
      });
    }

    if ($("historyBtn")) {
      $("historyBtn").addEventListener("click", () => {
        loadHistory().catch(error => {
          const box = $("history");
          if (box) box.textContent = error.message;
        });
      });
    }

    // Backend currently accepts only 10 virtual coins per round.
    if ($("bet")) {
      $("bet").value = "10";
      Array.from($("bet").options).forEach(option => {
        option.disabled = option.value !== "10";
      });
    }

    const { data, error } = await sb.auth.getSession();
    if (error) throw error;

    await enterApp(data.session);

    sb.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        enterApp(session).catch(error => {
          showMessage("authMessage", error.message);
        });
      }
    });

  } catch (error) {
    showMessage("authMessage", error.message);
  }
}

document.addEventListener("DOMContentLoaded", startApp);
