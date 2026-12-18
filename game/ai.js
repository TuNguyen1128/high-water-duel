// The Tidekeeper's brain: it scores every legal play in the open, so the
// player can read its intent from its face-up hand and counter the lane
// it wants most.
import { fitsLane, playValue, cardTitle } from "./cards.js";

// Score a candidate play the way the Keeper values it: damage first,
// then a flush, then staying alive, then keeping options open.
export function keeperScore(card, lane, keeperLife) {
  const value = playValue(card, lane);
  let score = value.damage * 10;
  if (value.flush) score += 45;
  score += value.shield * 4;
  score += value.draw * 6;
  score += value.heal * (keeperLife <= 12 ? 9 : 3);
  // Holding an ace is precious: spend it only when nothing else fits.
  if (card.rank === 1) score -= 25;
  // Prefer building a lane toward a flush the player cannot easily steal.
  score += lane.length * 2;
  return score;
}

// The Keeper's best legal move, or null when it must discard.
export function keeperBestMove(hand, lanes, keeperLife) {
  let best = null;
  hand.forEach((card, handIndex) => {
    lanes.forEach((lane, laneIndex) => {
      if (!fitsLane(card, lane)) return;
      const score = keeperScore(card, lane, keeperLife);
      if (!best || score > best.score) {
        best = { handIndex, laneIndex, card, score, value: playValue(card, lane) };
      }
    });
  });
  return best;
}

// One readable line announcing what the Keeper threatens next.
export function keeperIntent(hand, lanes, keeperLife) {
  const move = keeperBestMove(hand, lanes, keeperLife);
  if (!move) return "Intent: no lane fits — it must discard.";
  const laneName = ["North", "East", "South", "West"][move.laneIndex];
  if (move.value.flush) {
    return `Intent: ⚔ flush the ${laneName} lane with ${cardTitle(move.card)} for ${move.value.damage}!`;
  }
  if (move.value.heal && move.value.damage <= 1) {
    return `Intent: ✚ mend itself with ${cardTitle(move.card)} on the ${laneName} lane.`;
  }
  if (move.value.shield) {
    return `Intent: 🛡 raise a shield with ${cardTitle(move.card)} on the ${laneName} lane.`;
  }
  return `Intent: ⚔ strike for ${move.value.damage} with ${cardTitle(move.card)} on the ${laneName} lane.`;
}

// Which card the Keeper throws away when stuck: its least useful one,
// keeping aces and kings for later.
export function keeperDiscardIndex(hand) {
  let worst = 0;
  let worstWorth = Infinity;
  hand.forEach((card, index) => {
    let worth = card.rank;
    if (card.rank === 1) worth = 40;
    if (card.rank === 13) worth = 30;
    if (card.rank === 12) worth = 24;
    if (worth < worstWorth) {
      worstWorth = worth;
      worst = index;
    }
  });
  return worst;
}
