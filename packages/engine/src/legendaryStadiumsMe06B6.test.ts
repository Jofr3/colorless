import type { Card } from "@colorless/schema";
import { describe, expect, it } from "vitest";
import { zoneUids } from "./fixtures/fuzz";
import type { GameAction, GameState, Seat } from "./index";
import { redactGame } from "./index";
import { programFor } from "./registry";
import { simulationGaps } from "./simulationGaps";
import {
  FIXTURE_POOL,
  battler,
  benchFromDeck,
  clearBench,
  deckOf,
  driveSetup,
  ensureInDeck,
  expectErr,
  handFromDeck,
  mustApply,
  patchSide,
  roundTrip,
  setActiveFromDeck,
  setDamage,
  trainerCard,
  unprize,
} from "./testFixtures";

const PYRODUCT_TEXT =
  "Evolution Pokémon in play (both yours and your opponent's) have no Abilities.";
const SUMMIT_TEXT =
  "Whenever a {C} Pokémon (yours or your opponent's) is Knocked Out by damage from an attack from the opponent's Pokémon, that player takes 1 fewer Prize card.";
const TRENCH_TEXT =
  "Whenever a Pokémon (yours or your opponent's) is healed, double the amount of damage healed.";
const GRISHAM_TEXT = "Heal 50 damage from each Pokémon (both yours and your opponent's).";
const MEGATON_TEXT =
  "Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon, and discard a Stadium in play.";
const DEEP_SEA_DRAW =
  "Once during your turn, you may use this Ability. Draw a card. If you do, you may put a card from your hand on the bottom of your deck.";
const OCEANIC_GAIN =
  "Once during your turn, if this Pokémon is in the Active Spot, you may use this Ability. Heal 50 damage from this Pokémon.";

const stadium = (id: string, name: string, text: string): Card => ({
  ...trainerCard(id, "Stadium", text),
  name,
});
const PYRO_A = stadium("me06-094", "Legendary Pyroduct", PYRODUCT_TEXT);
const PYRO_B = stadium("me06-095", "Legendary Pyroduct", PYRODUCT_TEXT);
const SUMMIT_A = stadium("me06-096", "Legendary Summit", SUMMIT_TEXT);
const SUMMIT_B = stadium("me06-097", "Legendary Summit", SUMMIT_TEXT);
const TRENCH_A = stadium("me06-098", "Legendary Trench", TRENCH_TEXT);
const TRENCH_B = stadium("me06-099", "Legendary Trench", TRENCH_TEXT);
const BEACH_COURT = stadium(
  "sv01-167",
  "Beach Court",
  "The Retreat Cost of each Basic Pokémon in play (both yours and your opponent's) is {C} less.",
);
const GRISHAM: Card = { ...trainerCard("me06-093", "Supporter", GRISHAM_TEXT), name: "Grisham" };
const MEGATON: Card = {
  ...trainerCard("sv08-182", "Item", MEGATON_TEXT),
  name: "Megaton Blower",
};
const JELLICENT: Card = battler("me06-028", {
  name: "Jellicent",
  stage: "Stage1",
  evolveFrom: "Frillish",
  hp: 120,
  types: ["Water"],
  retreat: 2,
  abilities: [{ type: "Ability", name: "Deep Sea Draw", effect: DEEP_SEA_DRAW }],
  attacks: [{ cost: ["Water", "Colorless", "Colorless"], name: "Gentle Slap", damage: 100 }],
});
const WISHIWASHI: Card = battler("me06-029", {
  name: "Wishiwashi ex",
  hp: 260,
  types: ["Water"],
  retreat: 3,
  abilities: [{ type: "Ability", name: "Oceanic Gain", effect: OCEANIC_GAIN }],
  attacks: [{ cost: ["Water", "Water", "Water", "Colorless"], name: "Hydro Splash", damage: 220 }],
});

const WALL = "b6l-wall";
const C_EX = "b6l-colorless-ex";
const W_EX = "b6l-water-ex";
const C_MON = "b6l-colorless";

const LOCAL: Record<string, Card> = {
  ...Object.fromEntries(
    [
      PYRO_A,
      PYRO_B,
      SUMMIT_A,
      SUMMIT_B,
      TRENCH_A,
      TRENCH_B,
      BEACH_COURT,
      GRISHAM,
      MEGATON,
      JELLICENT,
      WISHIWASHI,
    ].map((card) => [card.id, card]),
  ),
  [WALL]: battler(WALL, {
    name: "B6L Wall",
    hp: 400,
    types: ["Fighting"],
    retreat: 2,
    attacks: [{ cost: [], name: "Smash", damage: 100 }],
  }),
  [C_EX]: battler(C_EX, { name: "Cmon ex", hp: 100, types: ["Colorless"] }),
  [W_EX]: battler(W_EX, { name: "Wmon ex", hp: 100, types: ["Water"] }),
  [C_MON]: battler(C_MON, { name: "Cmon", hp: 100, types: ["Colorless"] }),
};
const POOL: Record<string, Card> = { ...FIXTURE_POOL, ...LOCAL };
const DECK = deckOf({
  [PYRO_A.id]: 2,
  [PYRO_B.id]: 2,
  [SUMMIT_A.id]: 1,
  [SUMMIT_B.id]: 1,
  [TRENCH_A.id]: 1,
  [TRENCH_B.id]: 1,
  [BEACH_COURT.id]: 2,
  [GRISHAM.id]: 1,
  [MEGATON.id]: 1,
  [JELLICENT.id]: 1,
  [WISHIWASHI.id]: 1,
  [WALL]: 34,
  [C_EX]: 2,
  [W_EX]: 2,
  [C_MON]: 2,
  "fix-energy": 6,
});
const KEEP = new Set(DECK.filter((id) => id !== WALL));

/** p1 to act, on a turn that is not the first; hands, discards and Benches empty. */
function board(active: string = WALL, defender: string = WALL): GameState {
  let state = driveSetup(0xb61, { p1: DECK, p2: DECK }, { pool: POOL, first: "p2" });
  for (let i = 0; i < 3; i += 1) {
    if (state.phase.kind !== "turn:action") throw new Error(`stuck in ${state.phase.kind}`);
    state = mustApply(state, { type: "endTurn", seat: state.phase.seat }).state;
  }
  for (const seat of ["p1", "p2"] as const) {
    const side = state.players[seat];
    const inPlay = [side.active, ...side.bench].flatMap((p) =>
      p === null ? [] : [...p.stack, ...p.energy, ...p.tools],
    );
    state = patchSide(state, seat, {
      hand: [],
      active: null,
      bench: [],
      discard: [],
      deck: [...side.deck, ...side.hand, ...side.discard, ...inPlay],
    });
    state = unprize(state, seat, KEEP);
  }
  state = clearBench(setActiveFromDeck(state, "p1", active), "p1");
  return clearBench(setActiveFromDeck(state, "p2", defender), "p2");
}

function hand(state: GameState, seat: Seat, cards: readonly string[]): GameState {
  let out = state;
  for (const id of cards) out = handFromDeck(ensureInDeck(out, seat, id), seat, id, 1);
  return out;
}

const inHand = (state: GameState, seat: Seat, id: string) =>
  state.players[seat].hand.find((u) => state.cardIdByUid[u] === id) as string;
const playUid = (seat: Seat, uid: string): GameAction => ({ type: "playTrainer", seat, uid });
const ids = (state: GameState, uids: readonly string[]) =>
  uids.map((u) => state.cardIdByUid[u] as string);

/** p1 plays the pair `a` + `b` from hand: `a` is the card named in the action. */
function playPair(state: GameState, a: string, b: string, seat: Seat = "p1") {
  const ready = hand(state, seat, [a, b]);
  return mustApply(ready, playUid(seat, inHand(ready, seat, a)));
}

describe("me06 B6: the Legendary Stadiums leave simulationGaps", () => {
  it("each printing has no gap, the second printing follows the first, and each is played as a pair", () => {
    for (const [a, b] of [
      [PYRO_A, PYRO_B],
      [SUMMIT_A, SUMMIT_B],
      [TRENCH_A, TRENCH_B],
    ] as const) {
      expect(simulationGaps(a), a.id).toEqual([]);
      expect(simulationGaps(b), b.id).toEqual([]);
      expect(programFor(b.id)).toBe(programFor(a.id));
      expect(programFor(a.id)?.stadium?.playedAsPair).toBe(true);
    }
  });
});

describe("the Legendary pair: 2 different Legendary <Name> from your hand played as 1 Stadium card", () => {
  it("reading: both cards leave the hand and form the one Stadium in play; the engine picks the partner, every copy of the other printing being alike", () => {
    const before = hand(board(), "p1", [PYRO_A.id, PYRO_B.id]);
    const a = inHand(before, "p1", PYRO_A.id);
    const b = inHand(before, "p1", PYRO_B.id);
    const out = mustApply(before, playUid("p1", a));
    expect(out.state.stadium).toEqual({ uid: a, owner: "p1", partnerUid: b });
    expect(out.state.players.p1.hand).toEqual([]);
    expect(out.state.allowances.stadiumPlayed).toBe(true);
    expect(out.events).toContainEqual({
      type: "TRAINER_PLAYED",
      seat: "p1",
      uid: a,
      trainerType: "Stadium",
    });
    expect(zoneUids(out.state)).toEqual(zoneUids(before));
    expect(roundTrip(out.state)).toEqual(out.state);
  });

  it("either printing may be the card played", () => {
    const out = playPair(board(), PYRO_B.id, PYRO_A.id);
    expect(ids(out.state, [out.state.stadium?.uid ?? ""])).toEqual([PYRO_B.id]);
    expect(ids(out.state, [out.state.stadium?.partnerUid ?? ""])).toEqual([PYRO_A.id]);
  });

  it("reading: one card alone, or two copies of the same printing, cannot be played", () => {
    const alone = hand(board(), "p1", [PYRO_A.id]);
    expectErr(alone, playUid("p1", inHand(alone, "p1", PYRO_A.id)), "PLAY_CONDITION_NOT_MET");
    const twins = hand(board(), "p1", [PYRO_A.id, PYRO_A.id]);
    expectErr(twins, playUid("p1", inHand(twins, "p1", PYRO_A.id)), "PLAY_CONDITION_NOT_MET");
    const mixed = hand(board(), "p1", [PYRO_A.id, SUMMIT_B.id]);
    expectErr(mixed, playUid("p1", inHand(mixed, "p1", PYRO_A.id)), "PLAY_CONDITION_NOT_MET");
  });

  it("the turn HUD greys a lone Legendary card with its reason and offers a pair", () => {
    const trainersOf = (state: GameState) => {
      const phase = redactGame(state, "p1").phase;
      if (phase.kind !== "turn:action") throw new Error(phase.kind);
      return phase.trainers;
    };
    const alone = hand(board(), "p1", [PYRO_A.id]);
    expect(trainersOf(alone)).toEqual([
      expect.objectContaining({
        name: "Legendary Pyroduct",
        disabled: true,
        reason: "Only with a second, different Legendary Pyroduct",
      }),
    ]);
    const pair = hand(board(), "p1", [PYRO_A.id, PYRO_B.id]);
    expect(trainersOf(pair).map((t) => t.disabled)).toEqual([false, false]);
  });

  it("both cards are public on the wire while the Stadium is in play", () => {
    const out = playPair(board(), PYRO_A.id, PYRO_B.id).state;
    for (const seat of ["p1", "p2"] as const) {
      const view = redactGame(out, seat).board;
      expect(view.stadium?.cardId).toBe(PYRO_A.id);
      expect(view.stadiumPartner?.cardId).toBe(PYRO_B.id);
    }
    expect(redactGame(board(), "p1").board).not.toHaveProperty("stadiumPartner");
  });

  it("replaced by the opponent's Stadium, both cards go to the owner's discard pile", () => {
    let state = playPair(board(), PYRO_A.id, PYRO_B.id).state;
    const pair = [state.stadium?.uid, state.stadium?.partnerUid];
    state = mustApply(state, { type: "endTurn", seat: "p1" }).state;
    state = hand(state, "p2", [BEACH_COURT.id]);
    const out = mustApply(state, playUid("p2", inHand(state, "p2", BEACH_COURT.id)));
    expect(out.state.players.p1.discard).toEqual(expect.arrayContaining(pair));
    expect(out.state.stadium).toEqual({ uid: inHand(state, "p2", BEACH_COURT.id), owner: "p2" });
    expect(zoneUids(out.state)).toEqual(zoneUids(state));
  });

  it("a Legendary pair replaces a Legendary pair of another name, and the same name is refused", () => {
    let state = playPair(board(), PYRO_A.id, PYRO_B.id).state;
    const pyro = [state.stadium?.uid, state.stadium?.partnerUid];
    state = mustApply(state, { type: "endTurn", seat: "p1" }).state;
    const same = hand(state, "p2", [PYRO_A.id, PYRO_B.id]);
    expectErr(same, playUid("p2", inHand(same, "p2", PYRO_A.id)), "STADIUM_SAME_NAME");
    const out = playPair(state, SUMMIT_A.id, SUMMIT_B.id, "p2").state;
    expect(out.players.p1.discard).toEqual(expect.arrayContaining(pyro));
    expect(ids(out, [out.stadium?.uid ?? "", out.stadium?.partnerUid ?? ""])).toEqual([
      SUMMIT_A.id,
      SUMMIT_B.id,
    ]);
  });

  it("discarded by an effect (Megaton Blower), both cards go to the owner's discard pile", () => {
    let state = playPair(board(), TRENCH_A.id, TRENCH_B.id).state;
    const pair = [state.stadium?.uid, state.stadium?.partnerUid];
    state = mustApply(state, { type: "endTurn", seat: "p1" }).state;
    state = hand(state, "p2", [MEGATON.id]);
    const out = mustApply(state, playUid("p2", inHand(state, "p2", MEGATON.id)));
    expect(out.state.stadium).toBeNull();
    expect(out.state.players.p1.discard).toEqual(expect.arrayContaining(pair));
    expect(zoneUids(out.state)).toEqual(zoneUids(state));
  });

  it("removed in edit mode, both cards leave the game; moved to the discard pile, both go there", () => {
    const state = playPair(board(), PYRO_A.id, PYRO_B.id).state;
    const pair = [state.stadium?.uid ?? "", state.stadium?.partnerUid ?? ""];
    const removed = mustApply(state, {
      type: "sandboxEdit",
      seat: "p1",
      edit: { kind: "remove", uid: pair[0] ?? "" },
    });
    expect(removed.state.stadium).toBeNull();
    expect(zoneUids(removed.state)).toEqual(zoneUids(state).filter((u) => !pair.includes(u)));
    expect(removed.events).toContainEqual(
      expect.objectContaining({ type: "SANDBOX_EDIT", edit: "remove", uids: pair }),
    );
    const moved = mustApply(state, {
      type: "sandboxEdit",
      seat: "p1",
      edit: { kind: "move", uid: pair[0] ?? "", to: { zone: "discard" } },
    });
    expect(moved.state.players.p1.discard).toEqual(expect.arrayContaining(pair));
  });

  it("in edit mode, the other printing put on a lone half completes the pair; the same printing replaces it", () => {
    const ready = hand(board(), "p1", [PYRO_A.id, PYRO_B.id, PYRO_A.id]);
    const [a, b, again] = ready.players.p1.hand;
    const move = (state: GameState, uid: string) =>
      mustApply(state, {
        type: "sandboxEdit",
        seat: "p1",
        edit: { kind: "move", uid, to: { zone: "stadium" } },
      }).state;
    const lone = move(ready, a ?? "");
    expect(lone.stadium).toEqual({ uid: a, owner: "p1" });
    const paired = move(lone, b ?? "");
    expect(paired.stadium).toEqual({ uid: a, owner: "p1", partnerUid: b });
    expect(paired.players.p1.discard).toEqual([]);
    const replaced = move(lone, again ?? "");
    expect(replaced.stadium).toEqual({ uid: again, owner: "p1" });
    expect(replaced.players.p1.discard).toEqual([a]);
    const added = mustApply(lone, {
      type: "sandboxEdit",
      seat: "p1",
      edit: { kind: "add", card: PYRO_B, to: { zone: "stadium" } },
    }).state;
    expect(added.stadium?.uid).toBe(a);
    expect(added.stadium?.partnerUid).toBeDefined();
    expect(added.players.p1.discard).toEqual([]);
  });
});

describe("Legendary Pyroduct me06-094 / -095", () => {
  it("an Evolution Pokémon on either side has no Abilities; a Basic keeps its own", () => {
    let state = playPair(board(JELLICENT.id), PYRO_A.id, PYRO_B.id).state;
    expectErr(
      state,
      { type: "useAbility", seat: "p1", target: { spot: "active" }, abilityName: "Deep Sea Draw" },
      "ABILITY_DISABLED",
    );
    state = setDamage(playPair(board(WISHIWASHI.id), PYRO_A.id, PYRO_B.id).state, "p1", 60);
    const out = mustApply(state, {
      type: "useAbility",
      seat: "p1",
      target: { spot: "active" },
      abilityName: "Oceanic Gain",
    });
    expect(out.state.players.p1.active?.damage).toBe(10);
  });

  it("without the Stadium the Evolution Pokémon's Ability works", () => {
    const out = mustApply(board(JELLICENT.id), {
      type: "useAbility",
      seat: "p1",
      target: { spot: "active" },
      abilityName: "Deep Sea Draw",
    });
    expect(out.events.some((e) => e.type === "ABILITY_USED")).toBe(true);
  });
});

describe("Legendary Summit me06-096 / -097", () => {
  function knockOut(defender: string, owner: Seat = "p1") {
    let state = board(WALL, defender);
    state = benchFromDeck(ensureInDeck(state, "p2", WALL), "p2", WALL);
    state = owner === "p1" ? playPair(state, SUMMIT_A.id, SUMMIT_B.id).state : seatSummit(state);
    return mustApply(state, { type: "attack", seat: "p1", index: 0 });
  }
  function seatSummit(state: GameState): GameState {
    const ready = hand(state, "p2", [SUMMIT_A.id, SUMMIT_B.id]);
    const a = inHand(ready, "p2", SUMMIT_A.id);
    const b = inHand(ready, "p2", SUMMIT_B.id);
    return {
      ...patchSide(ready, "p2", { hand: ready.players.p2.hand.filter((u) => u !== a && u !== b) }),
      stadium: { uid: a, owner: "p2", partnerUid: b },
    };
  }
  const reductions = (out: ReturnType<typeof knockOut>) =>
    out.events.filter((e) => e.type === "PRIZE_REDUCED");

  it("a {C} Pokémon ex Knocked Out by the opponent's attack gives 1 Prize card instead of 2", () => {
    const out = knockOut(C_EX);
    expect(reductions(out)).toEqual([expect.objectContaining({ seat: "p2", by: 1, count: 1 })]);
  });

  it("reading: the Stadium counts whoever played it", () => {
    expect(reductions(knockOut(C_EX, "p2"))).toEqual([
      expect.objectContaining({ seat: "p2", by: 1, count: 1 }),
    ]);
  });

  it("a {C} Pokémon worth 1 Prize gives none; a Pokémon that is not {C} gives every Prize", () => {
    expect(reductions(knockOut(C_MON))).toEqual([expect.objectContaining({ by: 1, count: 0 })]);
    expect(reductions(knockOut(W_EX))).toEqual([]);
  });
});

describe("Legendary Trench me06-098 / -099", () => {
  it("reading: the printed amount doubles before each Pokémon's own clamp, on both sides: Grisham heals 100 from each Pokémon", () => {
    let state = playPair(board(), TRENCH_A.id, TRENCH_B.id).state;
    state = setDamage(setDamage(state, "p1", 150), "p2", 70);
    state = hand(state, "p1", [GRISHAM.id]);
    const out = mustApply(state, playUid("p1", inHand(state, "p1", GRISHAM.id)));
    expect(out.state.players.p1.active?.damage).toBe(50);
    expect(out.state.players.p2.active?.damage).toBe(0);
    expect(
      out.events.filter((e) => e.type === "HEALED").map((e) => (e as { amount: number }).amount),
    ).toEqual([100, 70]);
  });

  it("an Ability's heal is doubled too: Oceanic Gain heals 100", () => {
    const state = setDamage(
      playPair(board(WISHIWASHI.id), TRENCH_A.id, TRENCH_B.id).state,
      "p1",
      150,
    );
    const out = mustApply(state, {
      type: "useAbility",
      seat: "p1",
      target: { spot: "active" },
      abilityName: "Oceanic Gain",
    });
    expect(out.state.players.p1.active?.damage).toBe(50);
  });

  it("another Stadium does not double: Grisham heals 50", () => {
    let state = setDamage(board(), "p1", 150);
    state = playPair(state, PYRO_A.id, PYRO_B.id).state;
    state = hand(state, "p1", [GRISHAM.id]);
    const out = mustApply(state, playUid("p1", inHand(state, "p1", GRISHAM.id)));
    expect(out.state.players.p1.active?.damage).toBe(100);
  });
});
