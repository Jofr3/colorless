import { tcgdexCardSchema, tcgdexSerieSchema, tcgdexSetSchema } from "@colorless/schema";
import { describe, expect, it } from "vitest";
import cardEnergyBasic from "@colorless/schema/tcgdex-fixtures/card-energy-basic-sve-002.json";
import cardEnergySpecial from "@colorless/schema/tcgdex-fixtures/card-energy-special-sv02-191.json";
import cardEnergyNormalTag from "@colorless/schema/tcgdex-fixtures/card-energy-special-normal-tag-sv10.5b-086.json";
import cardPokemonAbility from "@colorless/schema/tcgdex-fixtures/card-pokemon-ability-sv01-081.json";
import cardTrainerFossil from "@colorless/schema/tcgdex-fixtures/card-trainer-fossil-sv07-129.json";
import cardTrainer from "@colorless/schema/tcgdex-fixtures/card-trainer-sv01-181.json";
import cardTrainerTm from "@colorless/schema/tcgdex-fixtures/card-trainer-tm-sv08-188.json";
import serieFull from "@colorless/schema/tcgdex-fixtures/serie-full-sv.json";
import setFull from "@colorless/schema/tcgdex-fixtures/set-full-sv01.json";
import {
  energyTypeOf,
  evolutionlessPokemon,
  evolvingBasics,
  mapCard,
  mapSerie,
  mapSet,
  printKey,
  suffixOf,
  tidyWhitespace,
  typelessEnergies,
  unresolvedEvolutions,
  weaklessLegalPokemon,
} from "./map";
import { EVOLUTION_SUPPLEMENT, UNPLAYABLE_EVOLUTIONS } from "./evolutionSupplement";
import { mapCardRow } from "../catalog/map";
import { simulationGaps } from "@colorless/engine";
import { TEXT_SUPPLEMENT } from "./textSupplement";
import { WEAK_RES_SUPPLEMENT } from "./weakResSupplement";

describe("mapSerie", () => {
  it("maps the full sv serie, keeping the extensionless origin logo URL", () => {
    const serie = tcgdexSerieSchema.parse(serieFull);
    expect(mapSerie(serie)).toEqual({
      id: "sv",
      name: "Scarlet & Violet",
      releaseDate: "2023-03-31",
      logoUrl: "https://assets.tcgdex.net/en/sv/sv01/logo",
    });
  });

  it("nulls the optional fields when absent", () => {
    const serie = tcgdexSerieSchema.parse({ id: "misc", name: "Miscellaneous", sets: [] });
    expect(mapSerie(serie)).toEqual({
      id: "misc",
      name: "Miscellaneous",
      releaseDate: null,
      logoUrl: null,
    });
  });
});

describe("mapSet", () => {
  it("maps the full sv01 set onto the sets row", () => {
    const set = tcgdexSetSchema.parse(setFull);
    expect(mapSet(set)).toEqual({
      id: "sv01",
      serieId: "sv",
      name: "Scarlet & Violet",
      logoUrl: "https://assets.tcgdex.net/en/sv/sv01/logo",
      symbolUrl: "https://assets.tcgdex.net/univ/sv/sv01/symbol",
      releaseDate: "2023-03-31",
      countTotal: 258,
      countOfficial: 198,
      legalStandard: false,
      legalExpanded: true,
      tcgOnline: null,
      abbreviation: "SVI",
    });
  });
});

describe("asset URLs off the asset origin", () => {
  const foreign = [
    "http://assets.tcgdex.net/en/sv/sv01/081",
    "https://evil.example/en/sv/sv01/081",
    "javascript:alert(1)",
    "not a url",
  ];

  it("drop to no image on cards, sets and series", () => {
    for (const url of foreign) {
      const card = tcgdexCardSchema.parse({ ...cardPokemonAbility, image: url });
      expect(mapCard(card).imageUrl).toBeNull();
      const set = mapSet(tcgdexSetSchema.parse({ ...setFull, logo: url, symbol: url }));
      expect([set.logoUrl, set.symbolUrl]).toEqual([null, null]);
      expect(mapSerie(tcgdexSerieSchema.parse({ ...serieFull, logo: url })).logoUrl).toBeNull();
    }
  });
});

describe("mapCard", () => {
  it("maps a Pokémon: battle fields filled, Trainer/Energy fields null", () => {
    const card = tcgdexCardSchema.parse(cardPokemonAbility);
    expect(mapCard(card)).toEqual({
      id: "sv01-081",
      setId: "sv01",
      localId: "081",
      name: "Miraidon ex",
      category: "Pokemon",
      illustrator: "5ban Graphics",
      rarity: "Double rare",
      regulationMark: "G",
      hp: 220,
      stage: "Basic",
      suffix: "ex",
      evolveFrom: null,
      typesJson: ["Lightning"],
      retreat: 1,
      abilitiesJson: [
        {
          type: "Ability",
          name: "Tandem Unit",
          effect:
            "Once during your turn, you may search your deck for up to 2 Basic {L} Pokémon and put them onto your Bench. Then, shuffle your deck.",
        },
      ],
      attacksJson: [
        {
          cost: ["Lightning", "Lightning", "Colorless"],
          name: "Photon Blaster",
          effect: "During your next turn, this Pokémon can't attack.",
          damage: 220,
        },
      ],
      weaknessesJson: [{ type: "Fighting", value: "×2" }],
      resistancesJson: null,
      trainerType: null,
      energyType: null,
      effect: null,
      legalStandard: false,
      legalExpanded: true,
      printKey: expect.any(String),
      legalStandardEffective: false,
      legalExpandedEffective: true,
      variantsJson: {
        firstEdition: false,
        holo: false,
        normal: false,
        reverse: false,
        wPromo: false,
      },
      imageUrl: "https://assets.tcgdex.net/en/sv/sv01/081",
      updated: card.updated ?? null,
    });
  });

  it("maps a Trainer: effect/trainerType filled, Pokémon fields null", () => {
    const card = tcgdexCardSchema.parse(cardTrainer);
    const row = mapCard(card);
    expect(row.category).toBe("Trainer");
    expect(row.trainerType).toBe("Item");
    expect(row.effect).toMatch(/^Search your deck for a Basic Pokémon/);
    expect(row.energyType).toBeNull();
    expect(row.hp).toBeNull();
    expect(row.typesJson).toBeNull();
    expect(row.attacksJson).toBeNull();
    expect(row.abilitiesJson).toBeNull();
    expect(row.suffix).toBeNull();
    expect(row.imageUrl).toBe("https://assets.tcgdex.net/en/sv/sv01/181");
  });

  it("maps a fossil Trainer: hp and the printed Ability kept, the rest of the Pokémon face null", () => {
    const row = mapCard(tcgdexCardSchema.parse(cardTrainerFossil));
    expect(row.category).toBe("Trainer");
    expect(row.trainerType).toBe("Item");
    expect(row.hp).toBe(60);
    expect(row.abilitiesJson).toEqual([
      {
        type: "Ability",
        name: "Protective Cover",
        effect:
          "Prevent all effects of attacks used by your opponent's Pokémon done to this Pokémon. (Damage is not an effect.)",
      },
    ]);
    expect(row.attacksJson).toBeNull();
    // Not printed on the Trainer, so still null: the face's type, stage and
    // retreat are the RULE text's ("a 60-HP Basic {C} Pokémon … can't retreat").
    expect(row.typesJson).toBeNull();
    expect(row.stage).toBeNull();
    expect(row.retreat).toBeNull();
    expect(row.effect).toMatch(/^Play this card as if it were a 60-HP Basic \{C\} Pokémon\./);
  });

  it("maps a Technical Machine: the printed attack kept, no hp, no Ability", () => {
    const row = mapCard(tcgdexCardSchema.parse(cardTrainerTm));
    expect(row.trainerType).toBe("Tool");
    expect(row.attacksJson).toEqual([
      {
        cost: ["Grass", "Water", "Psychic"],
        name: "Fluorite",
        effect:
          "Discard all Energy from this Pokémon, and heal all damage from each of your Tera Pokémon.",
      },
    ]);
    expect(row.hp).toBeNull();
    expect(row.abilitiesJson).toBeNull();
  });

  it("maps a basic Energy: energyType filled, no effect, no image", () => {
    const card = tcgdexCardSchema.parse(cardEnergyBasic);
    const row = mapCard(card);
    expect(row.category).toBe("Energy");
    expect(row.energyType).toBe("Normal");
    expect(row.effect).toBeNull();
    expect(row.trainerType).toBeNull();
    expect(row.imageUrl).toBeNull();
    expect(row.legalStandard).toBe(true);
    expect(row.legalExpanded).toBe(true);
    expect(row.variantsJson).toEqual({
      firstEdition: false,
      holo: false,
      normal: true,
      reverse: true,
      wPromo: false,
    });
  });

  it("maps a special Energy with rules text", () => {
    const card = tcgdexCardSchema.parse(cardEnergySpecial);
    const row = mapCard(card);
    expect(row.category).toBe("Energy");
    expect(row.effect).not.toBeNull();
  });

  it('writes "Special" for a Normal-tagged Energy that prints rules text (Prism Energy sv10.5b-086)', () => {
    const card = tcgdexCardSchema.parse(cardEnergyNormalTag);
    expect(card.category === "Energy" ? card.energyType : null).toBe("Normal");
    const row = mapCard(card);
    expect(row.energyType).toBe("Special");
    expect(row.effect).toContain("provides every type of Energy");
    // A Special tagged Special is unchanged.
    expect(mapCard(tcgdexCardSchema.parse(cardEnergySpecial)).energyType).toBe("Special");
  });

  it("writes tcgdex's markup in the `sv` spelling: attacks, Abilities and a Trainer's effect", () => {
    const base = tcgdexCardSchema.parse(cardPokemonAbility);
    if (base.category !== "Pokemon") throw new Error("fixture is a Pokémon");
    const row = mapCard({
      ...base,
      abilities: [
        {
          type: "Ability",
          name: "Nighttime Byway",
          effect: "Your Active Pokémon's Retreat Cost is ColorlessColorless less.",
        },
      ],
      attacks: [
        { cost: ["Colorless"], name: "Tackle", damage: 10 },
        {
          cost: ["Water"],
          name: "Hydro Pump",
          effect:
            'This attack does 30 more damage for each <span class="energy-symbol Water" title="Water">Water</span> Energy attached to this Pokémon. <em>(Hi.)</em>',
        },
        {
          cost: ["Fire"],
          name: "Inferno X",
          effect: "Discard any amount of [R] Energy from among your Pokémon.",
        },
      ],
    });
    expect(row.abilitiesJson).toEqual([
      {
        type: "Ability",
        name: "Nighttime Byway",
        effect: "Your Active Pokémon's Retreat Cost is {C}{C} less.",
      },
    ]);
    expect(row.attacksJson).toEqual([
      { cost: ["Colorless"], name: "Tackle", damage: 10 },
      {
        cost: ["Water"],
        name: "Hydro Pump",
        effect:
          "This attack does 30 more damage for each {W} Energy attached to this Pokémon. (Hi.)",
      },
      {
        cost: ["Fire"],
        name: "Inferno X",
        effect: "Discard any amount of {R} Energy from among your Pokémon.",
      },
    ]);
    const trainer = tcgdexCardSchema.parse(cardTrainer);
    if (trainer.category !== "Trainer") throw new Error("fixture is a Trainer");
    expect(mapCard({ ...trainer, effect: "Attach a Basic Fire Energy card." }).effect).toBe(
      "Attach a Basic {R} Energy card.",
    );
    expect(mapCard(base).attacksJson).toEqual(base.attacks);
    expect(mapCard(base).abilitiesJson).toEqual(base.abilities);
  });

  it("writes an Energy's rules text and a Trainer's printed attack in the `sv` spelling", () => {
    const energy = tcgdexCardSchema.parse(cardEnergySpecial);
    if (energy.category !== "Energy") throw new Error("fixture is an Energy");
    expect(
      mapCard({ ...energy, effect: "This card provides ColorlessColorless Energy." }).effect,
    ).toBe("This card provides {C}{C} Energy.");
    const tm = tcgdexCardSchema.parse(cardTrainerTm);
    if (tm.category !== "Trainer") throw new Error("fixture is a Trainer");
    const attacks = (tm.attacks ?? []).map((attack) => ({
      ...attack,
      effect: `${attack.effect} <em>(Hi.)</em>`,
    }));
    expect(mapCard({ ...tm, attacks }).attacksJson).toEqual([
      {
        cost: ["Grass", "Water", "Psychic"],
        name: "Fluorite",
        effect:
          "Discard all Energy from this Pokémon, and heal all damage from each of your Tera Pokémon. (Hi.)",
      },
    ]);
  });

  it("energyTypeOf: no text keeps the tag; blank text is no text; a sentinel is still NULL", () => {
    expect(energyTypeOf("Normal", undefined)).toBe("Normal");
    expect(energyTypeOf("Normal", "")).toBe("Normal");
    expect(energyTypeOf("Normal", " \n ")).toBe("Normal");
    expect(energyTypeOf("Normal", "Rules.")).toBe("Special");
    expect(energyTypeOf("Special", undefined)).toBe("Special");
    expect(energyTypeOf("None", "Rules.")).toBeNull();
    expect(energyTypeOf(undefined, undefined)).toBeNull();
  });

  it("normalises upstream 'None' sentinels to NULL instead of storing them", () => {
    const card = tcgdexCardSchema.parse({
      ...(cardTrainer as Record<string, unknown>),
      rarity: "None",
      regulationMark: "None",
    });
    const row = mapCard(card);
    expect(row.rarity).toBeNull();
    expect(row.regulationMark).toBeNull();
    // Untouched: the sentinel guard is not a general string filter.
    expect(row.trainerType).toBe("Item");
    expect(row.illustrator).not.toBeNull();
  });

  it("normalises a 'None' suffix to NULL, and an absent one too", () => {
    const sentinel = mapCard(
      tcgdexCardSchema.parse({
        ...(cardPokemonAbility as Record<string, unknown>),
        suffix: "None",
      }),
    );
    expect(sentinel.suffix).toBeNull();

    const { suffix: _suffix, ...withoutSuffix } = cardPokemonAbility as Record<string, unknown>;
    expect(mapCard(tcgdexCardSchema.parse(withoutSuffix)).suffix).toBeNull();
  });

  it("spells a Pokémon ex's 'EX' suffix 'ex' and leaves a Pokémon-EX's alone", () => {
    const base = cardPokemonAbility as Record<string, unknown>;
    const ex = mapCard(tcgdexCardSchema.parse({ ...base, name: "Mega Golurk ex", suffix: "EX" }));
    expect(ex.suffix).toBe("ex");
    const pokemonEx = mapCard(
      tcgdexCardSchema.parse({ ...base, name: "Rayquaza EX", suffix: "EX" }),
    );
    expect(pokemonEx.suffix).toBe("EX");
    expect(suffixOf("Mega Golurk ex", "ex")).toBe("ex");
    expect(suffixOf("Exeggutor", "EX")).toBe("EX");
  });

  it("defaults a missing upstream `legal` block to false/false", () => {
    const { legal: _legal, ...withoutLegal } = tcgdexCardSchema.parse(cardEnergyBasic);
    const card = tcgdexCardSchema.parse(withoutLegal);
    const row = mapCard(card);
    expect(row.legalStandard).toBe(false);
    expect(row.legalExpanded).toBe(false);
  });
});

describe("printKey", () => {
  const base = mapCard(tcgdexCardSchema.parse(cardPokemonAbility));
  it("ignores everything that differs between reprints", () => {
    const reprint = {
      ...base,
      id: "sv08.5-999",
      setId: "sv08.5",
      localId: "999",
      rarity: "Rare",
      illustrator: "Someone Else",
      regulationMark: "I",
      legalStandard: true,
      legalExpanded: true,
      imageUrl: null,
      updated: null,
      variantsJson: null,
      name: `  ${base.name.toUpperCase()}  `,
    };
    expect(printKey(reprint)).toBe(printKey(base));
  });
  it("separates prints whose rules differ", () => {
    expect(printKey({ ...base, hp: (base.hp ?? 0) + 10 })).not.toBe(printKey(base));
    expect(printKey({ ...base, attacksJson: [] })).not.toBe(printKey(base));
    expect(printKey({ ...base, category: "Trainer" })).not.toBe(printKey(base));
  });
  it("is 16 hex characters and seeds the effective flags with the print's own", () => {
    expect(base.printKey).toMatch(/^[0-9a-f]{16}$/);
    expect(base.legalStandardEffective).toBe(base.legalStandard);
    expect(base.legalExpandedEffective).toBe(base.legalExpanded);
  });
});

describe("Weakness / Resistance supplement (card revision B39)", () => {
  // The Miraidon ex fixture with its id moved into White Flare and tcgdex's two
  // fields dropped — the shape every sv10.5w / sv10.5b payload arrives in.
  function bare(id: string, overrides: Record<string, unknown> = {}) {
    const {
      weaknesses: _w,
      resistances: _r,
      ...rest
    } = cardPokemonAbility as Record<string, unknown>;
    return tcgdexCardSchema.parse({
      ...rest,
      id,
      legal: { standard: true, expanded: true },
      ...overrides,
    });
  }

  it("fills both fields from the table when tcgdex sends neither", () => {
    const row = mapCard(bare("sv10.5w-063"));
    expect(row.weaknessesJson).toEqual([{ type: "Lightning", value: "×2" }]);
    expect(row.resistancesJson).toEqual([{ type: "Fighting", value: "-30" }]);
  });

  it("leaves resistance null for an entry that prints none", () => {
    const row = mapCard(bare("sv10.5w-001"));
    expect(row.weaknessesJson).toEqual([{ type: "Fire", value: "×2" }]);
    expect(row.resistancesJson).toBeNull();
  });

  it("lets upstream win when tcgdex sends either field", () => {
    const sent = [{ type: "Water", value: "×2" }];
    expect(mapCard(bare("sv10.5w-063", { weaknesses: sent })).weaknessesJson).toEqual(sent);
    expect(mapCard(bare("sv10.5w-063", { weaknesses: sent })).resistancesJson).toBeNull();
  });

  it("feeds the print key, so a patched print is not keyed as a weakless one", () => {
    const patched = mapCard(bare("sv10.5w-063"));
    expect(patched.printKey).not.toBe(
      printKey({ ...patched, weaknessesJson: null, resistancesJson: null }),
    );
  });

  it("leaves an id outside the table null", () => {
    const row = mapCard(bare("mfb-1"));
    expect(row.weaknessesJson).toBeNull();
    expect(row.resistancesJson).toBeNull();
  });

  it("flags a legal non-Dragon Pokémon with no Weakness, and nothing else", () => {
    const flagged = mapCard(bare("mfb-1"));
    const dragon = { ...flagged, id: "x-dragon", typesJson: ["Dragon"] };
    const notLegal = { ...flagged, id: "x-rotated", legalStandard: false };
    const patched = mapCard(bare("sv10.5w-063"));
    const trainer = mapCard(tcgdexCardSchema.parse(cardTrainer));
    expect(weaklessLegalPokemon([flagged, dragon, notLegal, patched, trainer])).toEqual(["mfb-1"]);
  });

  it("holds only well-formed entries", () => {
    const types = new Set([
      "Grass",
      "Fire",
      "Water",
      "Lightning",
      "Psychic",
      "Fighting",
      "Darkness",
      "Metal",
      "Colorless",
    ]);
    const ids = Object.keys(WEAK_RES_SUPPLEMENT);
    expect(ids).toHaveLength(345);
    for (const [id, entry] of Object.entries(WEAK_RES_SUPPLEMENT)) {
      expect(id, id).toMatch(/^(sv10\.5w|sv10\.5b|svp)-\d{3}$/);
      expect(entry.weaknesses, id).toHaveLength(1);
      for (const w of entry.weaknesses) {
        expect(types.has(w.type), id).toBe(true);
        expect(w.value, id).toBe("×2");
      }
      for (const r of entry.resistances ?? []) {
        expect(types.has(r.type), id).toBe(true);
        expect(r.value, id).toBe("-30");
      }
      expect(entry.from, id).toMatch(/^[PTJMXS]+$/);
    }
  });
});

describe("evolution supplement (card revision Deferred 2 and 13)", () => {
  function evolving(
    id: string,
    name: string,
    stage: string,
    overrides: Record<string, unknown> = {},
  ) {
    const { evolveFrom: _e, ...rest } = cardPokemonAbility as Record<string, unknown>;
    return tcgdexCardSchema.parse({ ...rest, id, name, stage, ...overrides });
  }

  it("fills the evolution tcgdex leaves out, and the stage only where the table gives one", () => {
    const cacturne = mapCard(evolving("me06-005", "Cacturne", "Stage1"));
    expect([cacturne.stage, cacturne.evolveFrom]).toEqual(["Stage1", "Cacnea"]);
    const talonflame = mapCard(evolving("me06-088", "Talonflame ex", "Basic"));
    expect([talonflame.stage, talonflame.evolveFrom]).toEqual(["Stage2", "Fletchinder"]);
  });

  it("lets upstream's evolution win and still gives the table's stage over tcgdex's Basic", () => {
    const sent = mapCard(
      evolving("me06-088", "Talonflame ex", "Basic", { evolveFrom: "Fletchling" }),
    );
    expect([sent.stage, sent.evolveFrom]).toEqual(["Stage2", "Fletchling"]);
  });

  it("keeps an Evolution ex evolving when tcgdex adds its evolveFrom but leaves it Basic", () => {
    const golisopod = mapCard(
      evolving("me06-011", "Mega Golisopod ex", "Basic", { evolveFrom: "Wimpod" }),
    );
    expect([golisopod.stage, golisopod.evolveFrom]).toEqual(["Stage1", "Wimpod"]);
    expect(evolvingBasics([golisopod])).toEqual([]);
  });

  it("gives the table's stage when tcgdex sends none", () => {
    const row = mapCard(evolving("me06-011", "Mega Golisopod ex", "None"));
    expect([row.stage, row.evolveFrom]).toEqual(["Stage1", "Wimpod"]);
  });

  it("lets upstream win once tcgdex sends an evolving stage", () => {
    const sent = mapCard(evolving("me06-088", "Talonflame ex", "Stage1"));
    expect([sent.stage, sent.evolveFrom]).toEqual(["Stage1", "Fletchinder"]);
  });

  it("feeds the print key", () => {
    const row = mapCard(evolving("me06-005", "Cacturne", "Stage1"));
    expect(row.printKey).not.toBe(printKey({ ...row, evolveFrom: null }));
  });

  it("flags a Pokémon of any stage but Basic with no evolution, and nothing else", () => {
    const flagged = mapCard(evolving("x-001", "Cacturne", "Stage1"));
    const stage2 = { ...flagged, id: "x-002", stage: "Stage2" };
    const breakStage = { ...flagged, id: "x-003", stage: "BREAK" };
    const vmax = { ...flagged, id: "x-004", stage: "VMAX" };
    const stageless = { ...flagged, id: "x-005", stage: null };
    const basic = { ...flagged, id: "x-006", stage: "Basic" };
    const patched = mapCard(evolving("me06-005", "Cacturne", "Stage1"));
    const trainer = mapCard(tcgdexCardSchema.parse(cardTrainer));
    expect(
      evolutionlessPokemon([flagged, stage2, breakStage, vmax, stageless, basic, patched, trainer]),
    ).toEqual(["x-001", "x-002", "x-003", "x-004", "x-005"]);
  });

  it("flags a Basic with an evolution, and nothing else", () => {
    const flagged = mapCard(evolving("x-001", "Cacturne", "Basic", { evolveFrom: "Cacnea" }));
    const stage1 = { ...flagged, id: "x-002", stage: "Stage1" };
    const basic = { ...flagged, id: "x-003", evolveFrom: null };
    const trainer = mapCard(tcgdexCardSchema.parse(cardTrainer));
    expect(evolvingBasics([flagged, stage1, basic, trainer])).toEqual(["x-001"]);
  });

  it("flags an evolution from a name no card has, and nothing else", () => {
    const flagged = mapCard(evolving("x-001", "Cacturne", "Stage1", { evolveFrom: "Cacnae" }));
    const known = { ...flagged, id: "x-002", evolveFrom: "Cacnea" };
    const fossil = { ...flagged, id: "x-003", evolveFrom: "Antique Root Fossil" };
    const basic = { ...flagged, id: "x-004", stage: "Basic", evolveFrom: null };
    const trainer = mapCard(tcgdexCardSchema.parse(cardTrainer));
    const names = new Set(["Cacnea", "Antique Root Fossil"]);
    expect(unresolvedEvolutions([flagged, known, fossil, basic, trainer], names)).toEqual([
      "x-001",
    ]);
  });

  it("lets through the Expanded evolutions listed as unplayable, and only those, which the engine marks as a play gap (COR-P0)", () => {
    const greninja = mapCard(evolving("30th-c-009", "Greninja BREAK", "BREAK"));
    const mew = mapCard(evolving("30th-c-026", "Mew VMAX", "VMAX"));
    const tyranitar = mapCard(
      evolving("30th-c-006", "Dark Tyranitar", "Stage2", { evolveFrom: "Dark Pupitar" }),
    );
    const names = new Set(["Greninja", "Mew V", "Larvitar"]);
    expect(evolutionlessPokemon([greninja, mew, tyranitar])).toEqual([]);
    expect(unresolvedEvolutions([greninja, mew, tyranitar], names)).toEqual([]);
    const unlisted = [greninja, mew, tyranitar].map((row) => ({ ...row, id: `x-${row.id}` }));
    expect(evolutionlessPokemon(unlisted)).toEqual(["x-30th-c-009", "x-30th-c-026"]);
    expect(unresolvedEvolutions(unlisted, names)).toEqual(["x-30th-c-006"]);
    expect(Object.keys(UNPLAYABLE_EVOLUTIONS).sort()).toEqual([
      "30th-c-006",
      "30th-c-009",
      "30th-c-026",
    ]);
    for (const row of [greninja, mew, tyranitar]) {
      expect(simulationGaps(mapCardRow(row)), row.id).toContain("play");
    }
  });

  it("holds only well-formed entries", () => {
    const entries = Object.entries(EVOLUTION_SUPPLEMENT);
    expect(entries).toHaveLength(83);
    for (const [id, entry] of entries) {
      expect(id, id).toMatch(/^(30th|30th-c|me06|mfb)-\d+$/);
      expect(entry.evolveFrom, id).not.toBe("");
      expect(entry.from, id).toMatch(/^(M|B|T [a-z0-9.]+-\d+)$/);
    }
  });
});

describe("typelessEnergies (COR-P4)", () => {
  const special = mapCard(tcgdexCardSchema.parse(cardEnergySpecial));
  const typeless = (id: string) => ({ ...special, id, energyType: null, effect: null });

  it("flags an Energy tcgdex sent with no energyType, and nothing else", () => {
    const basic = mapCard(tcgdexCardSchema.parse(cardEnergyBasic));
    const trainer = mapCard(tcgdexCardSchema.parse(cardTrainer));
    expect(typelessEnergies([typeless("me07-140"), special, basic, trainer])).toEqual(["me07-140"]);
  });
});

describe("tidyWhitespace", () => {
  it("turns a tab run into one space, and drops it before a comma", () => {
    expect(tidyWhitespace("use this Ability.\t\tDraw a card.")).toBe(
      "use this Ability. Draw a card.",
    );
    expect(tidyWhitespace("(before your attack)\t   , if")).toBe("(before your attack), if");
    expect(tidyWhitespace("no tabs here")).toBe("no tabs here");
  });

  it("is applied to Ability, attack and rules text", () => {
    const row = mapCard(
      tcgdexCardSchema.parse({
        ...(cardPokemonAbility as Record<string, unknown>),
        abilities: [
          { type: "Ability", name: "Deep Sea Draw", effect: "use this Ability.\t\tDraw a card." },
        ],
      }),
    );
    expect(row.abilitiesJson?.[0]?.effect).toBe("use this Ability. Draw a card.");
  });
});

describe("TEXT_SUPPLEMENT", () => {
  const raw = (fixture: unknown, patch: Record<string, unknown>) => {
    const card = { ...(fixture as Record<string, unknown>), ...patch };
    for (const [key, value] of Object.entries(patch)) if (value === undefined) delete card[key];
    return mapCard(tcgdexCardSchema.parse(card));
  };
  const at = (id: string) => ({ id, set: { ...(cardTrainer as { set: object }).set, id: "me06" } });

  it("gives a text-less Trainer its row's effect, and tcgdex text wins once sent", () => {
    expect(raw(cardTrainer, { ...at("me06-093"), effect: undefined }).effect).toBe(
      "Heal 50 damage from each Pokémon (both yours and your opponent's).",
    );
    expect(raw(cardTrainer, { ...at("me06-093"), effect: "Upstream text." }).effect).toBe(
      "Upstream text.",
    );
  });

  it("makes a typeless, text-less Energy a Special Energy with its row's text", () => {
    const row = raw(cardEnergySpecial, {
      ...at("me06-133"),
      energyType: undefined,
      effect: undefined,
    });
    expect(row.energyType).toBe("Special");
    expect(row.effect).toContain("The {G} Pokémon this card is attached to gets +20 HP.");
    expect(typelessEnergies([row])).toEqual([]);
  });

  it("turns Azurill's Ability block into its free attack", () => {
    const row = raw(cardPokemonAbility, {
      ...at("me06-080"),
      attacks: undefined,
      abilities: [{ type: "Ability", name: "Bouncy-Bounce Charge", effect: "<p>Search…</p>" }],
    });
    expect(row.abilitiesJson).toBeNull();
    expect(row.attacksJson).toEqual([
      {
        name: "Bouncy-Bounce Charge",
        effect:
          "Search your deck for an Energy card and attach it to 1 of your Benched Pokémon. Then, shuffle your deck.",
      },
    ]);
  });

  it("names a source for every row", () => {
    for (const [id, entry] of Object.entries(TEXT_SUPPLEMENT)) {
      expect(entry.from, id).toMatch(/^(M [a-z0-9.]+-\d+; )?L [A-Z]+\/\d+$/);
      expect(entry.effect !== undefined || entry.attacks !== undefined, id).toBe(true);
    }
  });
});

describe("Weakness and Resistance multipliers", () => {
  it("writes tcgdex's x2 as ×2", () => {
    const row = raw2({ weaknesses: [{ type: "Water", value: "x2" }] });
    expect(row.weaknessesJson).toEqual([{ type: "Water", value: "×2" }]);
  });

  it("leaves ×2 and a -30 Resistance as sent", () => {
    const row = raw2({
      weaknesses: [{ type: "Water", value: "×2" }],
      resistances: [{ type: "Fighting", value: "-30" }],
    });
    expect(row.weaknessesJson).toEqual([{ type: "Water", value: "×2" }]);
    expect(row.resistancesJson).toEqual([{ type: "Fighting", value: "-30" }]);
  });

  function raw2(patch: Record<string, unknown>) {
    return mapCard(
      tcgdexCardSchema.parse({ ...(cardPokemonAbility as Record<string, unknown>), ...patch }),
    );
  }
});
