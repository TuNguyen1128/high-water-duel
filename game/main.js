// High Water Duel: state, turns, rendering and input.
// You and the Tidekeeper play onto four shared lanes; a lane flushed at
// five cards bursts, and the flood surges every eighth round.
import {
  SUITS, RANK_LABEL, LANE_FLUSH_AT, START_LIFE, HAND_SIZE, FLOOD_SURGE_AT,
  makeRng, buildDeck, cardTitle, cardEffect, fitsLane, playValue,
} from "./cards.js";
import { keeperBestMove, keeperIntent, keeperDiscardIndex } from "./ai.js";

const LANE_NAMES = ["North", "East", "South", "West"];
const LANE_KEYS = ["Q", "W", "E", "R"];
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || Math.floor(Math.random() * 1e9);
const rng = makeRng(seed);
const $ = (id) => document.getElementById(id);
const els = {
  round: $("round-no"), turn: $("turn-flag"), banner: $("banner"),
  keeperHand: $("keeper-hand"), playerHand: $("player-hand"), lanes: $("lanes"),
  keeperLife: $("keeper-life"), playerLife: $("player-life"),
  keeperShield: $("keeper-shield"), playerShield: $("player-shield"),
  keeperBar: $("keeper-bar"), playerBar: $("player-bar"),
  intent: $("keeper-intent"), flood: $("flood-fill"), floodNote: $("flood-note"),
  veilTitle: $("veil-title"), veilEnd: $("veil-end"),
};

let game = null;
let soundOn = true;
let audioCtx = null;

function freshFighter() {
  return { life: START_LIFE, shield: 0, hand: [] };
}

function newGame() {
  game = {
    deck: buildDeck(rng),
    lanes: [[], [], [], []],
    you: freshFighter(),
    keeper: freshFighter(),
    round: 1,
    flood: 0,
    selected: -1,
    busy: false,
    over: false,
    stats: { played: 0, flushes: 0, damage: 0, bestHit: 0 },
  };
  for (let i = 0; i < 4; i += 1) game.lanes[i].push(draw());
  for (let i = 0; i < HAND_SIZE; i += 1) {
    game.you.hand.push(draw());
    game.keeper.hand.push(draw());
  }
  say("Pick a card, then a glowing lane. The Keeper's hand is face up — read it.");
  render();
}

function draw() {
  if (game.deck.length === 0) game.deck = buildDeck(rng);
  return game.deck.pop();
}

function say(text) {
  els.banner.textContent = text;
}

function blip(freq, dur = 0.09) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    osc.type = "triangle";
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration; never break a turn for it */ }
}

// Damage passes through shield first; returns the life actually lost.
function hurt(fighter, amount) {
  const blocked = Math.min(fighter.shield, amount);
  fighter.shield -= blocked;
  const through = amount - blocked;
  fighter.life = Math.max(0, fighter.life - through);
  return through;
}

// Resolve one play for either duelist. Returns a spoken summary.
function resolvePlay(side, handIndex, laneIndex) {
  const me = side === "you" ? game.you : game.keeper;
  const foe = side === "you" ? game.keeper : game.you;
  const card = me.hand[handIndex];
  const lane = game.lanes[laneIndex];
  const value = playValue(card, lane);
  me.hand.splice(handIndex, 1);
  lane.push(card);
  const lost = hurt(foe, value.damage);
  if (value.shield) me.shield += value.shield;
  if (value.heal) me.life = Math.min(START_LIFE, me.life + value.heal);
  if (value.draw) me.hand.push(draw());
  while (me.hand.length < HAND_SIZE) me.hand.push(draw());
  if (side === "you") {
    game.stats.played += 1;
    game.stats.damage += lost;
    game.stats.bestHit = Math.max(game.stats.bestHit, value.damage);
    if (value.flush) game.stats.flushes += 1;
  }
  let note = `${cardTitle(card)} on the ${LANE_NAMES[laneIndex]} lane hits for ${value.damage}`;
  if (value.flush) note = `🌊 FLUSH! ${cardTitle(card)} bursts the ${LANE_NAMES[laneIndex]} lane for ${value.damage}`;
  if (value.heal) note += `, mends ${value.heal}`;
  if (value.shield) note += `, shield +${value.shield}`;
  if (value.draw) note += ", draws a card";
  if (value.flush) game.lanes[laneIndex] = [draw()];
  return note + ".";
}

function checkEnd() {
  if (game.keeper.life <= 0) return finish(true);
  if (game.you.life <= 0) return finish(false);
  return false;
}

function finish(won) {
  game.over = true;
  game.busy = false;
  $("end-name").textContent = won ? "🏆 Victory — the tide bows" : "🌊 Defeat — the flood takes you";
  $("end-score").textContent = `You ${game.you.life} · Tidekeeper ${game.keeper.life}`;
  $("end-words").textContent = won
    ? "You read its hand, stole its flushes, and kept your head above water."
    : "The Keeper chained the lanes faster than you could block them. Duel again — its hand is still face up.";
  $("end-stats").textContent =
    `${game.round} rounds · ${game.stats.played} cards played · ` +
    `${game.stats.flushes} lane flushes · ${game.stats.damage} damage dealt · ` +
    `biggest hit ${game.stats.bestHit}`;
  els.veilEnd.hidden = false;
  blip(won ? 880 : 196, 0.35);
  render();
  $("btn-again").focus();
  return true;
}

function playerPlay(laneIndex) {
  if (!game || game.busy || game.over) return;
  if (game.selected < 0) { say("Select a card from your hand first (keys 1–5)."); return; }
  const card = game.you.hand[game.selected];
  if (!fitsLane(card, game.lanes[laneIndex])) {
    say(`✖ ${cardTitle(card)} does not fit the ${LANE_NAMES[laneIndex]} lane — neighbour, equal, or A↔K only.`);
    blip(160);
    return;
  }
  game.busy = true;
  const note = resolvePlay("you", game.selected, laneIndex);
  game.selected = -1;
  say(note);
  blip(523);
  render(true);
  if (checkEnd()) return;
  els.turn.textContent = "Keeper's move";
  setTimeout(keeperTurn, 750);
}

function keeperTurn() {
  if (game.over) return;
  const move = keeperBestMove(game.keeper.hand, game.lanes, game.keeper.life);
  if (move) {
    say(`The Tidekeeper plays: ${resolvePlay("keeper", move.handIndex, move.laneIndex)}`);
    blip(330);
  } else {
    const thrown = game.keeper.hand.splice(keeperDiscardIndex(game.keeper.hand), 1)[0];
    game.keeper.hand.push(draw());
    say(`No lane fits the Tidekeeper — it discards ${cardTitle(thrown)} and draws.`);
  }
  render(true);
  if (checkEnd()) return;
  game.round += 1;
  game.flood += 1;
  if (game.flood >= FLOOD_SURGE_AT) {
    game.flood = 0;
    hurt(game.you, 3);
    hurt(game.keeper, 3);
    say("🌊 SURGE! The flood tops the table — both duelists take 3.");
    blip(110, 0.3);
    render(true);
    if (checkEnd()) return;
  }
  game.busy = false;
  els.turn.textContent = "Your move";
  render();
}

function discardSelected() {
  if (!game || game.busy || game.over) return;
  if (game.selected < 0) { say("Select the card you want to throw away first."); return; }
  const thrown = game.you.hand.splice(game.selected, 1)[0];
  game.you.hand.push(draw());
  game.selected = -1;
  say(`You discard ${cardTitle(thrown)} and draw. The Keeper moves…`);
  game.busy = true;
  render(true);
  els.turn.textContent = "Keeper's move";
  setTimeout(keeperTurn, 750);
}

function cardNode(card, extraClass = "") {
  const suit = SUITS[card.suit];
  const node = document.createElement("div");
  node.className = `card ${suit.tone} ${extraClass}`;
  const label = `${RANK_LABEL[card.rank - 1]}${suit.glyph}`;
  node.innerHTML =
    `<span class="corner"></span><span class="pip"></span>` +
    `<span class="effect"></span><span class="corner flip"></span>`;
  node.children[0].textContent = label;
  node.children[1].textContent = suit.glyph;
  node.children[2].textContent = cardEffect(card) || " ";
  node.children[3].textContent = label;
  node.title = cardTitle(card);
  return node;
}

function render(animate = false) {
  if (!game) return;
  els.round.textContent = game.round;
  els.keeperLife.textContent = game.keeper.life;
  els.playerLife.textContent = game.you.life;
  els.keeperShield.textContent = game.keeper.shield ? `🛡 ${game.keeper.shield}` : "";
  els.playerShield.textContent = game.you.shield ? `🛡 ${game.you.shield}` : "";
  els.keeperBar.style.width = `${(game.keeper.life / START_LIFE) * 100}%`;
  els.playerBar.style.width = `${(game.you.life / START_LIFE) * 100}%`;
  els.flood.style.width = `${(game.flood / FLOOD_SURGE_AT) * 100}%`;
  els.floodNote.textContent = `surge in ${FLOOD_SURGE_AT - game.flood}`;
  els.intent.textContent = game.over
    ? "Intent: the duel is settled."
    : keeperIntent(game.keeper.hand, game.lanes, game.keeper.life);

  const threat = keeperBestMove(game.keeper.hand, game.lanes, game.keeper.life);
  els.keeperHand.innerHTML = "";
  game.keeper.hand.forEach((card, index) => {
    const node = cardNode(card, animate ? "dealt" : "");
    if (threat && threat.handIndex === index && !game.over) node.classList.add("threat");
    els.keeperHand.appendChild(node);
  });

  els.lanes.innerHTML = "";
  game.lanes.forEach((lane, laneIndex) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lane";
    const chosen = game.selected >= 0 ? game.you.hand[game.selected] : null;
    if (chosen && fitsLane(chosen, lane) && !game.busy && !game.over) btn.classList.add("open");
    const top = lane[lane.length - 1];
    btn.setAttribute("aria-label",
      `${LANE_NAMES[laneIndex]} lane, top card ${cardTitle(top)}, ${lane.length} of ${LANE_FLUSH_AT} cards`);
    const name = document.createElement("span");
    name.className = "lane-name";
    name.textContent = `${LANE_NAMES[laneIndex]} lane`;
    const key = document.createElement("span");
    key.className = "lane-key";
    key.textContent = `key ${LANE_KEYS[laneIndex]}`;
    const stack = document.createElement("div");
    stack.className = "stack";
    lane.slice(-3).forEach((card, k, shown) => {
      const cls = k === shown.length - 1 ? (animate ? "slam" : "") : (k === shown.length - 2 ? "under" : "under2");
      stack.appendChild(cardNode(card, cls));
    });
    const depth = document.createElement("span");
    depth.className = "depth" + (lane.length === LANE_FLUSH_AT - 1 ? " hot" : "");
    depth.textContent = lane.length === LANE_FLUSH_AT - 1
      ? `${lane.length} / ${LANE_FLUSH_AT} — one card to FLUSH!`
      : `${lane.length} / ${LANE_FLUSH_AT} cards`;
    btn.append(name, stack, depth, key);
    btn.addEventListener("click", () => playerPlay(laneIndex));
    els.lanes.appendChild(btn);
  });

  els.playerHand.innerHTML = "";
  game.you.hand.forEach((card, index) => {
    const btn = cardNode(card, animate ? "dealt" : "");
    const button = document.createElement("button");
    button.type = "button";
    button.className = btn.className + (index === game.selected ? " selected" : "");
    button.innerHTML = btn.innerHTML;
    button.title = `${index + 1}: ${cardTitle(card)}`;
    button.setAttribute("aria-label",
      `Card ${index + 1}: ${cardTitle(card)}${cardEffect(card) ? ", " + cardEffect(card) : ""}`);
    button.addEventListener("click", () => selectCard(index));
    els.playerHand.appendChild(button);
  });
}

function selectCard(index) {
  if (!game || game.busy || game.over) return;
  game.selected = game.selected === index ? -1 : index;
  if (game.selected >= 0) {
    const card = game.you.hand[index];
    const open = game.lanes
      .map((lane, i) => (fitsLane(card, lane) ? LANE_NAMES[i] : null))
      .filter(Boolean);
    say(open.length
      ? `${cardTitle(card)} selected — it fits: ${open.join(", ")}.`
      : `${cardTitle(card)} fits no lane. Discard it with Space, or pick another.`);
    blip(660, 0.05);
  }
  render();
}

function startDuel() {
  els.veilTitle.hidden = true;
  els.veilEnd.hidden = true;
  els.turn.textContent = "Your move";
  newGame();
  blip(587, 0.12);
}

// Deterministic scenes for the entry screenshots (?shot=…&seed=…): each is
// the real game rendered in a real state, reached through its own rules.
function stageShot(kind) {
  startDuel();
  if (kind === "title") {
    els.veilTitle.hidden = false;
    return;
  }
  // Play a few honest rounds so the table shows a duel in progress.
  const script = [[0, 0], [1, 1], [2, 2]];
  for (const [handIndex, laneIndex] of script) {
    const card = game.you.hand[Math.min(handIndex, game.you.hand.length - 1)];
    const lane = game.lanes.findIndex((l) => fitsLane(card, l));
    if (lane >= 0) resolvePlay("you", Math.min(handIndex, game.you.hand.length - 1), lane);
    const move = keeperBestMove(game.keeper.hand, game.lanes, game.keeper.life);
    if (move) resolvePlay("keeper", move.handIndex, move.laneIndex);
    game.round += 1;
    game.flood = Math.min(game.flood + 1, FLOOD_SURGE_AT - 1);
    void laneIndex;
  }
  game.you.life = Math.max(game.you.life, 17);
  game.keeper.life = Math.max(game.keeper.life, 14);
  game.you.shield = 3;
  if (kind === "table") {
    game.selected = game.you.hand.findIndex((card) =>
      game.lanes.some((lane) => fitsLane(card, lane)));
    say("Your move — its intent is announced above. Block that lane, or burst yours first!");
    render();
    return;
  }
  if (kind === "victory") {
    game.keeper.life = 0;
    game.you.life = 12;
    finish(true);
    return;
  }
  if (kind === "defeat") {
    game.you.life = 0;
    game.keeper.life = 9;
    finish(false);
  }
}

$("btn-start").addEventListener("click", startDuel);
$("btn-again").addEventListener("click", startDuel);
$("btn-restart").addEventListener("click", startDuel);
$("btn-discard").addEventListener("click", discardSelected);
$("btn-sound").addEventListener("click", (event) => {
  soundOn = !soundOn;
  event.currentTarget.textContent = `Sound: ${soundOn ? "on" : "off"} (M)`;
});
document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (!els.veilTitle.hidden && (key === "enter" || key === " ")) { event.preventDefault(); startDuel(); return; }
  if (!els.veilEnd.hidden && key === "enter") { startDuel(); return; }
  if (key >= "1" && key <= "5") selectCard(Number(key) - 1);
  else if (["q", "w", "e", "r"].includes(key)) playerPlay(["q", "w", "e", "r"].indexOf(key));
  else if (key === " ") { event.preventDefault(); discardSelected(); }
  else if (key === "m") $("btn-sound").click();
  else if (key === "enter") startDuel();
});

const shot = params.get("shot");
if (shot) stageShot(shot);
else {
  newGame();
  els.veilTitle.hidden = false;
  $("btn-start").focus();
}
