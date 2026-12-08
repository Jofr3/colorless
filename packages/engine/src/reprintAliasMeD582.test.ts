import type { Card } from "@colorless/schema";
import { describe, expect, it } from "vitest";
import { bannerOf } from "./banners";
import { isTeraPokemon } from "./cards";
import { CATALOG_MANIFEST as M } from "./catalogManifest";
import type { GameState } from "./index";
import { applyAction } from "./index";
import { programFor } from "./registry";
import {
  FIXTURE_POOL,
  battler,
  deckOf,
  trainerCard,
  must,
  driveSetup,
  programmedCardIds,
} from "./testFixtures";

/** [me id, twin id, tier, printed name] — the twin is the WARRANT. */
const ALIASES: readonly (readonly [string, string, "face" | "pokemon" | "text", string])[] = [
  ["me01-114", "sv02-172", "face", "Boss's Orders"],
  ["me01-115", "sv01-173", "face", "Energy Switch"],
  ["me01-125", "sv01-191", "face", "Rare Candy"],
  ["me01-130", "sv01-194", "face", "Switch"],
  ["me01-131", "sv01-196", "face", "Ultra Ball"],
  ["me01-166", "sv10.5b-079", "face", "Air Balloon"],
  ["me01-167", "sv05-144", "face", "Buddy-Buddy Poffin"],
  ["me01-173", "sv06.5-061", "face", "Night Stretcher"],
  ["me01-175", "sv01-191", "face", "Rare Candy"],
  ["mep-092", "svp-150", "face", "Paradise Resort"],
  ["me02-123", "sv01-194", "face", "Switch"],
  ["me02-124", "sv10.5w-086", "face", "Ignition Energy"],
  ["me02.5-019", "sv10-020", "pokemon", "Team Rocket's Spidops"],
  ["me02.5-024", "sv10-036", "pokemon", "Ethan's Magcargo"],
  ["me02.5-026", "sv10-039", "pokemon", "Ethan's Ho-Oh ex"],
  ["me02.5-057", "sv08-057", "pokemon", "Pikachu ex"],
  ["me02.5-060", "sv10.5b-031", "pokemon", "Eelektrik"],
  ["me02.5-070", "sv09-053", "pokemon", "Iono's Bellibolt ex"],
  ["me02.5-072", "svp-182", "pokemon", "Iono's Kilowattrel"],
  ["me02.5-076", "sv09-056", "pokemon", "Lillie's Clefairy ex"],
  ["me02.5-079", "svp-205", "pokemon", "Team Rocket's Mewtwo ex"],
  ["me02.5-082", "sv08-072", "pokemon", "Togekiss"],
  ["me02.5-099", "sv06-095", "pokemon", "Munkidori"],
  ["me02.5-110", "sv10-103", "pokemon", "Cynthia's Gabite"],
  ["me02.5-137", "sv09-098", "pokemon", "N's Zoroark ex"],
  ["me02.5-142", "sv06.5-038", "pokemon", "Fezandipiti ex"],
  ["me02.5-159", "sv06-129", "pokemon", "Drakloak"],
  ["me02.5-171", "sv07-118", "pokemon", "Fan Rotom"],
  ["me02.5-178", "sv08-161", "pokemon", "Terapagos"],
  ["me02.5-179", "sv07-128", "pokemon", "Terapagos ex"],
  ["me02.5-181", "sv10.5b-079", "face", "Air Balloon"],
  ["me02.5-183", "sv02-172", "face", "Boss's Orders"],
  ["me02.5-184", "sv05-144", "face", "Buddy-Buddy Poffin"],
  ["me02.5-186", "sv08-169", "face", "Counter Gain"],
  ["me02.5-189", "sv07-135", "face", "Glass Trumpet"],
  ["me02.5-190", "sv09-149", "face", "Iris's Fighting Spirit"],
  ["me02.5-195", "sv09-153", "face", "N's PP Up"],
  ["me02.5-196", "sv06.5-061", "face", "Night Stretcher"],
  ["me02.5-200", "sv08-187", "face", "Surfer"],
  ["me02.5-201", "sv10-170", "face", "Team Rocket's Archer"],
  ["me02.5-202", "sv10-171", "face", "Team Rocket's Ariana"],
  ["me02.5-203", "sv10-173", "face", "Team Rocket's Factory"],
  ["me02.5-204", "sv10-174", "face", "Team Rocket's Giovanni"],
  ["me02.5-205", "sv10-175", "face", "Team Rocket's Great Ball"],
  ["me02.5-207", "sv10-176", "face", "Team Rocket's Petrel"],
  ["me02.5-208", "sv10-177", "face", "Team Rocket's Proton"],
  ["me02.5-209", "sv10-178", "face", "Team Rocket's Transceiver"],
  ["me02.5-210", "sv10-180", "face", "Team Rocket's Watchtower"],
  ["me02.5-212", "sv10.5w-085", "face", "Tool Scrapper"],
  ["me02.5-214", "sv01-180", "face", "Urbain"],
  ["me02.5-216", "sv10.5b-086", "face", "Prism Energy"],
  ["me02.5-222", "sv10-036", "pokemon", "Ethan's Magcargo"],
  ["me02.5-235", "sv08-072", "pokemon", "Togekiss"],
  ["me02.5-248", "sv06-129", "pokemon", "Drakloak"],
  ["me02.5-250", "sv07-118", "pokemon", "Fan Rotom"],
  ["me02.5-255", "sv08.5-096", "face", "Black Belt's Training"],
  ["me02.5-256", "sv02-172", "face", "Boss's Orders"],
  ["me02.5-258", "sv01-180", "face", "Cheren"],
  ["me02.5-259", "sv08-169", "face", "Counter Gain"],
  ["me02.5-260", "sv07-135", "face", "Glass Trumpet"],
  ["me02.5-261", "sv06-153", "face", "Jamming Tower"],
  ["me02.5-262", "sv09-153", "face", "N's PP Up"],
  ["me02.5-263", "sv10-178", "face", "Team Rocket's Transceiver"],
  ["me02.5-277", "sv08-057", "pokemon", "Pikachu ex"],
  ["me02.5-279", "sv09-053", "pokemon", "Iono's Bellibolt ex"],
  ["me02.5-280", "sv09-056", "pokemon", "Lillie's Clefairy ex"],
  ["me02.5-281", "svp-205", "pokemon", "Team Rocket's Mewtwo ex"],
  ["me02.5-286", "sv09-098", "pokemon", "N's Zoroark ex"],
  ["me02.5-287", "sv10-136", "pokemon", "Marnie's Grimmsnarl ex"],
  ["me02.5-288", "sv06.5-038", "pokemon", "Fezandipiti ex"],
  ["me02.5-289", "sv10-145", "pokemon", "Steven's Metagross ex"],
  ["me02.5-292", "sv09-149", "face", "Iris's Fighting Spirit"],
  ["me02.5-293", "sv08-187", "face", "Surfer"],
  ["me03-071", "sv01-168", "face", "Crushing Hammer"],
  ["me03-072", "sv01-172", "face", "Energy Search"],
  ["me03-076", "sv01-176", "face", "Judge"],
  ["me03-080", "sv01-185", "face", "Poké Ball"],
  ["me03-082", "sv01-187", "face", "Pokémon Catcher"],
  ["me03-083", "sv01-188", "face", "Potion"],
  ["me03-108", "sv10-164", "face", "Energy Recycler"],
  ["me03-115", "sv10-168", "face", "Sacred Ash"],
  ["me04-002", "sv01-121", "pokemon", "Kakuna"],
  ["me04-052", "sv05-008", "pokemon", "Qwilfish"],
  ["me04-108", "sv01-171", "face", "Energy Retrieval"],
  ["me04-115", "sv10.5w-085", "face", "Tool Scrapper"],
  ["me05-104", "sv10.5w-080", "face", "Brave Bangle"],
  ["me05-105", "sv01-168", "face", "Crushing Hammer"],
  ["me05-107", "sv01-173", "face", "Energy Switch"],
  ["me02-011", "sv10-036", "text", "Charmander"],
  ["me02-041", "sv02-150", "text", "Mega Diancie ex"],
  ["me02-070", "sv08-031", "text", "Empoleon ex"],
  ["me02-114", "sv08-031", "text", "Empoleon ex"],
  ["me02.5-267", "sv02-150", "text", "Mega Diancie ex"],
  ["me02.5-282", "sv02-150", "text", "Mega Diancie ex"],
  ["me05-038", "sv01-019", "text", "Mega Chandelure ex"],
  ["me05-099", "sv01-019", "text", "Mega Chandelure ex"],
  ["me05-115", "sv01-019", "text", "Mega Chandelure ex"],
  ["30th-028", "sv03-030", "text", "Pikachu"],
  ["30th-033", "sv06-020", "text", "Pikachu"],
];

const NOT_ALIASED: readonly (readonly [string, string])[] = [];

const KEYED_AT_D584 = [
  "me02.5-213",
  "me02.5-264",
  "30th-096",
  "me02.5-068",
  "me04-073",
  "me04-105",
  "me04-119",
  "me03-017",
  "me02.5-027",
  "me02.5-223",
  "me05-068",
  "me05-094",
  "mep-101",
  "30th-088",
  "me01-024",
  "mep-086",
  "30th-073",
  "30th-136",
];

const KEYED_AT_D585 = [
  "me03-024",
  "me03-092",
  "me03-019",
  "me01-084",
  "me01-147",
  "me02.5-135",
  "me02.5-270",
  "me02.5-285",
  "mep-065",
  "me03-043",
  "me03-036",
  "me02.5-152",
  "me02.5-271",
  "me02.5-290",
  "me02.5-295",
  "mep-091",
  "me04-029",
  "me04-090",
  "mep-075",
];

const KEYED_AT_D586 = ["me02.5-117", "me02.5-242"];

const KEYED_AT_D587 = [
  "me02-094",
  "me03-117",
  "me04-079",
  "me04-110",
  "me03-075",
  "me03-110",
  "me03-122",
  "me02-089",
  "me02-119",
  "me01-116",
  "me01-168",
  "me02.5-187",
  "me03-085",
  "me03-116",
  "me02.5-198",
  "me03-081",
  "me03-113",
  "me03-073",
  "me01-126",
];

const KEYED_AT_D588 = [
  "me02.5-185",
  "me02.5-257",
  "me02.5-291",
  "me01-119",
  "me01-169",
  "me01-184",
  "me02.5-192",
  "me05-080",
  "me05-111",
  "me03-084",
  "me03-114",
  "me03-123",
  "me05-081",
  "me05-112",
  "me02.5-215",
  "me03-074",
  "me03-078",
];

const KEYED_AT_D589 = ["mep-081", "me04-022", "me04-100", "me04-116", "me04-122"];

const KEYED_AT_D590 = [
  "me01-056",
  "mep-003",
  "mep-009",
  "me01-055",
  "me02-047",
  "me01-063",
  "me01-073",
  "me01-017",
  "me01-137",
  "me05-020",
  "me05-088",
  "me02.5-012",
  "me01-097",
];

const KEYED_AT_D591 = [
  "me01-104",
  "me01-164",
  "me01-182",
  "mep-025",
  "me02.5-053",
  "mep-096",
  "30th-011",
  "30th-130",
  "mep-098",
  "30th-055",
  "30th-133",
  "mep-097",
  "30th-018",
  "30th-132",
  "me01-074",
  "mep-004",
  "me02.5-105",
  "me04-013",
  "mep-074",
];

const KEYED_AT_D593 = ["mep-006", "me03-062", "me03-107", "me03-121", "me04-030"];

const KEYED_AT_D594 = ["me03-027", "me04-007"];

const KEYED_AT_D597 = ["mep-023", "mep-029"];

const KEYED_AT_D598 = [
  ...["me02-056", "me02.5-125", "me02.5-269", "me02.5-284", "mep-073"],
  ...["me02.5-116", "me02.5-268", "me02.5-283", "me05-041"],
  ...["me01-061", "me01-144", "me03-050", "me02.5-143"],
];

const KEYED_AT_D599 = ["me02.5-182", "me02.5-254", "me04-077", "me04-107"];

const KEYED_AT_D602 = [
  "me05-070",
  "me05-095",
  "me02.5-007",
  "me02.5-218",
  "30th-008",
  "me01-011",
  "me01-136",
  "me02.5-003",
  "30th-105",
];

const KEYED_AT_D603 = [
  "mep-024",
  "me02-018",
  "me02-110",
  "me02-007",
  "me02-095",
  "me02-082",
  "me02-062",
  "me01-121",
  "me01-171",
  "me02.5-193",
  "me05-079",
];

const KEYED_AT_D604 = [
  "me03-086",
  "me03-087",
  "me03-088",
  "me04-084",
  "me04-085",
  "me04-086",
  "me05-083",
  "me05-084",
];

const KEYED_AT_D606 = [
  "me04-080",
  "me04-111",
  "me01-129",
  "me04-114",
  "me02.5-197",
  "me03-077",
  "me03-111",
  "mep-028",
  "mep-120",
];

const KEYED_AT_D608 = ["30th-064", "30th-151", "30th-157", "30th-021", "30th-148"];

const RETIRED_AT_D612 = ["mep-023", "mep-029", "30th-021", "30th-148"];

const KEYED_AT_D625 = [
  ...["me04-082", "me04-113", "me02-091", "me04-109", "me05-075", "me05-106"],
  ...["me01-132", "me01-176", "me01-186", "me02-086", "me02-117", "me04-078", "me01-128"],
];

const KEYED_AT_D626 = [
  ...["mep-016", "me02-053", "me02-101", "mep-082", "me05-028", "30th-090", "30th-154", "me04-074"],
];

const KEYED_AT_D627 = ["me05-005", "me05-006", "me05-033", "me05-034"];

const KEYED_AT_D628 = ["me01-101", "me02.5-175"];

const KEYED_AT_D630 = ["me01-118", "me05-110"];

const KEYED_AT_D631 = [
  "mep-085",
  "me05-062",
  "me05-093",
  "me03-012",
  "me03-100",
  "me02.5-148",
  "me04-057",
  "30th-100",
  "30th-119",
];

const KEYED_AT_D632 = ["me02.5-039", "me02.5-040", "me02.5-226", "mep-007", "mep-008"];

const KEYED_AT_D635 = ["me05-076"];

const KEYED_AT_D636 = ["me01-038", "me01-141"];

const KEYED_AT_D637 = ["me03-068", "me03-069", "me05-072", "me05-073"];

const KEYED_AT_D638 = ["30th-066", "30th-152", "30th-158"];
const KEYED_AT_D641 = ["me01-120", "me01-170", "me01-185"];
const KEYED_AT_D642 = ["me01-087", "me01-148", "30th-022", "me01-127", "me02-088", "me04-075"];
const KEYED_AT_D643 = ["me02-029", "me02-111", "me02-126"];
const KEYED_AT_D644 = ["me01-028", "me04-070", "30th-004", "me04-063", "me04-083"];
const KEYED_AT_D645 = ["me01-010", "mep-001", "me04-068", "mep-077"];
const KEYED_AT_D646 = ["me05-074"];
const KEYED_AT_B04 = ["30th-126", "30th-127", "30th-128"];
const KEYED_AT_ME06_B2 = ["me06-006"];
const KEYED_AT_ME06_B3 = [
  ...["me06-010", "me06-082", "me06-116", "me06-035", "me06-048", "me06-110", "me06-054"],
  ...["me06-085", "me06-047", "me06-122", "me06-137", "me06-050", "me06-052"],
];

const KEYED_AT_ME06_B4 = [
  ...["me06-017", "me06-021", "me06-107", "me06-028", "me06-029", "me06-120", "me06-039"],
  ...["me06-057", "me06-075", "me06-079"],
];

const KEYED_AT_ME06_B5 = ["me06-084", "me06-138", "me06-141", "me06-088", "me06-124"];

const KEYED_AT_ME06_B6 = [
  ...["me06-089", "me06-125", "me06-139", "me06-090", "me06-126", "me06-091", "me06-127"],
  ...["me06-093", "me06-094", "me06-095", "me06-096", "me06-097", "me06-098", "me06-099"],
  ...["me06-100", "me06-101", "me06-102", "me06-130", "me06-103", "me06-131", "me06-140"],
];
const KEYED_AT_REINGEST = [
  ...["me06-092", "me06-128", "me06-129", "me06-132", "me06-133", "me06-134"],
  ...["mep-112", "mep-113", "mep-114"],
];

const KEYED_AT_D621 = [
  ...["me05-077", "me05-108", "me05-118", "me01-124", "me01-174", "me02.5-199"],
  ...["me01-113", "me01-165", "me01-183", "me02.5-180", "me04-081", "me04-112", "me04-121"],
  ...["me02-087", "me02-118", "me02-129"],
];

const KEYED_AT_D620 = [
  ...["me02.5-191", "me02-092", "me02-121", "me02.5-206"],
  ...["me03-070", "me05-082", "me05-113"],
];

const KEYED_AT_D619 = [
  ...["me02-093", "me02-122", "me02.5-211"],
  ...["me02-022", "me02-097"],
  ...["me02.5-064", "me02.5-229"],
];

const KEYED_AT_D618 = [
  ...["me02-085", "me02-116"],
  ...["me01-122", "me01-172", "me02.5-194"],
  ...["me01-117", "me02.5-188", "me03-109"],
];

const KEYED_AT_D617 = [
  "me01-123",
  "me04-076",
  "me04-106",
  "me04-120",
  "me02-090",
  "me02-120",
  "me05-078",
  "me05-109",
  "me05-119",
  "me03-079",
  "me03-112",
];

const KEYED_AT_D614 = ["mep-072", "me03-031", "me03-103", "me03-119"];

const KEYED_AT_D611 = [
  ...[
    "me04-051",
    "me04-093",
    "mep-076",
    "me02-068",
    "me02-103",
    "mep-017",
    "me02.5-015",
    "me02.5-220",
    "me05-045",
  ],
  ...[
    "me05-100",
    "me01-110",
    "me01-153",
    "me03-014",
    "me03-091",
    "me03-009",
    "me04-038",
    "me02.5-151",
  ],
];

const KEYED_AT_D610 = [
  ...[
    "me01-003",
    "me01-155",
    "me01-177",
    "mep-013",
    "me02.5-084",
    "me04-064",
    "me04-103",
    "me02-036",
  ],
  ...[
    "me02-112",
    "me02.5-101",
    "me02.5-239",
    "mep-094",
    "30th-002",
    "30th-129",
    "mep-066",
    "me03-045",
  ],
];

/** The five `me` Tera reprints banners.ts carries (each printed face checked on tcgdex's image). */
const ME_TERA = ["me02.5-038", "me02.5-057", "me02.5-160", "me02.5-179", "me02.5-277"] as const;

/** The Ability NAMES each aliased `me` Pokémon prints (LOCAL D1 `abilities_json`).
    Terapagos `me02.5-178` / Terapagos ex `me02.5-179` print none. */
const PRINTED_ABILITY: Readonly<Record<string, readonly string[]>> = {
  "me02.5-019": ["Charging Up"],
  "me02.5-024": ["Melt Away"],
  "me02.5-026": ["Golden Flame"],
  "me02.5-057": ["Resolute Heart"],
  "me02.5-060": ["Dynamotor"],
  "me02.5-070": ["Electric Streamer"],
  "me02.5-072": ["Flashing Draw"],
  "me02.5-076": ["Fairy Zone"],
  "me02.5-079": ["Power Saver"],
  "me02.5-082": ["Wonder Kiss"],
  "me02.5-099": ["Adrena-Brain"],
  "me02.5-110": ["Champion's Call"],
  "me02.5-137": ["Trade"],
  "me02.5-142": ["Flip the Script"],
  "me02.5-159": ["Recon Directive"],
  "me02.5-171": ["Fan Call"],
  "me02.5-178": [],
  "me02.5-179": [],
  "me02.5-222": ["Melt Away"],
  "me02.5-235": ["Wonder Kiss"],
  "me02.5-248": ["Recon Directive"],
  "me02.5-250": ["Fan Call"],
  "me02.5-277": ["Resolute Heart"],
  "me02.5-279": ["Electric Streamer"],
  "me02.5-280": ["Fairy Zone"],
  "me02.5-281": ["Power Saver"],
  "me02.5-286": ["Trade"],
  "me02.5-287": ["Punk Up"],
  "me02.5-288": ["Flip the Script"],
  "me02.5-289": ["X-Boot"],
  "me04-002": ["Exoskeleton"],
  "me04-052": ["Poison Point"],
  "me02-011": ["Agile"],
  "me02-041": ["Diamond Coat"],
  "me02-070": ["Emperor's Stance"],
  "me02-114": ["Emperor's Stance"],
  "me02.5-267": ["Diamond Coat"],
  "me02.5-282": ["Diamond Coat"],
  "me05-038": ["Binding Flame"],
  "me05-099": ["Binding Flame"],
  "me05-115": ["Binding Flame"],
  "30th-028": ["Lonely Gaze"],
  "30th-033": ["Keep Hidden"],
};

/** Every Ability name a program carries — `abilities[].name`, `triggered[].name`, and any
    `ability` string nested in a passive (e.g. `koPrizeBonus.ability`) — i.e. what the log shows. */
function programAbilityNames(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) for (const x of v) programAbilityNames(x, out);
  else if (v !== null && typeof v === "object")
    for (const [k, x] of Object.entries(v)) {
      if ((k === "name" || k === "ability") && typeof x === "string") out.push(x);
      programAbilityNames(x, out);
    }
  return out;
}

describe("D582 — the `me` reprint-alias tier: 99 printings on 66 existing programs", () => {
  it("resolves every `me` id to the SAME PROGRAM OBJECT as its twin", () => {
    for (const [id, twin, , name] of ALIASES) {
      expect(programFor(twin), `${twin} (twin of ${id}) has no program`).toBeDefined();
      expect(programFor(id), `${id} (${name}) does not SHARE ${twin}'s program`).toBe(
        programFor(twin),
      );
    }
  });

  it("99 rows: 56 faces, 32 same-Ability Pokémon, 11 same-text passives; 66 twins, 66 objects", () => {
    expect(ALIASES).toHaveLength(99);
    const tier = (t: string) => ALIASES.filter(([, , k]) => k === t).length;
    expect([tier("face"), tier("pokemon"), tier("text")]).toEqual([56, 32, 11]);
    expect(new Set(ALIASES.map(([id]) => id)).size).toBe(99);
    expect(new Set(ALIASES.map(([, twin]) => twin)).size).toBe(66);
    expect(new Set(ALIASES.map(([, twin]) => programFor(twin))).size).toBe(66);
  });

  it("the registry's `me` keys are EXACTLY this table — nothing keyed outside it ( D583: plus Team Rocket's Energy `me02.5-217`; D584: plus the 18 tier-2 keys; D585: plus the 19 WP19 keys; D586: plus Carbink ×2; D587: plus the 19 WP04 Trainer keys; D588: plus the 17 WP22 Trainer keys; D589: plus Mega Greninja ex ×5; D590: plus the 13 WP05 on-evolve keys; D591: plus the 19 WP20a activated Ability keys; D593: plus the 5 WP07 Fade Out keys; D594: plus the 2 WP33a Ability keys; D597: plus the 2 WP29 Inferno X keys; D598: plus the 13 WP32 Ability keys; D599: plus the 4 WP24a Supporter keys; D602: plus the 9 WP20b activated Ability keys; D603: plus the 11 WP11 Mega-gated keys; D604: plus the 8 WP18 typed Special Energy keys; D606: plus the 9 WP25a Stadium keys; D608: plus the 5 WP30 `30th` attack keys; D610: plus the 16 WP37a keys; D611: plus the 17 WP21 keys; D612: minus the 4 retired attack keys; D614: plus the 4 WP37b keys; D617: plus the 11 WP24b Supporter keys; D618: plus the 8 WP25b Stadium keys; D619: plus the 7 WP12 / WP15 keys; D620: plus the 7 WP26 Tool keys; D621: plus the 16 WP24c + WP23 Trainer keys; D625: plus the 13 T1 Trainer keys; D626: plus the 8 K1 keys; D627: plus the 4 H1 keys; D628: plus the 2 new A1 keys; D630: plus the 2 M1 Trainer keys; D631: plus the 9 P1 keys; D632: plus the 5 D1 Damp keys; D635: plus the F1 Fossil Quarry key; D636: plus the 2 Clawitzer keys; D637: plus the 4 `me` Antique Fossil keys; D638: plus the 3 X1 Memory Helix keys; D641: plus the 3 Y1b Lt. Surge's Bargain keys; D642: plus the 6 Z1 + K2 keys; D643: plus the 3 Y1a Rotom ex keys; D644: plus the 5 Y1e keys; Catalog re-ingest 2026-12-08: plus the 9 reprints it made; ME06-B6: plus the 21 Delta Reign keys)", () => {
    const me = programmedCardIds().filter((id) => /^(me|30th)/.test(id));
    expect(KEYED_AT_D584).toHaveLength(18);
    expect(KEYED_AT_D585).toHaveLength(19);
    expect(KEYED_AT_D586).toHaveLength(2);
    expect(KEYED_AT_D587).toHaveLength(19);
    expect(KEYED_AT_D588).toHaveLength(17);
    expect(KEYED_AT_D589).toHaveLength(5);
    expect(KEYED_AT_D590).toHaveLength(13);
    expect(KEYED_AT_D591).toHaveLength(19);
    expect(KEYED_AT_D593).toHaveLength(5);
    expect(KEYED_AT_D594).toHaveLength(2);
    expect(KEYED_AT_D597).toHaveLength(2);
    expect(KEYED_AT_D598).toHaveLength(13);
    expect(KEYED_AT_D599).toHaveLength(4);
    expect(KEYED_AT_D602).toHaveLength(9);
    expect(KEYED_AT_D603).toHaveLength(11);
    expect(KEYED_AT_D604).toHaveLength(8);
    expect(KEYED_AT_D606).toHaveLength(9);
    expect(KEYED_AT_D608).toHaveLength(5);
    expect(KEYED_AT_D610).toHaveLength(16);
    expect(KEYED_AT_D611).toHaveLength(17);
    expect(RETIRED_AT_D612).toHaveLength(4);
    expect(KEYED_AT_D614).toHaveLength(4);
    expect(KEYED_AT_D617).toHaveLength(11);
    expect(KEYED_AT_D618).toHaveLength(8);
    expect(KEYED_AT_D619).toHaveLength(7);
    expect(KEYED_AT_D620).toHaveLength(7);
    expect(KEYED_AT_D621).toHaveLength(16);
    expect(KEYED_AT_D625).toHaveLength(13);
    expect(KEYED_AT_D626).toHaveLength(8);
    expect(KEYED_AT_D627).toHaveLength(4);
    expect(KEYED_AT_D628).toHaveLength(2);
    expect(KEYED_AT_D630).toHaveLength(2);
    expect(KEYED_AT_D631).toHaveLength(9);
    expect(KEYED_AT_D632).toHaveLength(5);
    expect(KEYED_AT_D635).toHaveLength(1);
    expect(KEYED_AT_D636).toHaveLength(2);
    expect(KEYED_AT_D637).toHaveLength(4);
    expect(KEYED_AT_D638).toHaveLength(3);
    expect(KEYED_AT_D641).toHaveLength(3);
    expect(KEYED_AT_D642).toHaveLength(6);
    expect(KEYED_AT_D643).toHaveLength(3);
    expect(KEYED_AT_D644).toHaveLength(5);
    expect(KEYED_AT_D645).toHaveLength(4);
    expect(KEYED_AT_D646).toHaveLength(1);
    expect(KEYED_AT_B04).toHaveLength(3);
    expect(KEYED_AT_ME06_B2).toHaveLength(1);
    expect(KEYED_AT_ME06_B3).toHaveLength(13);
    expect(KEYED_AT_ME06_B4).toHaveLength(10);
    expect(KEYED_AT_ME06_B5).toHaveLength(5);
    expect(KEYED_AT_ME06_B6).toHaveLength(21);
    expect(KEYED_AT_REINGEST).toHaveLength(9);
    expect(me.sort()).toEqual(
      [
        ...ALIASES.map(([id]) => id),
        "me02.5-217",
        ...KEYED_AT_D584,
        ...KEYED_AT_D585,
        ...KEYED_AT_D586,
        ...KEYED_AT_D587,
        ...KEYED_AT_D588,
        ...KEYED_AT_D589,
        ...KEYED_AT_D590,
        ...KEYED_AT_D591,
        ...KEYED_AT_D593,
        ...KEYED_AT_D594,
        ...KEYED_AT_D597,
        ...KEYED_AT_D598,
        ...KEYED_AT_D599,
        ...KEYED_AT_D602,
        ...KEYED_AT_D603,
        ...KEYED_AT_D604,
        ...KEYED_AT_D606,
        ...KEYED_AT_D608,
        ...KEYED_AT_D610,
        ...KEYED_AT_D611,
        ...KEYED_AT_D614,
        ...KEYED_AT_D617,
        ...KEYED_AT_D618,
        ...KEYED_AT_D619,
        ...KEYED_AT_D620,
        ...KEYED_AT_D621,
        ...KEYED_AT_D625,
        ...KEYED_AT_D626,
        ...KEYED_AT_D627,
        ...KEYED_AT_D628,
        ...KEYED_AT_D630,
        ...KEYED_AT_D631,
        ...KEYED_AT_D632,
        ...KEYED_AT_D635,
        ...KEYED_AT_D636,
        ...KEYED_AT_D637,
        ...KEYED_AT_D638,
        ...KEYED_AT_D641,
        ...KEYED_AT_D642,
        ...KEYED_AT_D643,
        ...KEYED_AT_D644,
        ...KEYED_AT_D645,
        ...KEYED_AT_D646,
        ...KEYED_AT_B04,
        ...KEYED_AT_ME06_B2,
        ...KEYED_AT_ME06_B3,
        ...KEYED_AT_ME06_B4,
        ...KEYED_AT_ME06_B5,
        ...KEYED_AT_ME06_B6,
        ...KEYED_AT_REINGEST,
      ]
        .filter((id) => !RETIRED_AT_D612.includes(id))
        .sort(),
    );
    // …and no twin is a `me` id: every program the tier reaches was built for the `sv` serie.
    for (const [, twin] of ALIASES) expect(/^(me|30th)/.test(twin), twin).toBe(false);
  });

  it("a `text` alias's program names no Ability — the condition that makes the rename harmless", () => {
    for (const [id, twin, tier] of ALIASES) {
      if (tier !== "text") continue;
      expect(Object.keys(programFor(id) ?? {}), id).toEqual(["passive"]);
      expect(JSON.stringify(programFor(twin)), twin).not.toContain('"ability"');
    }
  });

  it("every Pokémon alias's program names only Abilities its `me` printing prints (no wrong-name log)", () => {
    const pokemon = ALIASES.filter(([, , t]) => t !== "face");
    expect(pokemon).toHaveLength(43);
    expect(Object.keys(PRINTED_ABILITY).sort()).toEqual(pokemon.map(([id]) => id).sort());
    for (const [id, , , name] of pokemon) {
      const printed = PRINTED_ABILITY[id] ?? [];
      for (const named of programAbilityNames(programFor(id)))
        expect(printed, `${id} (${name}) logs "${named}"`).toContain(named);
    }
    expect(programAbilityNames(programFor("sv06-123"))).toEqual(["Incandescent Body"]);
  });

  it("the deliberately NOT-aliased printings stay unregistered", () => {
    for (const [id, why] of NOT_ALIASED) expect(programFor(id), `${id}: ${why}`).toBeUndefined();
  });

  it("no `me` id is a fixture or a manifest printing — the reason this file pins no TEXT", () => {
    for (const [id] of ALIASES) {
      expect(FIXTURE_POOL[id], id).toBeUndefined();
      expect(M.printed[id], id).toBeUndefined();
    }
  });
});

describe("D582 — the five `me` Tera reprints carry the banner", () => {
  it("banners.ts marks them Tera, by id — and the three that are registry aliases share their twin's program", () => {
    for (const id of ME_TERA) expect(bannerOf(battler(id, { name: "x ex" })), id).toBe("Tera");
    expect(isTeraPokemon(battler("me02.5-057", { name: "Pikachu ex" }))).toBe(true);
    expect(isTeraPokemon(battler("me02.5-276", { name: "Pikachu ex" }))).toBe(false);
    for (const [id, twin] of [
      ["me02.5-057", "sv08-057"],
      ["me02.5-277", "sv08-057"],
      ["me02.5-179", "sv07-128"],
    ] as const) {
      expect(programFor(id), id).toBe(programFor(twin));
      expect(bannerOf(battler(twin, { name: "x ex" })), twin).toBe("Tera");
    }
  });
});

// ── ON A BOARD: an aliased `me` Trainer plays through its twin's program ──

const URBAIN = "me02.5-214"; // Urbain prints Nemona's "Draw 3 cards." (twin `sv01-180`)
const FILLER = "d582a-filler";
const POOL: Record<string, Card> = {
  ...FIXTURE_POOL,
  [URBAIN]: { ...trainerCard(URBAIN, "Supporter", "Draw 3 cards."), name: "Urbain" },
  [FILLER]: battler(FILLER, { hp: 900 }),
};
const DECK = deckOf({ [URBAIN]: 4, [FILLER]: 36, "fix-energy": 20 });

function p1Turn(seed: number): GameState {
  const state = driveSetup(seed, { p1: DECK, p2: DECK }, { pool: POOL, first: "p2" });
  return must(applyAction(state, { type: "endTurn", seat: "p2" }));
}

describe("D582 — an aliased `me` Supporter on a board", () => {
  it("Urbain `me02.5-214` plays as Nemona: the card leaves the hand and 3 are drawn", () => {
    let state = p1Turn(5822);
    const side = state.players.p1;
    let uid = side.hand.find((u) => state.cardIdByUid[u] === URBAIN);
    if (uid === undefined) {
      uid = side.deck.find((u) => state.cardIdByUid[u] === URBAIN) as string;
      state = {
        ...state,
        players: {
          ...state.players,
          p1: { ...side, hand: [...side.hand, uid], deck: side.deck.filter((u) => u !== uid) },
        },
      };
    }
    const before = state.players.p1.hand.length;
    const deck = state.players.p1.deck.length;
    const after = must(applyAction(state, { type: "playTrainer", seat: "p1", uid }));
    expect(after.players.p1.hand.length).toBe(before - 1 + 3);
    expect(after.players.p1.deck.length).toBe(deck - 3);
    expect(after.players.p1.discard).toContain(uid);
  });
});
