// tcgdex to catalog-row mapping. Every column is always emitted, explicit null included, so upserts
// stay rectangular and reruns overwrite stale values. Sentinels normalise to null on vocabulary
// columns. A Trainer keeps the `hp`, abilities and attacks it prints. All printed text goes through
// `normalizeCardText`.

import { isSpecialEnergy, normalizeCardText } from "@colorless/engine";
import type { TcgdexCard, TcgdexSerie, TcgdexSet } from "@colorless/schema";
import { isAssetOriginUrl } from "../assets/files";
import type { cards, series, sets } from "../db/schema";
import { normalizeSentinel } from "../sentinel";
import { EVOLUTION_SUPPLEMENT, UNPLAYABLE_EVOLUTIONS } from "./evolutionSupplement";
import { TEXT_SUPPLEMENT } from "./textSupplement";
import { WEAK_RES_SUPPLEMENT } from "./weakResSupplement";

export type SeriesRow = Required<typeof series.$inferInsert>;
export type SetRow = Required<typeof sets.$inferInsert>;
export type CardRow = Required<typeof cards.$inferInsert>;

/** An upstream asset base URL, kept only on the asset origin: the /assets mirror fetches from it
    and stores what it gets for good, so any other host or scheme is dropped as no image. */
function assetBase(url: string | undefined): string | null {
  return url !== undefined && isAssetOriginUrl(url) ? url : null;
}

export function mapSerie(serie: TcgdexSerie): SeriesRow {
  return {
    id: serie.id,
    name: serie.name,
    releaseDate: serie.releaseDate ?? null,
    logoUrl: assetBase(serie.logo),
  };
}

export function mapSet(set: TcgdexSet): SetRow {
  return {
    id: set.id,
    serieId: set.serie.id,
    name: set.name,
    logoUrl: assetBase(set.logo),
    symbolUrl: assetBase(set.symbol),
    releaseDate: set.releaseDate,
    countTotal: set.cardCount.total,
    countOfficial: set.cardCount.official,
    legalStandard: set.legal.standard,
    legalExpanded: set.legal.expanded,
    tcgOnline: set.tcgOnline ?? null,
    abbreviation: set.abbreviation?.official ?? null,
  };
}

/** FNV-1a over UTF-16 code units, two independent 32-bit lanes → 16 hex chars.
    Pure JS so the Worker bundle needs no crypto import for a column it only reads. */
function fnv64(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x050c5d1f;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ (c + 1), 0x01000193) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** The functional identity of a print: everything the reprint rule compares.
    A Trainer or Energy is its name, subtype and rules text; a Pokémon also
    its HP, stage, suffix, evolution, types, retreat, abilities, attacks,
    weakness and resistance. Set, number, rarity, art, regulation mark and
    legality are NOT part of it — those are what differ between reprints.
    Strings compare whitespace-collapsed and case-insensitively. */
export function printKey(row: CardRow): string {
  const parts: unknown[] = [row.category, row.name];
  switch (row.category) {
    case "Pokemon":
      parts.push(
        row.hp,
        row.stage,
        row.suffix,
        row.evolveFrom,
        row.typesJson,
        row.retreat,
        row.abilitiesJson,
        row.attacksJson,
        row.weaknessesJson,
        row.resistancesJson,
      );
      break;
    case "Trainer":
      parts.push(row.trainerType, row.effect, row.hp, row.abilitiesJson, row.attacksJson);
      break;
    case "Energy":
      parts.push(row.energyType, row.effect);
      break;
  }
  const text = JSON.stringify(parts, (_key, value: unknown) =>
    typeof value === "string" ? value.replace(/\s+/g, " ").trim().toLowerCase() : value,
  );
  return fnv64(text);
}

export function mapCard(card: TcgdexCard): CardRow {
  const row = mapCardFields(card);
  // The post-pass OR's these across the key; until it runs they are this print's own.
  return {
    ...row,
    printKey: printKey(row),
    legalStandardEffective: row.legalStandard,
    legalExpandedEffective: row.legalExpanded,
  };
}

function mapCardFields(card: TcgdexCard): CardRow {
  // Every category-specific column defaults to null; each branch fills its own.
  const base: CardRow = {
    id: card.id,
    setId: card.set.id,
    localId: card.localId,
    name: card.name,
    category: card.category,
    illustrator: normalizeSentinel(card.illustrator),
    rarity: normalizeSentinel(card.rarity),
    regulationMark: normalizeSentinel(card.regulationMark),
    hp: null,
    stage: null,
    suffix: null,
    evolveFrom: null,
    typesJson: null,
    retreat: null,
    abilitiesJson: null,
    attacksJson: null,
    weaknessesJson: null,
    resistancesJson: null,
    trainerType: null,
    energyType: null,
    effect: null,
    legalStandard: card.legal?.standard ?? false,
    legalExpanded: card.legal?.expanded ?? false,
    printKey: null,
    legalStandardEffective: null,
    legalExpandedEffective: null,
    variantsJson: card.variants ?? null,
    imageUrl: assetBase(card.image),
    updated: card.updated ?? null,
  };
  // Upstream wins field by field over the text supplement (./textSupplement.ts).
  const text = TEXT_SUPPLEMENT[card.id];
  switch (card.category) {
    case "Pokemon": {
      // A Pokémon tcgdex sends with neither field takes the supplement's
      // (./weakResSupplement.ts); either upstream field present means upstream wins.
      const supplement =
        card.weaknesses === undefined && card.resistances === undefined
          ? WEAK_RES_SUPPLEMENT[card.id]
          : undefined;
      const evolveFrom = normalizeSentinel(card.evolveFrom);
      const stage = normalizeSentinel(card.stage);
      // Upstream wins field by field once it sends an evolution or an evolving stage
      // (./evolutionSupplement.ts).
      const evolution = EVOLUTION_SUPPLEMENT[card.id];
      const supplementAttacks = card.attacks === undefined ? text?.attacks : undefined;
      const attacks = card.attacks ?? supplementAttacks;
      const abilities =
        supplementAttacks !== undefined && text?.noAbilities ? undefined : card.abilities;
      return {
        ...base,
        hp: card.hp ?? null,
        stage: stage === null || stage === "Basic" ? (evolution?.stage ?? stage) : stage,
        suffix: suffixOf(card.name, normalizeSentinel(card.suffix)),
        evolveFrom: evolveFrom ?? evolution?.evolveFrom ?? null,
        typesJson: card.types ?? null,
        retreat: card.retreat ?? null,
        abilitiesJson: textBlocks(abilities),
        attacksJson: textBlocks(attacks),
        weaknessesJson: multipliers(card.weaknesses) ?? supplement?.weaknesses ?? null,
        resistancesJson: multipliers(card.resistances) ?? supplement?.resistances ?? null,
      };
    }
    case "Trainer": {
      const effect = card.effect ?? text?.effect;
      return {
        ...base,
        // The Pokémon face a Trainer prints, such as a fossil's HP or a Technical Machine's attack;
        // null when not printed.
        hp: card.hp ?? null,
        abilitiesJson: textBlocks(card.abilities),
        attacksJson: textBlocks(card.attacks),
        trainerType: normalizeSentinel(card.trainerType),
        effect: rulesText(effect),
      };
    }
    case "Energy": {
      const effect = card.effect ?? text?.effect;
      return {
        ...base,
        energyType: energyTypeOf(card.energyType ?? text?.energyType, effect),
        effect: rulesText(effect),
      };
    }
  }
}

/** The rows the ingest refuses to call complete: a Standard-legal Pokémon with no
    Weakness that is not Dragon-type (Dragon is the one type printed without one).
    The ingest writes them anyway and exits non-zero naming them, so a new set
    whose tcgdex payload drops the field is seen the day it lands rather than in
    a match. */
export function weaklessLegalPokemon(rows: readonly CardRow[]): string[] {
  return rows
    .filter(
      (row) =>
        row.category === "Pokemon" &&
        row.legalStandard &&
        (row.weaknessesJson === null || row.weaknessesJson.length === 0) &&
        !(row.typesJson ?? []).includes("Dragon"),
    )
    .map((row) => row.id);
}

function listedUnplayable(row: CardRow): boolean {
  return Object.hasOwn(UNPLAYABLE_EVOLUTIONS, row.id);
}

/** The rows nothing can evolve into: a Pokémon of any stage but Basic with no `evolveFrom`, so the
    engine can neither bench it nor evolve into it. Written anyway, and the ingest exits non-zero
    naming them; so do evolvingBasics and unresolvedEvolutions. */
export function evolutionlessPokemon(rows: readonly CardRow[]): string[] {
  return rows
    .filter(
      (row) =>
        row.category === "Pokemon" &&
        row.stage !== "Basic" &&
        row.evolveFrom === null &&
        !listedUnplayable(row),
    )
    .map((row) => row.id);
}

/** A Basic Pokémon with an `evolveFrom`: the engine would let it be benched on the first turn and
    opened with as well as evolved into. */
export function evolvingBasics(rows: readonly CardRow[]): string[] {
  return rows
    .filter((row) => row.category === "Pokemon" && row.stage === "Basic" && row.evolveFrom !== null)
    .map((row) => row.id);
}

/** The Pokémon whose `evolveFrom` is not the name of any card in `names` (Pokémon or the Antique
    Fossil Trainers), so no card in play can evolve into them. */
export function unresolvedEvolutions(
  rows: readonly CardRow[],
  names: ReadonlySet<string>,
): string[] {
  return rows
    .filter(
      (row) =>
        row.category === "Pokemon" &&
        row.evolveFrom !== null &&
        !names.has(row.evolveFrom) &&
        !listedUnplayable(row),
    )
    .map((row) => row.id);
}

/** Energies tcgdex sends with no `energyType`, each a known simulation gap, with why. */
/** The Energies with no `energyType`: the engine plays them as plain {C}. Written anyway, and the
    ingest exits non-zero naming them. */
export function typelessEnergies(rows: readonly CardRow[]): string[] {
  return rows
    .filter((row) => row.category === "Energy" && row.energyType === null)
    .map((row) => row.id);
}

/** tcgdex spells some sets' Pokémon ex suffix "EX"; the name's own " ex" decides, so a
    Pokémon-EX keeps "EX". */
export function suffixOf(name: string, suffix: string | null): string | null {
  return suffix === "EX" && name.endsWith(" ex") ? "ex" : suffix;
}

/** tcgdex writes some promos' Weakness as "x2"; the catalog's multiplier sign is "×". */
function multipliers<T extends { value?: string }>(entries: T[] | undefined): T[] | undefined {
  return entries?.map((entry) =>
    entry.value === undefined ? entry : { ...entry, value: entry.value.replace(/^[xX]/, "×") },
  );
}

/** A tab run, with the spaces around it, is one space; before a comma, none. */
export function tidyWhitespace(text: string): string {
  return text.replace(/[ \t]*\t[ \t]*(,?)/g, (_run, comma: string) => comma || " ");
}

/** A Trainer's or Energy's rules text, normalised; null when not printed. */
function rulesText(effect: string | undefined): string | null {
  return effect === undefined ? null : normalizeCardText(tidyWhitespace(effect));
}

/** Printed attacks or Abilities with each `effect` normalised; null when not printed. */
function textBlocks<T extends { effect?: string }>(blocks: T[] | undefined): T[] | null {
  if (blocks === undefined) return null;
  return blocks.map((block) =>
    block.effect === undefined
      ? block
      : { ...block, effect: normalizeCardText(tidyWhitespace(block.effect)) },
  );
}

/**
 * tcgdex tags some Special Energies "Normal", so a "Normal" Energy the engine reads as Special is
 * stored as "Special".
 */
export function energyTypeOf(
  energyType: string | undefined,
  effect: string | undefined,
): string | null {
  const tag = normalizeSentinel(energyType);
  return tag === "Normal" && isSpecialEnergy({ category: "Energy", energyType: tag, effect })
    ? "Special"
    : tag;
}
