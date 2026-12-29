import type { Card } from "@colorless/schema";
import { describe, expect, it } from "vitest";
import type { EffectChoice } from "./effectPrompt";
import type { GameAction, GameEvent, GameState, PokemonRef, Seat } from "./index";
import { redactGame } from "./redact";
import { programFor } from "./registry";
import { simulationGaps } from "./simulationGaps";
import {
  FIXTURE_POOL,
  attachFromDeck,
  attachToolFromDeck,
  battler,
  benchFromDeck,
  clearBench,
  deckOf,
  discardFromDeck,
  driveSetup,
  expectErr,
  handFromDeck,
  mustApply,
  patchSide,
  roundTrip,
  setActiveFromDeck,
  setBenchDamage,
  setConditions,
  setDamage,
  setPrizes,
  toDeckTop,
  withFaces,
} from "./testFixtures";

// The set's own data file, the one the ingest loads. A path tsc does not resolve, since the file
// is outside this package.
const DATA = "../../../apps/api/src/ingest/localSets/M7.json";
const { cards: CARDS } = (await import(/* @vite-ignore */ DATA)) as { cards: Card[] };

const m7 = (n: number) => `M7-${String(n).padStart(3, "0")}`;
const face = (n: number): Card => {
  const card = CARDS.find((c) => c.id === m7(n));
  if (card === undefined) throw new Error(`no ${m7(n)}`);
  return card;
};

const WALL = "as-wall";
const EX = "as-ex";
const MEGA = "as-mega";
const MEGA_FOE = "as-mega-foe";
const RESIST = "as-resist";
const WATER_MON = "as-water";
const PAY_DAY = "as-pay-day";
const HEAVY = "as-heavy";
const SUPPORTER = "as-supporter";
const STADIUM = "as-stadium";
const ITEM = "as-item";
const TEXT = "Draw a card.";
const HIT = [{ cost: ["Colorless"], name: "Smash", damage: 60 }];

const LOCAL: Record<string, Card> = {
  [WALL]: battler(WALL, {
    name: "AS Wall",
    hp: 400,
    types: ["Colorless"],
    retreat: 2,
    attacks: HIT,
  }),
  [EX]: battler(EX, {
    name: "AS Plain ex",
    hp: 400,
    types: ["Colorless"],
    attacks: HIT,
  }),
  [MEGA]: battler(MEGA, {
    name: "Mega Wall ex",
    hp: 400,
    types: ["Colorless"],
    attacks: [...HIT, { cost: ["Colorless"], name: "Mega Smash", damage: 130 }],
  }),
  [MEGA_FOE]: battler(MEGA_FOE, {
    name: "Mega Frail ex",
    hp: 60,
    types: ["Colorless"],
    attacks: HIT,
  }),
  [RESIST]: battler(RESIST, {
    name: "AS Resist",
    hp: 400,
    types: ["Colorless"],
    resistances: [{ type: "Fighting", value: "-30" }],
  }),
  [WATER_MON]: battler(WATER_MON, {
    name: "AS Water",
    hp: 100,
    types: ["Water"],
    attacks: [
      {
        cost: ["Colorless"],
        name: "Splash All",
        effect:
          "This attack does 20 damage to each of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)",
      },
      {
        cost: ["Colorless"],
        name: "Aim",
        effect:
          "This attack does 20 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)",
      },
    ],
  }),
  [PAY_DAY]: battler(PAY_DAY, {
    name: "AS Cat",
    hp: 70,
    types: ["Colorless"],
    attacks: [{ cost: ["Colorless"], name: "Pay Day", damage: 10 }],
  }),
  [HEAVY]: battler(HEAVY, { name: "AS Heavy", hp: 200, types: ["Colorless"], retreat: 4 }),
  [SUPPORTER]: { ...face(77), id: SUPPORTER, name: "AS Supporter", effect: TEXT },
  [STADIUM]: { ...face(78), id: STADIUM, name: "AS Stadium", effect: TEXT },
  [ITEM]: { ...face(77), id: ITEM, name: "AS Item", trainerType: "Item", effect: TEXT },
};
const POOL: Record<string, Card> = {
  ...FIXTURE_POOL,
  ...LOCAL,
  ...Object.fromEntries(CARDS.map((c) => [c.id, c])),
};

const GRASS = "fix-grass-energy";
const FIRE = "fix-fire-energy";
const WATER = "fix-water-energy";
const LIGHTNING = "fix-lightning-energy";
const PSYCHIC = "fix-psychic-energy";
const FIGHTING = "fix-fighting-energy";
const DARK = "fix-dark-energy";
const METAL = "fix-metal-energy";
const SPECIAL = "fix-special";

interface SideSpec {
  active?: string;
  bench?: readonly string[];
  energy?: readonly (readonly [string, number])[];
  hand?: readonly string[];
  /** Deck, top first; walls lie under it. */
  top?: readonly string[];
  /** Loose copies left in the deck under the stacked top. */
  deck?: readonly string[];
  discard?: readonly string[];
  tool?: string;
}

const deckFor = (s: SideSpec): string[] => {
  const counts: Record<string, number> = {};
  const add = (id: string, n = 1) => {
    counts[id] = (counts[id] ?? 0) + n;
  };
  add(s.active ?? WALL);
  for (const id of [s.bench, s.hand, s.top, s.deck, s.discard].flatMap((l) => l ?? [])) add(id);
  for (const [id, n] of s.energy ?? []) add(id, n);
  if (s.tool !== undefined) add(s.tool);
  const used = Object.values(counts).reduce((a, b) => a + b, 0);
  return deckOf({ ...counts, [WALL]: (counts[WALL] ?? 0) + 60 - used });
};

/** p1's third turn, past every first-turn rule, on exactly this board; prizes are all walls. */
function board(p1: SideSpec, p2: SideSpec = {}): GameState {
  const decks = { p1: deckFor(p1), p2: deckFor(p2) };
  let state = driveSetup(0xa57a, decks, {
    pool: POOL,
    first: "p1",
    active: { p1: WALL, p2: WALL },
  } as Parameters<typeof driveSetup>[2]);
  for (let i = 0; i < 2; i += 1) {
    if (state.phase.kind !== "turn:action") throw new Error(`stuck in ${state.phase.kind}`);
    state = mustApply(state, { type: "endTurn", seat: state.phase.seat }).state;
  }
  for (const [seat, spec] of [
    ["p1", p1],
    ["p2", p2],
  ] as const) {
    const s = state.players[seat];
    const all = [...s.deck, ...s.hand, ...s.prizes, ...s.discard];
    for (const body of [s.active, ...s.bench])
      if (body !== null) all.push(...body.stack, ...body.energy, ...body.tools);
    const isWall = (uid: string) => state.cardIdByUid[uid] === WALL;
    const walls = all.filter(isWall);
    const prizes = walls.slice(0, 6);
    const start = walls[6] as string;
    state = patchSide(state, seat, {
      hand: [],
      discard: [],
      bench: [],
      prizes,
      active: {
        ...(s.active as NonNullable<typeof s.active>),
        stack: [start],
        energy: [],
        tools: [],
      },
      deck: [...all.filter((uid) => !isWall(uid)), ...walls.slice(7)],
    });
    state = clearBench(setActiveFromDeck(state, seat, spec.active ?? WALL), seat);
    for (const id of spec.bench ?? []) state = benchFromDeck(state, seat, id);
    for (const [id, n] of spec.energy ?? []) state = attachFromDeck(state, seat, id, n);
    if (spec.tool !== undefined) state = attachToolFromDeck(state, seat, "active", spec.tool);
    for (const id of spec.hand ?? []) state = handFromDeck(state, seat, id, 1);
    for (const id of spec.discard ?? []) state = discardFromDeck(state, seat, id, 1);
    for (const id of [...(spec.top ?? [])].reverse()) state = toDeckTop(state, seat, id, 1);
  }
  return state;
}

const attack = (index = 0, seat: Seat = "p1"): GameAction => ({ type: "attack", seat, index });
const endTurn = (state: GameState, seat: Seat) => mustApply(state, { type: "endTurn", seat }).state;
const resolve = (choice: EffectChoice, seat: Seat = "p1"): GameAction => ({
  type: "resolveEffect",
  seat,
  choice,
});
const use = (abilityName: string, seat: Seat = "p1"): GameAction => ({
  type: "useAbility",
  seat,
  target: { spot: "active" },
  abilityName,
});
const at = (seat: Seat, index?: number): PokemonRef => ({
  seat,
  spot: index === undefined ? { spot: "active" } : { spot: "bench", index },
});
const ids = (state: GameState, uids: readonly string[]) =>
  uids.map((u) => state.cardIdByUid[u] as string);
const promptOf = (state: GameState) => {
  if (state.phase.kind !== "effect:choose") throw new Error(`no park: ${state.phase.kind}`);
  return state.phase.prompt;
};
const takePrizes = (seat: Seat, count: number): GameAction => ({
  type: "takePrizes",
  seat,
  prizeIndices: Array.from({ length: count }, (_, i) => i),
});
const inHand = (state: GameState, id: string, seat: Seat = "p1"): string => {
  const uid = state.players[seat].hand.find((u) => state.cardIdByUid[u] === id);
  if (uid === undefined) throw new Error(`${seat} holds no ${id}`);
  return uid;
};
const play = (state: GameState, id: string, seat: Seat = "p1") =>
  mustApply(state, { type: "playTrainer", seat, uid: inHand(state, id, seat) });
const foe = (state: GameState) => state.players.p2.active?.damage;
const names = (events: readonly GameEvent[]) => events.map((e) => e.type);
/** Through storage and back before every answer, as a server restart would. */
const answer = (state: GameState, choice: EffectChoice, seat: Seat = "p1") =>
  mustApply(roundTrip(state), resolve(choice, seat));

describe("Aura Seeker (M7): the whole set", () => {
  it("has 78 cards and nothing on any of them goes unplayed", () => {
    expect(CARDS).toHaveLength(78);
    expect(CARDS.flatMap((c) => simulationGaps(c).map((gap) => [c.id, gap]))).toEqual([]);
  });

  it("every printed attack does its printed base damage on a plain board, or says why not", () => {
    // Attacks whose text sets the damage are asserted card by card below.
    const plain = CARDS.flatMap((c) =>
      (c.attacks ?? []).flatMap((a, index) =>
        typeof a.damage === "number" && a.effect === undefined ? [{ c, a, index }] : [],
      ),
    );
    expect(plain.length).toBeGreaterThan(30);
    for (const { c, a, index } of plain) {
      const all = [GRASS, FIRE, WATER, LIGHTNING, PSYCHIC, FIGHTING, DARK, METAL];
      const state = board({ active: c.id, energy: all.map((id) => [id, 4] as const) });
      const out = mustApply(state, attack(index));
      expect(foe(out.state), `${c.id} ${a.name}`).toBe(a.damage);
    }
  });
});

describe("Trainers", () => {
  it("074 Bonding Sash: fetches any card when its Mega ex is Knocked Out, and not on another Pokémon", () => {
    const sashed = (active: string) => {
      const state = board(
        { energy: [[WATER, 1]] },
        { active, bench: [WALL], tool: m7(74), deck: [m7(77)] },
      );
      return setDamage(state, "p2", (POOL[active]?.hp ?? 0) - 10);
    };
    const ko = mustApply(mustApply(sashed(MEGA_FOE), attack()).state, takePrizes("p1", 3));
    expect(ko.state.phase.kind).toBe("effect:choose");
    const uid = ko.state.players.p2.deck.find((u) => ko.state.cardIdByUid[u] === m7(77)) as string;
    const done = answer(ko.state, { kind: "cards", uids: [uid] }, "p2");
    expect(done.state.players.p2.hand).toContain(uid);
    expect(names(done.events)).toContain("SHUFFLE");
    const plain = mustApply(mustApply(sashed(EX), attack()).state, takePrizes("p1", 2));
    expect(plain.state.phase).toMatchObject({ kind: "turn:action", seat: "p2" });
  });

  it("075 Korrina's Determination: +20 per Prize card the opponent took, for a Mega ex only", () => {
    const swing = (active: string, foePrizes: number) => {
      const state = setPrizes(
        board({ active, energy: [[WATER, 1]], hand: [m7(75)] }),
        "p2",
        foePrizes,
      );
      return foe(mustApply(play(state, m7(75)).state, attack()).state);
    };
    expect(swing(MEGA, 3)).toBe(60 + 60);
    expect(swing(MEGA, 5)).toBe(60 + 20);
    expect(swing(WALL, 3)).toBe(60);
  });

  it("075: the bonus ends with the turn", () => {
    let state = setPrizes(board({ active: MEGA, energy: [[WATER, 1]], hand: [m7(75)] }), "p2", 3);
    state = endTurn(endTurn(play(state, m7(75)).state, "p1"), "p2");
    expect(foe(mustApply(state, attack()).state)).toBe(60);
  });

  it("076 Crasher Wake's Passion: 1 of your {W} Pokémon and its cards go into the deck", () => {
    const state = board({
      bench: [WATER_MON, WALL, WATER_MON],
      hand: [m7(76)],
    });
    const parked = play(state, m7(76));
    expect(promptOf(parked.state)).toMatchObject({ candidates: [at("p1", 0), at("p1", 2)] });
    expectErr(parked.state, resolve({ kind: "pokemon", ref: at("p1", 1) }), "BAD_EFFECT_CHOICE");
    const uid = state.players.p1.bench[0]?.stack[0] as string;
    const done = answer(parked.state, { kind: "pokemon", ref: at("p1", 0) });
    expect(done.state.players.p1.deck).toContain(uid);
    expect(done.state.players.p1.bench).toHaveLength(2);
    expect(names(done.events)).toContain("SHUFFLE");
  });

  it("076: the Active {W} Pokémon may go, and it can't be played with none in play", () => {
    const state = board({ active: WATER_MON, energy: [[WATER, 2]], bench: [WALL], hand: [m7(76)] });
    const out = play(state, m7(76));
    const done =
      out.state.phase.kind === "effect:choose"
        ? answer(out.state, { kind: "pokemon", ref: at("p1") })
        : out;
    expect(ids(done.state, done.state.players.p1.deck)).toContain(WATER_MON);
    expect(ids(done.state, done.state.players.p1.deck).filter((id) => id === WATER)).toHaveLength(
      2,
    );
    const dry = board({ bench: [WALL], hand: [m7(76)] });
    expectErr(
      dry,
      { type: "playTrainer", seat: "p1", uid: inHand(dry, m7(76)) },
      "NO_LEGAL_TARGET",
    );
  });

  it("077 Reporter: draws 2, shows the hand, and shows the opponent's top card to you alone", () => {
    const state = board({ hand: [m7(77)] }, { hand: [ITEM], top: [SPECIAL] });
    const top = state.players.p2.deck[0] as string;
    const parked = play(state, m7(77));
    expect(parked.state.players.p1.hand).toHaveLength(2);
    expect(names(parked.events)).toContain("HAND_REVEALED");
    expect(promptOf(parked.state)).toMatchObject({ kind: "orderCards", candidates: [top] });
    expect(redactGame(parked.state, "p2").phase).toMatchObject({ prompt: null });
    const done = answer(parked.state, { kind: "orderCards", uids: [top] });
    expect(done.state.phase.kind).toBe("turn:action");
    expect(done.state.players.p2.deck).toEqual(state.players.p2.deck);
  });

  it("078 Fighting Arena: each player once a turn, 20 off every Pokémon with no Rule Box", () => {
    let state = board({ active: EX, bench: [WALL, WALL], hand: [m7(78)] });
    state = setDamage(state, "p1", 50);
    state = setBenchDamage(setBenchDamage(state, "p1", 0, 50), "p1", 1, 10);
    state = play(state, m7(78)).state;
    const healed = mustApply(state, { type: "useStadiumAbility", seat: "p1" }).state;
    expect(healed.players.p1.active?.damage).toBe(50);
    expect(healed.players.p1.bench.map((b) => b.damage)).toEqual([30, 0]);
    expect(
      mustApply(setDamage(endTurn(healed, "p1"), "p2", 40), {
        type: "useStadiumAbility",
        seat: "p2",
      }).state.players.p2.active?.damage,
    ).toBe(20);
  });
});

describe("Pokémon ex", () => {
  it("008 Sceptile ex: 160, and 50 more per Special Condition", () => {
    const state = board({ active: m7(8), energy: [[GRASS, 2]] });
    expect(foe(mustApply(state, attack(1)).state)).toBe(160);
    const sick = setConditions(state, "p2", { burned: true, poisonDamage: 10 });
    const out = mustApply(sick, attack(1));
    const hit = out.events.find((e) => e.type === "DAMAGE_DEALT") as {
      damage: number;
    };
    expect(hit.damage).toBe(260);
  });

  it("020 Floatzel ex: 100 more for each card revealed, which are then shuffled away", () => {
    const state = board({
      active: m7(20),
      energy: [[WATER, 2]],
      hand: [m7(76), m7(76), m7(76), ITEM],
    });
    const parked = mustApply(state, attack());
    const cards = state.players.p1.hand.slice(0, 2);
    expect(promptOf(parked.state)).toMatchObject({ kind: "chooseCards", min: 0, max: 3 });
    const done = answer(parked.state, { kind: "cards", uids: cards });
    expect(foe(done.state)).toBe(240);
    expect(done.state.players.p1.hand).toHaveLength(2);
    expect(done.state.players.p1.deck).toEqual(expect.arrayContaining(cards));
    expect(names(done.events)).toEqual(expect.arrayContaining(["HAND_CARDS_REVEALED", "SHUFFLE"]));
    const none = answer(parked.state, { kind: "cards", uids: [] });
    expect(foe(none.state)).toBe(40);
    expect(foe(mustApply(board({ active: m7(20), energy: [[WATER, 2]] }), attack()).state)).toBe(
      40,
    );
  });

  it("030 Mega Absol Z ex: no Special Energy and no Stadium from the hand for 1 turn", () => {
    const state = board(
      { active: m7(30), energy: [[PSYCHIC, 3]] },
      { hand: [SPECIAL, WATER, STADIUM] },
    );
    const hit = mustApply(state, attack()).state;
    expect(foe(hit)).toBe(160);
    const attach = (id: string): GameAction => ({
      type: "attachEnergy",
      seat: "p2",
      uid: inHand(hit, id, "p2"),
      target: { spot: "active" },
    });
    expectErr(hit, attach(SPECIAL), "HAND_PLAY_BLOCKED");
    expectErr(
      hit,
      { type: "playTrainer", seat: "p2", uid: inHand(hit, STADIUM, "p2") },
      "HAND_PLAY_BLOCKED",
    );
    mustApply(hit, attach(WATER));
    const later = endTurn(endTurn(hit, "p2"), "p1");
    mustApply(later, attach(SPECIAL));
  });

  it("031 Sigilyph ex: a Mega ex does nothing to it, and any other ex does", () => {
    const hit = (active: string) =>
      foe(mustApply(board({ active, energy: [[WATER, 1]] }, { active: m7(31) }), attack()).state);
    expect(hit(MEGA)).toBe(0);
    expect(hit(EX)).toBe(60);
    expect(hit(WALL)).toBe(60);
  });

  it("054 Mega Glimmora ex: 2 chosen Pokémon are brought down to 60 HP remaining", () => {
    const state = board(
      { active: m7(54), energy: [[DARK, 2]] },
      { bench: [WATER_MON, WALL, PAY_DAY] },
    );
    const parked = mustApply(state, attack());
    expect(promptOf(parked.state)).toMatchObject({ kind: "choosePokemonMulti", min: 2, max: 2 });
    const done = answer(parked.state, { kind: "pokemonMulti", refs: [at("p2"), at("p2", 0)] });
    expect(foe(done.state)).toBe(340);
    expect(done.state.players.p2.bench.map((b) => b.damage)).toEqual([40, 0, 0]);
  });

  it("054: a Pokémon at 60 HP or less gets no counters, and 2 or fewer Pokémon need no choice", () => {
    const state = setDamage(
      board({ active: m7(54), energy: [[DARK, 2]] }, { bench: [WATER_MON] }),
      "p2",
      350,
    );
    const out = mustApply(state, attack()).state;
    expect(foe(out)).toBe(350);
    expect(out.players.p2.bench[0]?.damage).toBe(40);
  });

  it("057 Mega Lucario Z ex: fetches a Supporter from the Active Spot; 240 to an ex", () => {
    const state = board(
      { active: m7(57), energy: [[METAL, 2]], deck: [m7(75), ITEM] },
      { active: EX },
    );
    const parked = mustApply(state, use("Wave Seeker"));
    const uid = state.players.p1.deck.find((u) => state.cardIdByUid[u] === m7(75)) as string;
    expect(promptOf(parked.state)).toMatchObject({ candidates: [uid] });
    const done = answer(parked.state, { kind: "cards", uids: [uid] }).state;
    expect(done.players.p1.hand).toEqual([uid]);
    expectErr(done, use("Wave Seeker"), "ABILITY_ALREADY_USED");
    expect(foe(mustApply(done, attack()).state)).toBe(240);
    const benched = board({ bench: [m7(57)], deck: [m7(75)] });
    expectErr(
      benched,
      {
        type: "useAbility",
        seat: "p1",
        target: { spot: "bench", index: 0 },
        abilityName: "Wave Seeker",
      },
      "ABILITY_ACTIVE_ONLY",
    );
  });

  it("059 Togedemaru ex: hits both a {L} and a {M} Weakness; its second needle starts from 60", () => {
    const weakTo = (type: string) => {
      const id = `as-weak-${type}`;
      POOL[id] = battler(id, {
        hp: 900,
        types: ["Colorless"],
        weaknesses: [{ type, value: "×2" }],
      });
      return foe(
        mustApply(board({ active: m7(59), energy: [[METAL, 3]] }, { active: id }), attack()).state,
      );
    };
    expect([weakTo("Lightning"), weakTo("Metal"), weakTo("Fire")]).toEqual([360, 360, 180]);
    const once = mustApply(board({ active: m7(59), energy: [[METAL, 3]] }), attack()).state;
    expect(foe(mustApply(endTurn(once, "p2"), attack()).state)).toBe(180 + 60);
  });

  it("067 Mega Garchomp Z ex: 30 for each {N} Pokémon in the discard pile", () => {
    const state = board({
      active: m7(67),
      energy: [
        [WATER, 1],
        [FIGHTING, 1],
      ],
      discard: [m7(63), m7(64), WALL, ITEM],
    });
    expect(foe(mustApply(state, attack()).state)).toBe(60);
  });
});

describe("Pokémon with Abilities", () => {
  it("003 Victreebel: needs your own Stadium; Burned and Poisoned", () => {
    const state = board({ active: m7(3), hand: [m7(78)] }, { hand: [m7(78)] });
    expectErr(state, use("Acid Trap"), "ABILITY_CONDITION_NOT_MET");
    const out = mustApply(play(state, m7(78)).state, use("Acid Trap")).state;
    expect(out.players.p2.active?.conditions).toMatchObject({ burned: true, poisonDamage: 10 });
    // The opponent's own copy of the Stadium does not count.
    const theirs = play(endTurn(state, "p1"), m7(78), "p2").state;
    expectErr(endTurn(theirs, "p2"), use("Acid Trap"), "ABILITY_CONDITION_NOT_MET");
  });

  it("013 Ninetales: no Prize cards with exactly 5 cards in its owner's hand", () => {
    const afterKo = (cards: number) => {
      const hand = Array.from({ length: cards }, () => ITEM);
      const state = setDamage(
        board({ energy: [[WATER, 1]] }, { active: m7(13), bench: [WALL], hand }),
        "p2",
        100,
      );
      const out = mustApply(state, attack()).state;
      expect(ids(out, out.players.p2.discard)).toEqual([m7(13)]);
      return [out.phase.kind, out.players.p1.prizes.length];
    };
    expect(afterKo(5)).toEqual(["turn:action", 6]);
    expect(afterKo(4)).toEqual(["ko:takePrizes", 6]);
    expect(afterKo(6)).toEqual(["ko:takePrizes", 6]);
  });

  it("016 Blastoise: +30 to the Bench from your {W} Pokémon, once however many Blastoise", () => {
    const spread = (bench: readonly string[], active = WATER_MON) =>
      mustApply(board({ active, energy: [[WATER, 1]], bench }, { bench: [WALL, WALL] }), attack())
        .state.players.p2;
    expect(spread([m7(16)]).active?.damage).toBe(20);
    expect(spread([m7(16)]).bench.map((b) => b.damage)).toEqual([50, 50]);
    expect(spread([m7(16), m7(16)]).bench.map((b) => b.damage)).toEqual([50, 50]);
    expect(spread([]).bench.map((b) => b.damage)).toEqual([20, 20]);
    const aimed = mustApply(
      board({ active: WATER_MON, energy: [[WATER, 1]], bench: [m7(16)] }, { bench: [WALL, WALL] }),
      attack(1),
    );
    const done = answer(aimed.state, { kind: "pokemonMulti", refs: [at("p2", 1)] }).state;
    expect(done.players.p2.bench.map((b) => b.damage)).toEqual([0, 50]);
  });

  it("025 Pawmot: attacks twice, the second time after a promotion too", () => {
    const state = board({ active: m7(25), energy: [[LIGHTNING, 2]] });
    const once = mustApply(state, attack()).state;
    expect(once.phase).toMatchObject({ kind: "turn:action", seat: "p1" });
    const twice = mustApply(once, attack()).state;
    expect(foe(twice)).toBe(200);
    expect(twice.phase).toMatchObject({ kind: "turn:action", seat: "p2" });
    let ko = setDamage(
      board({ active: m7(25), energy: [[LIGHTNING, 2]] }, { bench: [WALL, WALL] }),
      "p2",
      300,
    );
    ko = mustApply(ko, attack()).state;
    ko = mustApply(ko, takePrizes("p1", 1)).state;
    ko = mustApply(ko, { type: "promote", seat: "p2", benchIndex: 0 }).state;
    expect(ko.phase).toMatchObject({ kind: "turn:action", seat: "p1" });
    expect(foe(mustApply(ko, attack()).state)).toBe(100);
  });

  it("027 Xatu: on evolving, you choose the opponent's Energy card and where it goes", () => {
    const natu = CARDS.find((c) => c.name === "Natu") as Card;
    const state = board(
      { active: natu.id, hand: [m7(27)] },
      { hand: [ITEM, WATER, SPECIAL], bench: [WALL] },
    );
    const evolved = mustApply(state, {
      type: "evolve",
      seat: "p1",
      uid: inHand(state, m7(27)),
      target: { spot: "active" },
    });
    expect(promptOf(evolved.state).kind).toBe("confirm");
    const parked = answer(evolved.state, { kind: "confirm", yes: true });
    expect(names(parked.events)).toContain("HAND_REVEALED");
    const uid = inHand(state, SPECIAL, "p2");
    expect(promptOf(parked.state)).toMatchObject({
      kind: "attachCards",
      candidates: [inHand(state, WATER, "p2"), uid],
      targets: [at("p2"), at("p2", 0)],
      max: 1,
    });
    const done = answer(parked.state, {
      kind: "attachCards",
      assignments: [{ uid, to: at("p2", 0) }],
    }).state;
    expect(done.players.p2.bench[0]?.energy).toEqual([uid]);
    expect(done.players.p2.hand).toHaveLength(2);
    expect(done.phase).toMatchObject({ kind: "turn:action", seat: "p1" });
    const declined = answer(evolved.state, { kind: "confirm", yes: false });
    expect(names(declined.events)).not.toContain("HAND_REVEALED");
  });

  it("039 Machamp: Resistance does not reduce Gutsy Fight; it still does 20 to itself", () => {
    const energy = [[FIGHTING, 4]] as const;
    const out = mustApply(board({ active: m7(39), energy }, { active: RESIST }), attack()).state;
    expect(foe(out)).toBe(250);
    expect(out.players.p1.active?.damage).toBe(20);
  });

  it("046 Hawlucha: Gutsy Fight costs {C} less for each Hawlucha in play", () => {
    const energy = [[FIGHTING, 3]] as const;
    expectErr(board({ active: m7(39), energy }), attack(), "ATTACK_COST_UNMET");
    const helped = board({ active: m7(39), energy, bench: [m7(46)] });
    expect(foe(mustApply(helped, attack()).state)).toBe(250);
    // Another attack keeps its cost.
    expectErr(
      board({ active: m7(16), energy: [[WATER, 2]], bench: [m7(46)] }),
      attack(),
      "ATTACK_COST_UNMET",
    );
  });

  it("047 Falinks: a Basic {F} Energy for each Benched Falinks, and only for them", () => {
    const state = board({
      active: m7(47),
      bench: [m7(47), WALL, m7(47)],
      deck: [FIGHTING, FIGHTING, FIGHTING, WATER],
    });
    let out = mustApply(state, use("Unity Squad"));
    const prompt = promptOf(out.state);
    if (prompt.kind !== "attachCards") throw new Error(prompt.kind);
    expect(prompt).toMatchObject({ targets: [at("p1", 0), at("p1", 2)], max: 2, maxPerTarget: 1 });
    out = answer(out.state, {
      kind: "attachCards",
      assignments: [
        { uid: prompt.candidates[0] as string, to: at("p1", 0) },
        { uid: prompt.candidates[1] as string, to: at("p1", 2) },
      ],
    });
    expect(out.state.players.p1.bench.map((b) => ids(out.state, b.energy))).toEqual([
      [FIGHTING],
      [],
      [FIGHTING],
    ]);
    expectErr(
      board({ active: m7(47), bench: [WALL], deck: [FIGHTING] }),
      use("Unity Squad"),
      "ABILITY_CONDITION_NOT_MET",
    );
  });

  it("063 Vibrava: used from the hand by discarding it, and shows your top card", () => {
    const state = board({ hand: [m7(63), m7(63), WATER], top: [SPECIAL] });
    const uid = inHand(state, m7(63));
    const act: GameAction = { type: "useHandAbility", seat: "p1", uid };
    expect(redactGame(state, "p1").phase).toMatchObject({
      handAbilities: [
        { uid, abilityName: "Quivering Feather" },
        { abilityName: "Quivering Feather" },
      ],
    });
    expect(redactGame(state, "p2").phase).not.toHaveProperty("handAbilities");
    const parked = mustApply(state, act);
    const top = state.players.p1.deck[0] as string;
    expect(promptOf(parked.state)).toMatchObject({ kind: "orderCards", candidates: [top] });
    const done = answer(parked.state, { kind: "orderCards", uids: [top] }).state;
    expect(done.players.p1.discard).toEqual([uid]);
    expect(done.players.p1.deck).toEqual(state.players.p1.deck);
    expectErr(done, act, "CARD_NOT_IN_HAND");
    mustApply(done, { type: "useHandAbility", seat: "p1", uid: inHand(done, m7(63)) });
    expectErr(
      state,
      { type: "useHandAbility", seat: "p1", uid: inHand(state, WATER) },
      "NO_SUCH_ABILITY",
    );
    expectErr(endTurn(state, "p1"), act, "WRONG_SEAT");
  });

  it("070 Persian: draws 2 with 2 Pay Day Pokémon in play, on either side of the Active Spot", () => {
    expectErr(
      board({ active: m7(70), bench: [PAY_DAY] }),
      use("Big Bonus"),
      "ABILITY_CONDITION_NOT_MET",
    );
    const out = mustApply(board({ active: m7(70), bench: [PAY_DAY, PAY_DAY] }), use("Big Bonus"));
    expect(out.state.players.p1.hand).toHaveLength(2);
  });

  it("071 Kecleon: takes the types of its Bench on top of its own", () => {
    POOL["as-weak-water"] = battler("as-weak-water", {
      hp: 400,
      types: ["Colorless"],
      weaknesses: [{ type: "Water", value: "×2" }],
    });
    const hit = (bench: readonly string[]) => {
      const state = board(
        { active: m7(71), bench, energy: [[FIRE, 3]] },
        { active: "as-weak-water" },
      );
      return foe(mustApply(withFaces(state, ["heads"]), attack()).state);
    };
    expect(hit([WALL])).toBe(120);
    expect(hit([WATER_MON])).toBe(240);
    // Two Kecleon do not chase each other's types forever.
    expect(hit([m7(71), WATER_MON])).toBe(240);
  });
});

describe("Attacks", () => {
  it("018 Quagsire: 20, or 140 for 1 revealed Crasher Wake's Passion, which stays in hand", () => {
    const energy = [[WATER, 1]] as const;
    expect(foe(mustApply(board({ active: m7(18), energy, hand: [ITEM] }), attack()).state)).toBe(
      20,
    );
    const state = board({ active: m7(18), energy, hand: [m7(76), m7(76)] });
    const parked = mustApply(state, attack());
    expect(promptOf(parked.state)).toMatchObject({ kind: "chooseCards", min: 0, max: 1 });
    const done = answer(parked.state, { kind: "cards", uids: [inHand(state, m7(76))] }).state;
    expect(foe(done)).toBe(140);
    expect(done.players.p1.hand).toHaveLength(2);
  });

  it("022 Oricorio: up to 3 Basic Pokémon from the opponent's hand onto their Bench", () => {
    const state = board(
      { active: m7(22), energy: [[WATER, 1]] },
      { hand: [WALL, WATER_MON, ITEM, PAY_DAY, HEAVY] },
    );
    const parked = mustApply(state, attack());
    expect(names(parked.events)).toContain("HAND_REVEALED");
    expect(promptOf(parked.state)).toMatchObject({ min: 0, max: 3 });
    const uids = [WALL, WATER_MON, PAY_DAY].map((id) => inHand(state, id, "p2"));
    const done = answer(parked.state, { kind: "cards", uids }).state;
    expect(done.players.p2.bench.map((b) => b.stack[0])).toEqual(uids);
    expect(ids(done, done.players.p2.hand)).toEqual(expect.arrayContaining([ITEM, HEAVY]));
  });

  it("033 Oranguru: 60 for each Benched Mega ex", () => {
    const state = board({ active: m7(33), energy: [[PSYCHIC, 3]], bench: [MEGA, EX, WALL, MEGA] });
    expect(foe(mustApply(state, attack(1)).state)).toBe(120);
  });

  it("034 Hatenna: orders the top 3 of the deck you pick", () => {
    const state = board({ active: m7(34), energy: [[PSYCHIC, 1]] });
    const asked = mustApply(state, attack());
    expect(promptOf(asked.state)).toMatchObject({
      labels: { yes: "Your deck", no: "Opponent's deck" },
    });
    for (const [yes, seat] of [
      [true, "p1"],
      [false, "p2"],
    ] as const) {
      const parked = answer(asked.state, { kind: "confirm", yes });
      const top = state.players[seat].deck.slice(0, 3);
      expect(promptOf(parked.state)).toMatchObject({ kind: "orderCards", candidates: top });
      const flipped = [...top].reverse();
      const done = answer(parked.state, { kind: "orderCards", uids: flipped }).state;
      // The opponent has drawn for their turn by now.
      const after = [...(seat === "p2" ? done.players.p2.hand : []), ...done.players[seat].deck];
      expect(after.slice(0, 3)).toEqual(flipped);
    }
  });

  it("036 Hatterene: 100, 200 or 300 by the Trainers milled", () => {
    const hit = (mine: string, theirs: string) => {
      const out = mustApply(
        board({ active: m7(36), energy: [[PSYCHIC, 2]], top: [mine] }, { top: [theirs] }),
        attack(1),
      ).state;
      expect(ids(out, out.players.p1.discard)).toEqual([mine]);
      expect(ids(out, out.players.p2.discard)).toEqual([theirs]);
      return foe(out);
    };
    expect([hit(ITEM, SUPPORTER), hit(ITEM, WATER), hit(WATER, WATER)]).toEqual([300, 200, 100]);
  });

  it("049 Single Strike Urshifu: 120, or 260 for discarding a {D} Energy", () => {
    const state = board({
      active: m7(49),
      energy: [
        [FIGHTING, 2],
        [DARK, 1],
      ],
    });
    const parked = mustApply(state, attack());
    const yes = answer(parked.state, { kind: "confirm", yes: true }).state;
    expect(foe(yes)).toBe(260);
    expect(ids(yes, yes.players.p1.discard)).toEqual([DARK]);
    expect(foe(answer(parked.state, { kind: "confirm", yes: false }).state)).toBe(120);
  });

  it("050 Rapid Strike Urshifu: 120, and 40 to each Benched Pokémon for a {W} Energy", () => {
    const state = board(
      {
        active: m7(50),
        energy: [
          [FIGHTING, 2],
          [WATER, 1],
        ],
      },
      { bench: [WALL, WALL] },
    );
    const parked = mustApply(state, attack());
    const yes = answer(parked.state, { kind: "confirm", yes: true }).state;
    expect([foe(yes), ...yes.players.p2.bench.map((b) => b.damage)]).toEqual([120, 40, 40]);
    expect(ids(yes, yes.players.p1.discard)).toEqual([WATER]);
    const no = answer(parked.state, { kind: "confirm", yes: false }).state;
    expect([foe(no), ...no.players.p2.bench.map((b) => b.damage)]).toEqual([120, 0, 0]);
    const dry = mustApply(board({ active: m7(50), energy: [[FIGHTING, 3]] }), attack()).state;
    expect(foe(dry)).toBe(120);
  });

  it("052 Malamar: copies an attack of the opponent's Active Mega ex, and of nothing else", () => {
    const energy = [[WATER, 1]] as const;
    const parked = mustApply(board({ active: m7(52), energy }, { active: MEGA }), attack());
    expect(promptOf(parked.state)).toMatchObject({ kind: "chooseAttack" });
    expect(foe(answer(parked.state, { kind: "attack", index: 1 }).state)).toBe(130);
    const out = mustApply(board({ active: m7(52), energy }, { active: EX }), attack()).state;
    expect(foe(out)).toBe(0);
  });

  it("062 Orthworm: switches, then takes a Basic {M} Energy from the discard pile", () => {
    const state = board({
      active: m7(62),
      energy: [[METAL, 1]],
      bench: [WALL, WATER_MON],
      discard: [METAL, WATER],
    });
    const parked = mustApply(state, attack());
    const done = answer(parked.state, { kind: "pokemon", ref: at("p1", 1) }).state;
    expect(ids(done, done.players.p1.active?.stack ?? [])).toEqual([WATER_MON]);
    const worm = done.players.p1.bench.find((b) => ids(done, b.stack)[0] === m7(62));
    expect(ids(done, worm?.energy ?? [])).toEqual([METAL, METAL]);
    const alone = board({ active: m7(62), energy: [[METAL, 1]], discard: [METAL] });
    expect(mustApply(alone, attack()).state.players.p1.active?.energy).toHaveLength(1);
  });

  it("064 Flygon: 90, and may shuffle 2 Energy into the opponent's deck", () => {
    const state = board(
      {
        active: m7(64),
        energy: [
          [GRASS, 1],
          [FIGHTING, 1],
        ],
      },
      {
        energy: [
          [WATER, 2],
          [FIRE, 1],
        ],
      },
    );
    const asked = mustApply(state, attack());
    const parked = answer(asked.state, { kind: "confirm", yes: true });
    const uids = state.players.p2.active?.energy.slice(1) ?? [];
    const done = answer(parked.state, { kind: "discardEnergy", uids });
    expect(foe(done.state)).toBe(90);
    expect(done.state.players.p2.active?.energy).toHaveLength(1);
    expect(done.state.players.p2.discard).toEqual([]);
    expect(names(done.events)).toContain("SHUFFLE");
    expect(foe(answer(asked.state, { kind: "confirm", yes: false }).state)).toBe(90);
  });

  it("072 Munchlax: up to 3 Pokémon with a Retreat Cost of 4", () => {
    const state = board({ active: m7(72), deck: [HEAVY, m7(73), m7(62), HEAVY, WATER_MON] });
    const parked = mustApply(state, attack());
    const prompt = promptOf(parked.state);
    if (prompt.kind !== "chooseCards") throw new Error(prompt.kind);
    expect(prompt).toMatchObject({ min: 0, max: 3 });
    expect(ids(state, prompt.candidates)).not.toContain(WATER_MON);
    expect(ids(state, prompt.candidates)).not.toContain(WALL);
    const done = answer(parked.state, { kind: "cards", uids: prompt.candidates.slice(0, 3) }).state;
    expect(done.players.p1.hand).toHaveLength(3);
  });

  it("073 Regigigas: discards as many as you say, 10 more for each", () => {
    const state = board({ active: m7(73), energy: [[WATER, 3]] });
    const parked = mustApply(state, attack());
    expect(promptOf(parked.state)).toMatchObject({ upTo: 10 });
    const done = answer(parked.state, { kind: "pokemon", ref: at("p1"), take: 7 }).state;
    expect(foe(done)).toBe(190);
    expect(done.players.p1.discard).toEqual(state.players.p1.deck.slice(0, 7));
    const none = answer(parked.state, { kind: "pokemon" }).state;
    expect(foe(none)).toBe(120);
    expect(none.players.p1.discard).toEqual([]);
    expectErr(
      parked.state,
      resolve({ kind: "pokemon", ref: at("p1"), take: 11 }),
      "BAD_EFFECT_CHOICE",
    );
  });
});

describe("the registry rows", () => {
  it("only the cards whose text no reader plays have one", () => {
    const rows = CARDS.filter((c) => programFor(c.id) !== undefined).map((c) => c.id);
    expect(rows).toEqual(
      [
        3, 13, 16, 18, 20, 25, 27, 30, 31, 34, 36, 39, 46, 47, 50, 54, 57, 59, 62, 63, 64, 70, 71,
        72, 73, 74, 75, 76, 77, 78,
      ].map(m7),
    );
  });
});
