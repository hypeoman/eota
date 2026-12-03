"use strict";

const ROUNDS = 10;
const byId = id => document.getElementById(id);
const audio = byId("audio");
const play = byId("play");
const next = byId("next");
const choices = byId("choices");
let deck, round, score, answered;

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

function choose(selected, pressed) {
  if (answered) return;
  answered = true;
  const correct = deck[round];
  const hit = selected === correct;
  if (hit) score++;
  byId("score").textContent = score;
  byId("track").children[round].className = hit ? "hit" : "miss";
  for (const button of choices.children) {
    button.disabled = true;
    if (button.dataset.key === correct.key) {
      button.classList.add("correct");
      button.lastElementChild.textContent = "✓";
    } else if (button === pressed) {
      button.classList.add("wrong");
      button.lastElementChild.textContent = "×";
    }
  }
  byId("message").textContent = (hit ? "Верно! " : "Правильный ответ — ") + correct.name + " (" + correct.hero + ").";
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
  byId("roundTitle").firstChild.textContent = "Раунд " + String(round + 1).padStart(2, "0") + " ";
  byId("track").children[round].className = "current";
  byId("wave").replaceChildren(...correct.bars.map(height => {
    const bar = document.createElement("span");
    bar.style.height = height + "%";
    return bar;
  }));
  updatePlayer();
  const others = shuffled(abilities.filter(item => item !== correct)).slice(0, 3);
  choices.replaceChildren(...shuffled([correct, ...others]).map((ability, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.dataset.key = ability.key;
    button.innerHTML = '<img alt=""><span><strong></strong><small></small></span><span class="key" aria-hidden="true"></span>';
    button.querySelector("img").src = "assets/icons/" + ability.key + ".png";
    button.querySelector("strong").textContent = ability.name;
    button.querySelector("small").textContent = ability.hero;
    button.lastElementChild.textContent = i + 1;
    button.onclick = () => choose(ability, button);
    return button;
  }));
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
document.addEventListener("keydown", event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || byId("game").hidden) return;
  if (/^[1-4]$/.test(event.key)) choices.children[Number(event.key) - 1].click();
});
start();
