function openGame(name, category) {
  currentGame = { name, category };

  showMessage("gameTitle", name);

  const stage = $("gameStage");
  if (stage) {
    stage.replaceChildren();

    const icon = document.createElement("div");
    icon.className = "stageOrb";
    icon.textContent = ({
      Slots: "🎰",
      Wheel: "🎡",
      Rocket: "🚀",
      Fishing: "🐟"
    })[category] || "🎮";

    const heading = document.createElement("h2");
    heading.textContent = name;

    const description = document.createElement("p");
    description.textContent = playableGames[category]
      ? "Ready to play with virtual coins?"
      : "This game is coming soon.";

    stage.append(icon, heading, description);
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

  setTimeout(() => {
    $("gamePanel")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }, 100);
}
