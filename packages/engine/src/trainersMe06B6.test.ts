import type { Card } from "@colorless/schema";
import { describe, expect, it } from "vitest";
import type { GameAction, GameState, PokemonRef, Seat } from "./index";
import { programFor } from "./registry";
import { simulationGaps } from "./simulationGaps";
import {
  FIXTURE_POOL,
  attachToolFromDeck,
  battler,
  benchFromDeck,
  clearBench,
  deckOf,
  discardFromDeck,
  driveSetup,
  effectPromptOf,
  ensureInDeck,
  expectErr,
  handFromDeck,
  handUid,
  mustApply,
  patchSide,
  roundTrip,
  setActiveFromDeck,
  setDamage,
  specialEnergy,
  trainerCard,
  typedEnergy,
  unprize,
} from "./testFixtures";

const AARUNE_TEXT =
  "Search your deck for up to 3 in any combination of Supporter and Stadium cards, reveal them, and put them into your hand. Then, shuffle your deck.";
const LANTERN_TEXT =
  "Search your deck for a Basic {R} Energy card and a Basic {L} Energy card, reveal them, and put them into your hand. Then, shuffle your deck.";
const VEST_TEXT =
  "If the Pokémon this card is attached to isn't a Mega Evolution Pokémon ex, it takes 60 less damage from attacks from your opponent's Mega Evolution Pokémon ex (after applying Weakness and Resistance).";
const GRISHAM_TEXT = "Heal 50 damage from each Pokémon (both yours and your opponent's).";
const CAP_TEXT =
  "The Pokémon this card is attached to can use the attack on this card. (You still need the necessary Energy to use this attack.)";
const DELTA_GIFT =
  "For each of your Pokémon that has a Mega Rayquaza Cap attached, search your deck for a Basic Energy card and attach it to that Pokémon. Then, shuffle your deck.";
const RICE_BALL_TEXT =
  "Heal 30 damage from your Active Pokémon. For each Tasty Rice Ball card (not including this card) in your discard pile, heal 30 more damage.";
const TATE_LIZA_TEXT =
  'Draw 2 cards. If you drew any cards in this way, and if a Stadium that has "Legendary" in its name is in play, put this Tate & Liza\'s Training into your hand instead of the discard pile.';
const ZINNIA_TEXT =
  "Switch your Active Pokémon with 1 of your Benched Pokémon. If you do, move an Energy from the Pokémon you moved to your Bench to the new Active Pokémon.";
const BOUNCY_BOUNCE =
  "Search your deck for an Energy card and attach it to 1 of your Benched Pokémon. Then, shuffle your deck.";
const SUMMIT_TEXT =
  "Whenever a {C} Pokémon (yours or your opponent's) is Knocked Out by damage from an attack from the opponent's Pokémon, that player takes 1 fewer Prize card.";

const named = (card: Card, name: string): Card => ({ ...card, name });

const AARUNE = named(trainerCard("me06-089", "Supporter", AARUNE_TEXT), "Aarune");
const LANTERN = named(trainerCard("me06-090", "Item", LANTERN_TEXT), "Adventure Lantern");
const VEST = named(trainerCard("me06-091", "Tool", VEST_TEXT), "Custom Vest");
const GRISHAM = named(trainerCard("me06-093", "Supporter", GRISHAM_TEXT), "Grisham");
const CAP: Card = {
  ...named(trainerCard("me06-100", "Tool", CAP_TEXT), "Mega Rayquaza Cap"),
  attacks: [{ cost: ["Colorless"], name: "Delta Gift", effect: DELTA_GIFT }],
};
const RICE_BALL = named(trainerCard("me06-101", "Item", RICE_BALL_TEXT), "Tasty Rice Ball");
const TATE_LIZA = named(
  trainerCard("me06-102", "Supporter", TATE_LIZA_TEXT),
  "Tate & Liza's Training",
);
const ZINNIA = named(trainerCard("me06-103", "Supporter", ZINNIA_TEXT), "Zinnia's Trust");
const AZURILL: Card = battler("me06-080", {
  name: "Azurill",
  hp: 40,
  types: ["Colorless"],
  retreat: 1,
  attacks: [{ cost: [], name: "Bouncy-Bounce Charge", effect: BOUNCY_BOUNCE }],
});
const SUMMIT_A = named(trainerCard("me06-096", "Stadium", SUMMIT_TEXT), "Legendary Summit");
const SUMMIT_B = named(trainerCard("me06-097", "Stadium", SUMMIT_TEXT), "Legendary Summit");

const FACES = [AARUNE, LANTERN, VEST, GRISHAM, CAP, RICE_BALL, TATE_LIZA, ZINNIA, AZURILL];
const REPRINTS: readonly (readonly [string, Card])[] = [
  ["me06-125", AARUNE],
  ["me06-139", AARUNE],
  ["me06-126", LANTERN],
  ["me06-127", VEST],
  ["me06-130", TATE_LIZA],
  ["me06-131", ZINNIA],
  ["me06-140", ZINNIA],
  ["me06-115", AZURILL],
];

const WALL = "b6-wall";
const MEGA = "b6-mega";
const PLAIN_EX = "b6-plain-ex";
const HITTER = "b6-hitter";
const MON = "b6-mon";
const SUPPORTER = "b6-supporter";
const BEACH_COURT = "sv01-167";
const FIRE = "fix-fire-energy";
const WATER = "fix-water-energy";
const LIGHTNING = "b6-lightning";
const SPECIAL = "b6-special";

const LOCAL: Record<string, Card> = {
  ...Object.fromEntries(FACES.map((card) => [card.id, card])),
  [SUMMIT_A.id]: SUMMIT_A,
  [SUMMIT_B.id]: SUMMIT_B,
  [WALL]: battler(WALL, {
    name: "B6 Wall",
    hp: 400,
    types: ["Fighting"],
    retreat: 2,
    attacks: [{ cost: ["Colorless"], name: "Smash", damage: 100 }],
  }),
  [MEGA]: battler(MEGA, {
    name: "Mega Testmon ex",
    hp: 400,
    types: ["Fighting"],
    attacks: [{ cost: ["Colorless"], name: "Mega Smash", damage: 100 }],
  }),
  [PLAIN_EX]: battler(PLAIN_EX, {
    name: "Testmon ex",
    hp: 400,
    types: ["Fighting"],
    attacks: [{ cost: ["Colorless"], name: "Ex Smash", damage: 100 }],
  }),
  [HITTER]: battler(HITTER, {
    name: "B6 Hitter",
    hp: 120,
    types: ["Fighting"],
    attacks: [{ cost: ["Colorless"], name: "Jab", damage: 10 }],
  }),
  [MON]: battler(MON, { name: "B6 Mon", hp: 120, types: ["Water"] }),
  [SUPPORTER]: named(trainerCard(SUPPORTER, "Supporter", ""), "B6 Supporter"),
  [BEACH_COURT]: named(
    trainerCard(
      BEACH_COURT,
      "Stadium",
      "The Retreat Cost of each Basic Pokémon in play (both yours and your opponent's) is {C} less.",
    ),
    "Beach Court",
  ),
  [LIGHTNING]: typedEnergy(LIGHTNING, "Lightning"),
  [SPECIAL]: specialEnergy(SPECIAL, "B6 Special Energy"),
};
const POOL: Record<string, Card> = { ...FIXTURE_POOL, ...LOCAL };
const DECK = deckOf({
  [AARUNE.id]: 1,
  [LANTERN.id]: 1,
  [VEST.id]: 2,
  [GRISHAM.id]: 1,
  [CAP.id]: 2,
  [RICE_BALL.id]: 3,
  [TATE_LIZA.id]: 1,
  [ZINNIA.id]: 1,
  [AZURILL.id]: 1,
  [SUMMIT_A.id]: 1,
  [SUMMIT_B.id]: 1,
  [WALL]: 13,
  [MEGA]: 1,
  [PLAIN_EX]: 1,
  [HITTER]: 2,
  [MON]: 3,
  [SUPPORTER]: 3,
  [BEACH_COURT]: 2,
  "fix-item": 2,
  [FIRE]: 6,
  [WATER]: 6,
  [LIGHTNING]: 4,
  [SPECIAL]: 2,
});
const KEEP = new Set(DECK.filter((id) => id !== WALL));

/** p1 to act, on a turn that is not the first; both hands in the deck, both Benches empty. */
function board(active: string = WALL, defender: string = WALL): GameState {
  let state = driveSetup(0xb6, { p1: DECK, p2: DECK }, { pool: POOL, first: "p2" });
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

function bench(state: GameState, seat: Seat, ids: readonly string[]): GameState {
  let out = state;
  for (const id of ids) out = benchFromDeck(ensureInDeck(out, seat, id), seat, id);
  return out;
}

/** Moves deck copies of `ids` onto `seat`'s body at `target` as attached Energy. */
function energize(
  state: GameState,
  seat: Seat,
  target: "active" | number,
  ids: readonly string[],
): GameState {
  let out = state;
  for (const id of ids) {
    out = ensureInDeck(out, seat, id);
    const side = out.players[seat];
    const uid = side.deck.find((u) => out.cardIdByUid[u] === id) as string;
    const body = target === "active" ? side.active : side.bench[target];
    if (body === null || body === undefined) throw new Error("no body there");
    const fed = { ...body, energy: [...body.energy, uid] };
    out = patchSide(out, seat, {
      deck: side.deck.filter((u) => u !== uid),
      ...(target === "active"
        ? { active: fed }
        : { bench: side.bench.map((b, i) => (i === target ? fed : b)) }),
    });
  }
  return out;
}

function play(state: GameState, id: string) {
  const ready = handFromDeck(ensureInDeck(state, "p1", id), "p1", id, 1);
  const uid = handUid(ready, "p1", id);
  return { uid, ...mustApply(ready, { type: "playTrainer", seat: "p1", uid }) };
}

/** A two-card Legendary Summit seated in the Stadium zone for `owner`, as if played. */
function withSummit(state: GameState, owner: Seat = "p1"): GameState {
  let out = ensureInDeck(ensureInDeck(state, owner, SUMMIT_A.id), owner, SUMMIT_B.id);
  const side = out.players[owner];
  const a = side.deck.find((u) => out.cardIdByUid[u] === SUMMIT_A.id) as string;
  const b = side.deck.find((u) => out.cardIdByUid[u] === SUMMIT_B.id) as string;
  out = patchSide(out, owner, { deck: side.deck.filter((u) => u !== a && u !== b) });
  return { ...out, stadium: { uid: a, owner, partnerUid: b } };
}

function withBeachCourt(state: GameState): GameState {
  const out = ensureInDeck(state, "p2", BEACH_COURT);
  const side = out.players.p2;
  const uid = side.deck.find((u) => out.cardIdByUid[u] === BEACH_COURT) as string;
  return {
    ...patchSide(out, "p2", { deck: side.deck.filter((u) => u !== uid) }),
    stadium: { uid, owner: "p2" },
  };
}

const ACTIVE: PokemonRef = { seat: "p1", spot: { spot: "active" } };
const benchRef = (index: number, seat: Seat = "p1"): PokemonRef => ({
  seat,
  spot: { spot: "bench", index },
});
const resolve = (choice: unknown, seat: Seat = "p1"): GameAction =>
  ({ type: "resolveEffect", seat, choice }) as GameAction;
const attack = (index = 0, seat: Seat = "p1"): GameAction => ({ type: "attack", seat, index });
const ids = (state: GameState, uids: readonly string[]) =>
  uids.map((u) => state.cardIdByUid[u] as string);
const deckUids = (state: GameState, id: string) =>
  state.players.p1.deck.filter((u) => state.cardIdByUid[u] === id);

describe("me06 B6: every printing leaves simulationGaps on its program", () => {
  it("the seventeen printings have no gap, and each reprint follows its canonical row", () => {
    for (const card of FACES) expect(simulationGaps(card), card.id).toEqual([]);
    for (const [id, face] of REPRINTS) {
      expect(simulationGaps({ ...face, id }), id).toEqual([]);
      expect(programFor(id), id).toBe(programFor(face.id));
    }
    expect(programFor(AZURILL.id)).toBeUndefined();
  });
});

describe("Aarune me06-089", () => {
  it("offers only Supporters and Stadiums, takes up to 3 in any combination, reveals them and shuffles", () => {
    const parked = play(board(), AARUNE.id);
    const prompt = effectPromptOf(parked.state, "chooseCards");
    const offered = new Set(ids(parked.state, prompt.candidates));
    expect([...offered].sort()).toEqual(
      [
        BEACH_COURT,
        GRISHAM.id,
        SUPPORTER,
        SUMMIT_A.id,
        SUMMIT_B.id,
        TATE_LIZA.id,
        ZINNIA.id,
      ].sort(),
    );
    expect(prompt.max).toBe(3);
    const restored = roundTrip(parked.state);
    const pick = [
      deckUids(restored, SUPPORTER)[0],
      deckUids(restored, BEACH_COURT)[0],
      deckUids(restored, GRISHAM.id)[0],
    ] as string[];
    const done = mustApply(restored, resolve({ kind: "cards", uids: pick }));
    expect(ids(done.state, done.state.players.p1.hand).sort()).toEqual(
      [SUPPORTER, BEACH_COURT, GRISHAM.id].sort(),
    );
    expect(done.events.find((e) => e.type === "DECK_SEARCHED")).toMatchObject({ reveal: true });
    expect(done.events.some((e) => e.type === "SHUFFLE")).toBe(true);
    expect(done.state.players.p1.discard).toContain(parked.uid);
  });

  it("refuses a fourth card and an Item, and may take none", () => {
    const parked = play(board(), AARUNE.id).state;
    const four = deckUids(parked, SUPPORTER).concat(deckUids(parked, BEACH_COURT)).slice(0, 4);
    expectErr(parked, resolve({ kind: "cards", uids: four }), "BAD_EFFECT_CHOICE");
    const item = deckUids(parked, "fix-item").slice(0, 1);
    expectErr(parked, resolve({ kind: "cards", uids: item }), "BAD_EFFECT_CHOICE");
    const none = mustApply(parked, resolve({ kind: "cards", uids: [] }));
    expect(none.state.players.p1.hand).toEqual([]);
  });
});

describe("Adventure Lantern me06-090", () => {
  it("takes one Basic {R} and one Basic {L}, never two of one type nor a {W}", () => {
    const parked = play(board(), LANTERN.id).state;
    const fire = deckUids(parked, FIRE);
    const lightning = deckUids(parked, LIGHTNING);
    expectErr(parked, resolve({ kind: "cards", uids: fire.slice(0, 2) }), "BAD_EFFECT_CHOICE");
    expectErr(
      parked,
      resolve({ kind: "cards", uids: deckUids(parked, WATER).slice(0, 1) }),
      "BAD_EFFECT_CHOICE",
    );
    const done = mustApply(
      roundTrip(parked),
      resolve({ kind: "cards", uids: [fire[0] as string, lightning[0] as string] }),
    );
    expect(ids(done.state, done.state.players.p1.hand).sort()).toEqual([FIRE, LIGHTNING].sort());
    expect(done.events.find((e) => e.type === "DECK_SEARCHED")).toMatchObject({ reveal: true });
  });

  it("with no {L} in the deck, the {R} alone may be taken", () => {
    let state = board();
    const side = state.players.p1;
    state = patchSide(state, "p1", {
      deck: side.deck.filter((u) => state.cardIdByUid[u] !== LIGHTNING),
    });
    const parked = play(state, LANTERN.id).state;
    const done = mustApply(
      parked,
      resolve({ kind: "cards", uids: deckUids(parked, FIRE).slice(0, 1) }),
    );
    expect(ids(done.state, done.state.players.p1.hand)).toEqual([FIRE]);
  });
});

describe("Custom Vest me06-091", () => {
  const vested = (attacker: string, holder: string) =>
    attachToolFromDeck(
      ensureInDeck(board(attacker, holder), "p2", VEST.id),
      "p2",
      "active",
      VEST.id,
    );
  const hit = (state: GameState) => {
    const fed = energize(state, "p1", "active", [FIRE]);
    return mustApply(fed, attack()).state.players.p2.active?.damage;
  };

  it("a non-Mega holder takes 60 less from the opponent's Mega Evolution Pokémon ex", () => {
    expect(hit(vested(MEGA, WALL))).toBe(40);
  });

  it("no reduction from a Pokémon ex that is not a Mega, nor from a plain Pokémon", () => {
    expect(hit(vested(PLAIN_EX, WALL))).toBe(100);
    expect(hit(vested(WALL, WALL))).toBe(100);
  });

  it("a Mega Evolution Pokémon ex holder takes the full damage", () => {
    expect(hit(vested(MEGA, MEGA))).toBe(100);
  });
});

describe("Grisham me06-093", () => {
  it("heals 50 from each Pokémon on both sides, each clamped to its own damage", () => {
    let state = bench(bench(board(), "p1", [MON]), "p2", [MON]);
    state = setDamage(setDamage(state, "p1", 80), "p2", 30);
    state = patchSide(state, "p1", {
      bench: state.players.p1.bench.map((b) => ({ ...b, damage: 60 })),
    });
    const done = play(state, GRISHAM.id);
    expect(done.state.players.p1.active?.damage).toBe(30);
    expect(done.state.players.p1.bench[0]?.damage).toBe(10);
    expect(done.state.players.p2.active?.damage).toBe(0);
    expect(done.state.players.p2.bench[0]?.damage).toBe(0);
    expect(
      done.events.filter((e) => e.type === "HEALED").map((e) => (e as { amount: number }).amount),
    ).toEqual([50, 50, 30]);
    expect(done.state.allowances.supporterPlayed).toBe(true);
  });
});

describe("Tasty Rice Ball me06-101", () => {
  it("heals 30 from the Active with no other Tasty Rice Ball discarded: the played card is not counted", () => {
    const done = play(setDamage(board(), "p1", 120), RICE_BALL.id);
    expect(done.state.players.p1.active?.damage).toBe(90);
    expect(done.state.players.p1.discard).toContain(done.uid);
  });

  it("30 more for each Tasty Rice Ball already in the discard pile", () => {
    const state = discardFromDeck(setDamage(board(), "p1", 120), "p1", RICE_BALL.id, 2);
    expect(play(state, RICE_BALL.id).state.players.p1.active?.damage).toBe(30);
  });

  it("never heals more than the damage, and heals only the Active", () => {
    let state = discardFromDeck(
      bench(setDamage(board(), "p1", 40), "p1", [MON]),
      "p1",
      RICE_BALL.id,
      2,
    );
    state = patchSide(state, "p1", {
      bench: state.players.p1.bench.map((b) => ({ ...b, damage: 50 })),
    });
    const done = play(state, RICE_BALL.id);
    expect(done.state.players.p1.active?.damage).toBe(0);
    expect(done.state.players.p1.bench[0]?.damage).toBe(50);
  });
});

describe("Tate & Liza's Training me06-102", () => {
  it("draws 2 and goes back to the hand while a Legendary Stadium is in play", () => {
    const done = play(withSummit(board()), TATE_LIZA.id);
    expect(done.state.players.p1.hand).toContain(done.uid);
    expect(done.state.players.p1.hand).toHaveLength(3);
    expect(done.state.players.p1.discard).not.toContain(done.uid);
    expect(done.state.allowances.supporterPlayed).toBe(true);
    expect(done.events.find((e) => e.type === "DISCARD_RETRIEVED")).toMatchObject({
      dest: "hand",
      uids: [done.uid],
      played: true,
    });
  });

  it("reading: the Legendary Stadium may be either player's; another Stadium or none leaves it discarded", () => {
    expect(play(withSummit(board(), "p2"), TATE_LIZA.id).state.players.p1.hand).toHaveLength(3);
    for (const state of [withBeachCourt(board()), board()]) {
      const done = play(state, TATE_LIZA.id);
      expect(done.state.players.p1.hand).toHaveLength(2);
      expect(done.state.players.p1.discard).toContain(done.uid);
    }
  });

  it("with an empty deck nothing is drawn, so it is discarded even under a Legendary Stadium", () => {
    let state = handFromDeck(withSummit(board()), "p1", TATE_LIZA.id, 1);
    const uid = handUid(state, "p1", TATE_LIZA.id);
    state = patchSide(state, "p1", { deck: [] });
    const done = mustApply(state, { type: "playTrainer", seat: "p1", uid });
    expect(done.state.players.p1.discard).toContain(uid);
    expect(done.state.players.p1.hand).toEqual([]);
  });
});

describe("Zinnia's Trust me06-103", () => {
  it('reading: switches, then must move one Energy (no "may" is printed) from the Pokémon moved to the Bench to the new Active', () => {
    const state = energize(bench(board(HITTER), "p1", [MON]), "p1", "active", [FIRE, WATER]);
    const parked = play(state, ZINNIA.id).state;
    const prompt = effectPromptOf(parked, "moveEnergy");
    expect(prompt).toMatchObject({ max: 1, min: 1, destinations: [ACTIVE] });
    expect(prompt.movable.map((m) => m.from)).toEqual([benchRef(0), benchRef(0)]);
    const restored = roundTrip(parked);
    expectErr(restored, resolve({ kind: "moveEnergy", picks: [] }), "BAD_EFFECT_CHOICE");
    const water = prompt.movable.find((m) => restored.cardIdByUid[m.uid] === WATER)?.uid as string;
    const done = mustApply(
      restored,
      resolve({ kind: "moveEnergy", picks: [{ uid: water, dest: ACTIVE }] }),
    );
    const p1 = done.state.players.p1;
    expect(ids(done.state, p1.active?.stack ?? [])).toEqual([MON]);
    expect(ids(done.state, p1.active?.energy ?? [])).toEqual([WATER]);
    expect(ids(done.state, p1.bench[0]?.energy ?? [])).toEqual([FIRE]);
  });

  it("one Energy moves without a question; none leaves the switch alone", () => {
    const one = play(
      energize(bench(board(HITTER), "p1", [MON]), "p1", "active", [FIRE]),
      ZINNIA.id,
    );
    expect(one.state.phase.kind).toBe("turn:action");
    expect(ids(one.state, one.state.players.p1.active?.energy ?? [])).toEqual([FIRE]);
    const none = play(bench(board(HITTER), "p1", [MON]), ZINNIA.id);
    expect(ids(none.state, none.state.players.p1.active?.stack ?? [])).toEqual([MON]);
  });

  it("asks which Benched Pokémon comes in, and is refused with an empty Bench", () => {
    const state = energize(bench(board(HITTER), "p1", [MON, WALL]), "p1", "active", [FIRE]);
    const parked = play(state, ZINNIA.id).state;
    expect(effectPromptOf(parked, "choosePokemon").candidates).toEqual([benchRef(0), benchRef(1)]);
    const done = mustApply(roundTrip(parked), resolve({ kind: "pokemon", ref: benchRef(1) }));
    expect(ids(done.state, done.state.players.p1.active?.stack ?? [])).toEqual([WALL]);
    expect(ids(done.state, done.state.players.p1.active?.energy ?? [])).toEqual([FIRE]);
    const lone = handFromDeck(ensureInDeck(board(HITTER), "p1", ZINNIA.id), "p1", ZINNIA.id, 1);
    expectErr(
      lone,
      { type: "playTrainer", seat: "p1", uid: handUid(lone, "p1", ZINNIA.id) },
      "NO_LEGAL_TARGET",
    );
  });
});

describe("Mega Rayquaza Cap me06-100 Delta Gift", () => {
  function capped(): GameState {
    let state = bench(board(HITTER), "p1", [MON, MON]);
    state = attachToolFromDeck(ensureInDeck(state, "p1", CAP.id), "p1", "active", CAP.id);
    state = attachToolFromDeck(ensureInDeck(state, "p1", CAP.id), "p1", 0, CAP.id);
    return energize(state, "p1", "active", [WATER]);
  }

  it("the holder can use Delta Gift after its own attack, paying {C}", () => {
    const state = capped();
    expect(programFor(CAP.id)?.toolAttacks).toBe(true);
    const parked = mustApply(state, attack(1)).state;
    const prompt = effectPromptOf(parked, "attachCards");
    expect(prompt.targets).toEqual([ACTIVE, benchRef(0)]);
    expect(prompt).toMatchObject({ max: 2, maxPerTarget: 1 });
    expect(new Set(ids(parked, prompt.candidates))).toEqual(new Set([FIRE, WATER, LIGHTNING]));
  });

  it("one Basic Energy onto each Pokémon with a Cap attached, never two on one nor on the uncapped body", () => {
    const parked = roundTrip(mustApply(capped(), attack(1)).state);
    const prompt = effectPromptOf(parked, "attachCards");
    const [fire, lightning] = [
      prompt.candidates.find((u) => parked.cardIdByUid[u] === FIRE) as string,
      prompt.candidates.find((u) => parked.cardIdByUid[u] === LIGHTNING) as string,
    ];
    expectErr(
      parked,
      resolve({
        kind: "attachCards",
        assignments: [
          { uid: fire, to: ACTIVE },
          { uid: lightning, to: ACTIVE },
        ],
      }),
      "BAD_EFFECT_CHOICE",
    );
    expectErr(
      parked,
      resolve({ kind: "attachCards", assignments: [{ uid: fire, to: benchRef(1) }] }),
      "BAD_EFFECT_CHOICE",
    );
    const done = mustApply(
      parked,
      resolve({
        kind: "attachCards",
        assignments: [
          { uid: fire, to: ACTIVE },
          { uid: lightning, to: benchRef(0) },
        ],
      }),
    );
    const p1 = done.state.players.p1;
    expect(ids(done.state, p1.active?.energy ?? []).sort()).toEqual([FIRE, WATER].sort());
    expect(ids(done.state, p1.bench[0]?.energy ?? [])).toEqual([LIGHTNING]);
    expect(p1.bench[1]?.energy).toEqual([]);
    expect(done.events.some((e) => e.type === "SHUFFLE")).toBe(true);
  });

  it("without Energy on the holder the attack is refused; a body without the Cap has no Delta Gift", () => {
    let state = bench(board(HITTER), "p1", [MON]);
    state = attachToolFromDeck(ensureInDeck(state, "p1", CAP.id), "p1", "active", CAP.id);
    expectErr(state, attack(1), "ATTACK_COST_UNMET");
    const bare = energize(board(HITTER), "p1", "active", [WATER]);
    expectErr(bare, attack(1), "BAD_ATTACK_INDEX");
  });
});

describe("Azurill me06-080 Bouncy-Bounce Charge", () => {
  it("a free attack: any Energy card, Special included, onto 1 of your Benched Pokémon of any type", () => {
    const state = bench(board(AZURILL.id), "p1", [MON, WALL]);
    const parked = mustApply(state, attack(0)).state;
    const prompt = effectPromptOf(parked, "attachCards");
    expect(prompt.targets).toEqual([benchRef(0), benchRef(1)]);
    expect(prompt.max).toBe(1);
    expect(ids(parked, prompt.candidates)).toContain(SPECIAL);
    const special = prompt.candidates.find((u) => parked.cardIdByUid[u] === SPECIAL) as string;
    const done = mustApply(
      roundTrip(parked),
      resolve({ kind: "attachCards", assignments: [{ uid: special, to: benchRef(1) }] }),
    );
    expect(ids(done.state, done.state.players.p1.bench[1]?.energy ?? [])).toEqual([SPECIAL]);
    expect(done.state.players.p1.active?.energy).toEqual([]);
    expect(done.events.some((e) => e.type === "SHUFFLE")).toBe(true);
  });

  it("with an empty Bench the attack attaches nothing", () => {
    const done = mustApply(board(AZURILL.id), attack(0));
    expect(done.state.phase.kind).not.toBe("effect:choose");
    expect(done.state.players.p1.active?.energy).toEqual([]);
  });
});
