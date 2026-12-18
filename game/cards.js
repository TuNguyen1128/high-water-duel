// Card model for High Water Duel: suits, ranks, the deck, and lane legality.
export const SUITS = [
  { glyph: "♠", name: "spades", tone: "black", shape: "spade" },
  { glyph: "♥", name: "hearts", tone: "red", shape: "heart" },
  { glyph: "♦", name: "diamonds", tone: "red", shape: "diamond" },
  { glyph: "♣", name: "clubs", tone: "black", shape: "club" },
];
export const RANK_LABEL = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const LANE_FLUSH_AT = 5;
export const START_LIFE = 30;
export const HAND_SIZE = 5;
export const FLOOD_SURGE_AT = 8;

// A tiny seeded generator so a ?seed= link replays the same duel.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}

export function buildDeck(rng) {
  const deck = [];
  for (let copy = 0; copy < 2; copy += 1) {
    for (let suit = 0; suit < 4; suit += 1) {
      for (let rank = 1; rank <= 13; rank += 1) deck.push({ rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardTitle(card) {
  return `${RANK_LABEL[card.rank - 1]} of ${SUITS[card.suit].name}`;
}

// The printed effect a card carries, shown on its face.
export function cardEffect(card) {
  if (card.rank === 1) return "wild";
  if (card.rank === 11) return "draws 1";
  if (card.rank === 12) return "mends 2";
  if (card.rank === 13) return "hits +3";
  return "";
}

export function laneTop(lane) {
  return lane[lane.length - 1];
}

// A card fits a lane when it neighbours the top rank, equals it, wraps
// A<->K, or is an ace (wild). An empty lane takes anything.
export function fitsLane(card, lane) {
  if (lane.length === 0 || card.rank === 1) return true;
  const top = laneTop(lane);
  if (top.rank === 1) return true;
  const gap = Math.abs(card.rank - top.rank);
  return gap === 0 || gap === 1 || gap === 12;
}

// What a play is worth before the flush bonus, from the attacker's side.
export function playValue(card, lane) {
  const top = lane.length ? laneTop(lane) : null;
  let damage = 1;
  if (card.rank === 13) damage += 3;
  if (top && top.suit === card.suit) damage += 2;
  const shield = top && top.rank === card.rank ? 3 : 0;
  const heal = card.rank === 12 ? 2 : 0;
  const draw = card.rank === 11 ? 1 : 0;
  const flush = lane.length + 1 >= LANE_FLUSH_AT;
  if (flush) damage += 6;
  return { damage, shield, heal, draw, flush };
}
