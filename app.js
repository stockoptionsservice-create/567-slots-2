
const $ = (id) => document.getElementById(id);

let supabaseClient;
let session = null;
let busy = false;

async function api(path, body = {}) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + session.access_token
    },
    body: JSON.stringify(body)
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function refreshProfile() {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("username, coins, role")
    .eq("id", session.user.id)
    .single();

  if (error) throw error;

  $("balance").textContent = "Coins: " + data.coins;
  $("welcome").textContent = "Welcome " + (data.username || "Player");
}

async function showSession(newSession) {
  session = newSession;
  $("auth").hidden = !!session;
  $("gameArea").hidden = !session;

  if (session) {
    try {
      await refreshProfile();
      await loadHistory();
    } catch (error) {
      $("message").textContent = error.message;
    }
  }
}

async function signup() {
  const email = $("email").value.trim();
  const password = $("password").value;

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email, password
    });
    if (error) throw error;

    $("authMessage").textContent = data.session
      ? "Account created!"
      : "Account created. Check your email to confirm, then log in.";

    if (data.session) await showSession(data.session);
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
}

async function login() {
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });
    if (error) throw error;
    await showSession(data.session);
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
}

async function play(game) {
  if (!session || busy) return;
  busy = true;
  $("result").textContent = "Playing...";
  document.querySelectorAll("[data-game]").forEach(b => b.disabled = true);

  try {
    const data = await api("play", { game, bet: 10 });
    $("result").textContent =
      data.message + " | Net: " + data.net_change + " coins";
    await refreshProfile();
    await loadHistory();
  } catch (error) {
    $("result").textContent = error.message;
  } finally {
    busy = false;
    document.querySelectorAll("[data-game]").forEach(b => b.disabled = false);
  }
}

async function claimBonus() {
  try {
    const data = await api("daily-bonus");
    $("message").textContent = data.message;
    await refreshProfile();
  } catch (error) {
    $("message").textContent = error.message;
  }
}

async function loadHistory() {
  const { data, error } = await supabaseClient
    .from("game_history")
    .select("game, bet, payout, created_at")
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) throw error;

  $("history").innerHTML = "";
  data.forEach(item => {
    const row = document.createElement("div");
    row.textContent =
      item.game + " · Bet " + item.bet +
      " · Payout " + item.payout +
      " · " + new Date(item.created_at).toLocaleString();
    $("history").appendChild(row);
  });

  if (!data.length) $("history").textContent = "No games played yet.";
}

async function logout() {
  await supabaseClient.auth.signOut();
  await showSession(null);
}

async function start() {
  try {
    const configResponse = await fetch("/api/config");
    const config = await configResponse.json();

    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      throw new Error("Supabase configuration is missing on server.");
    }

    supabaseClient = window.supabase.createClient(
      config.supabaseUrl,
      config.supabaseAnonKey
    );

    $("signup").onclick = signup;
    $("login").onclick = login;
    $("logout").onclick = logout;
    $("bonusButton").onclick = claimBonus;
    $("historyButton").onclick = loadHistory;

    document.querySelectorAll("[data-game]").forEach(button => {
      button.onclick = () => play(button.dataset.game);
    });

    const { data } = await supabaseClient.auth.getSession();
    await showSession(data.session);

    supabaseClient.auth.onAuthStateChange((_event, newSession) => {
      session = newSession;
      showSession(newSession);
    });
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
}

start();
