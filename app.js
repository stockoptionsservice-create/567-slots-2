
    await refreshProfile();
    await loadHistory();
    renderCategories();
    renderGames();
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
}

async function signup() {
  try {
    const { data, error } = await sb.auth.signUp({
      email: $("email").value.trim(),
      password: $("password").value
    });

    if (error) throw error;

    if (data.session) {
      await enterApp(data.session);
    } else {
      $("authMessage").textContent =
        "Account created. Please confirm your email and login.";
    }
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
}

async function login() {
  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });

    if (error) throw error;
    await enterApp(data.session);
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
}

async function logout() {
  await sb.auth.signOut();
  await enterApp(null);
  $("authMessage").textContent = "Logged out.";
}

async function dailyBonus() {
  try {
    const result = await api("daily-bonus");
    message(result.message || "Daily bonus request completed.");
    await refreshProfile();
  } catch (error) {
    message(error.message);
  }
}

async function shareGame() {
  try {
    if (navigator.share) {
      await navigator.share({
        title: "567 SLOTS 2",
        url: location.href
      });
    } else {
      await navigator.clipboard.writeText(location.href);
      alert("Link copied.");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      alert("Unable to share link.");
    }
  }
}

async function adminOverview() {
  try {
    const result = await api("admin/overview");
    $("adminOutput").textContent =
      JSON.stringify(result, null, 2);
  } catch (error) {
    $("adminOutput").textContent =
      "Admin API not ready: " + error.message;
  }
}

async function startApp() {
  try {
    const response = await fetch("/api/config");
    if (!response.ok) throw new Error("Server configuration unavailable.");

    const config = await response.json();

    sb = window.supabase.createClient(
      config.supabaseUrl,
      config.supabaseAnonKey
    );

    $("signup").onclick = signup;
    $("login").onclick = login;
    $("logout").onclick = logout;
    $("dailyBtn").onclick = dailyBonus;
    $("playNow").onclick = playGame;
    $("search").oninput = renderGames;
    $("shareBtn").onclick = shareGame;
    $("adminRefresh").onclick = adminOverview;

    $("closeGame").onclick = () => {
      $("gamePanel").hidden = true;
    };

    $("historyBtn").onclick = () => {
      loadHistory().catch(error => message(error.message));
    };

    const { data } = await sb.auth.getSession();
    await enterApp(data.session);

    sb.auth.onAuthStateChange((_event, newSession) => {
      enterApp(newSession);
    });

  } catch (error) {
    $("authMessage").textContent = error.message;
  }
}

document.addEventListener("DOMContentLoaded", startApp);
