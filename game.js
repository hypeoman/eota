"use strict";

const ROUNDS = 10;
const MAX_SUGGESTIONS = 6;
const byId = id => document.getElementById(id);
const audio = byId("audio");
const play = byId("play");
const next = byId("next");
const answerForm = byId("answerForm");
const guess = byId("guess");
const suggestions = byId("suggestions");
const submitBtn = byId("submit");
const skipBtn = byId("skip");
const reveal = byId("reveal");
let deck, round, score, answered, matches = [], activeIndex = -1;

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function clock(seconds) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function normalize(text) {
  return text.trim().toLowerCase().replace(/['’`]/g, "").replace(/\s+/g, " ");
}

function getMatches(query) {
  const q = normalize(query);
  if (!q) return [];
  const scored = [];
  for (const ability of abilities) {
    const name = normalize(ability.name);
    const hero = normalize(ability.hero);
    let rank = -1;
    if (name.startsWith(q)) rank = 0;
    else if (name.includes(q)) rank = 1;
    else if (hero.startsWith(q)) rank = 2;
    else if (hero.includes(q)) rank = 3;
    if (rank !== -1) scored.push({ ability, rank });
  }
  scored.sort((a, b) => a.rank - b.rank || a.ability.name.localeCompare(b.ability.name));
  return scored.slice(0, MAX_SUGGESTIONS).map(item => item.ability);
}

function closeSuggestions() {
  matches = [];
  activeIndex = -1;
  suggestions.hidden = true;
  suggestions.replaceChildren();
  guess.setAttribute("aria-expanded", "false");
  guess.removeAttribute("aria-activedescendant");
}

function updateActiveSuggestion() {
  const items = suggestions.children;
  for (let i = 0; i < items.length; i++) {
    const active = i === activeIndex;
    items[i].classList.toggle("active", active);
    items[i].setAttribute("aria-selected", String(active));
  }
  if (activeIndex >= 0 && items[activeIndex]) {
    guess.setAttribute("aria-activedescendant", items[activeIndex].id);
    items[activeIndex].scrollIntoView({ block: "nearest" });
  } else {
    guess.removeAttribute("aria-activedescendant");
  }
}

function renderSuggestions() {
  if (answered) { closeSuggestions(); return; }
  matches = getMatches(guess.value);
  if (!matches.length) { closeSuggestions(); return; }
  activeIndex = 0;
  suggestions.replaceChildren(...matches.map((ability, i) => {
    const item = document.createElement("button");
    item.type = "button";
    item.id = "suggestion-" + i;
    item.className = "suggestion";
    item.setAttribute("role", "option");
    item.dataset.key = ability.key;
    item.innerHTML = '<img alt=""><span><strong></strong><small></small></span>';
    item.querySelector("img").src = "assets/icons/" + ability.key + ".png";
    item.querySelector("strong").textContent = ability.name;
    item.querySelector("small").textContent = ability.hero;
    item.onmousedown = event => event.preventDefault();
    item.onmouseenter = () => { activeIndex = i; updateActiveSuggestion(); };
    item.onclick = () => submitAnswer(ability);
    return item;
  }));
  suggestions.hidden = false;
  guess.setAttribute("aria-expanded", "true");
  updateActiveSuggestion();
}

function updatePlayer() {
  const playing = !audio.paused && !audio.ended;
  const label = playing ? "Пауза" : audio.ended ? "Послушать ещё раз" :
    audio.currentTime > 0 ? "Продолжить" : "Слушать звук";
  play.classList.toggle("playing", playing);
  play.setAttribute("aria-label", label);
  byId("playText").textContent = label;
  const duration = Number.isFinite(audio.duration) ? audio.duration : deck[round].duration;
  byId("time").textContent = clock(audio.currentTime) + " / " + clock(duration);
  const bars = byId("wave").children;
  const filled = Math.round(bars.length * audio.currentTime / duration);
  for (let i = 0; i < bars.length; i++) bars[i].classList.toggle("played", i < filled);
}

function submitAnswer(selected, skipped = false) {
  if (answered) return;
  answered = true;
  closeSuggestions();
  const correct = deck[round];
  const hit = !skipped && selected === correct;
  if (selected) guess.value = selected.name;
  guess.disabled = true;
  submitBtn.disabled = true;
  skipBtn.disabled = true;
  if (hit) score++;
  byId("score").textContent = score;
  byId("track").children[round].className = hit ? "hit" : "miss";
  byId("revealIcon").src = "assets/icons/" + correct.key + ".png";
  byId("revealName").textContent = correct.name;
  byId("revealHero").textContent = correct.hero;
  byId("revealMark").textContent = hit ? "✓" : "×";
  reveal.className = "reveal " + (hit ? "correct" : "wrong");
  reveal.hidden = false;
  byId("message").textContent = hit
    ? "Верно! " + correct.name + " (" + correct.hero + ")."
    : (skipped ? "Пропущено. " : "Неверно. ") + "Правильный ответ — " + correct.name + " (" + correct.hero + ").";
  next.textContent = round === ROUNDS - 1 ? "Показать результат" : "Следующий раунд";
  next.hidden = false;
  next.focus();
}

function showRound() {
  const correct = deck[round];
  answered = false;
  audio.pause();
  audio.src = "assets/sounds/" + correct.key + ".mp3";
  audio.load();
  byId("audioError").hidden = true;
  byId("message").textContent = "";
  next.hidden = true;
  reveal.hidden = true;
  guess.value = "";
  guess.disabled = false;
  submitBtn.disabled = false;
  skipBtn.disabled = false;
  closeSuggestions();
  byId("roundTitle").firstChild.textContent = "Раунд " + String(round + 1).padStart(2, "0") + " ";
  byId("track").children[round].className = "current";
  byId("wave").replaceChildren(...correct.bars.map(height => {
    const bar = document.createElement("span");
    bar.style.height = height + "%";
    return bar;
  }));
  updatePlayer();
}

function start() {
  deck = shuffled(abilities).slice(0, ROUNDS);
  round = score = 0;
  byId("finish").hidden = true;
  byId("game").hidden = false;
  byId("score").textContent = "0";
  byId("track").replaceChildren(...deck.map(() => document.createElement("span")));
  showRound();
}

answerForm.onsubmit = event => {
  event.preventDefault();
  if (answered) return;
  const raw = guess.value.trim();
  if (!raw) { guess.focus(); return; }
  const q = normalize(raw);
  const exact = abilities.find(item => normalize(item.name) === q);
  if (exact) {
    submitAnswer(exact);
  } else if (!suggestions.hidden && matches.length) {
    submitAnswer(matches[activeIndex >= 0 ? activeIndex : 0]);
  } else {
    submitAnswer(null);
  }
};

skipBtn.onclick = () => submitAnswer(null, true);

guess.addEventListener("input", renderSuggestions);
guess.addEventListener("focus", () => {
  if (!answered && guess.value.trim()) renderSuggestions();
});
guess.addEventListener("keydown", event => {
  if (suggestions.hidden || !matches.length) return;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex = (activeIndex + 1) % matches.length;
    updateActiveSuggestion();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex = (activeIndex - 1 + matches.length) % matches.length;
    updateActiveSuggestion();
  } else if (event.key === "Tab") {
    event.preventDefault();
    guess.value = matches[activeIndex >= 0 ? activeIndex : 0].name;
    closeSuggestions();
  } else if (event.key === "Escape") {
    event.preventDefault();
    closeSuggestions();
  }
});

document.addEventListener("click", event => {
  if (!event.target.closest(".combobox")) closeSuggestions();
});

next.onclick = () => {
  if (!answered) return;
  if (round + 1 < ROUNDS) {
    round++;
    showRound();
    play.focus();
  } else {
    audio.pause();
    byId("game").hidden = true;
    byId("finish").hidden = false;
    byId("result").textContent = score + " из " + ROUNDS;
    byId("result").focus();
  }
};

byId("again").onclick = () => { start(); play.focus(); };
byId("mute").onclick = () => {
  audio.muted = !audio.muted;
  byId("mute").setAttribute("aria-pressed", String(audio.muted));
  byId("mute").setAttribute("aria-label", audio.muted ? "Включить звук" : "Выключить звук");
  byId("muteText").textContent = audio.muted ? "Звук выключен" : "Звук включён";
};
play.onclick = async () => {
  if (!audio.paused) { audio.pause(); return; }
  byId("audioError").hidden = true;
  try {
    if (audio.error) audio.load();
    await audio.play();
  } catch (error) {
    if (error.name !== "AbortError") {
      byId("audioError").textContent = "Не удалось воспроизвести запись. Попробуй ещё раз.";
      byId("audioError").hidden = false;
    }
  }
};
for (const event of ["timeupdate", "play", "pause", "ended", "loadedmetadata"]) {
  audio.addEventListener(event, updatePlayer);
}
start();
