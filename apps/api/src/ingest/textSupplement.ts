// Printed text for cards whose tcgdex payload has none, or sends an attack as an Ability. Each row
// names its source: L the Limitless TCG card page (limitlesstcg.com/cards/<set>/<number>), M the
// same card's reprint in the catalog, whose text it copies so the two share a print_key. A field
// tcgdex sends wins over the row's, so upstream text replaces it the day it arrives.

export interface TextSupplement {
  /** A Trainer's or Energy's rules text. */
  effect?: string;
  /** An Energy's subtype, for a Special Energy tcgdex sends with none. */
  energyType?: "Special";
  /** A Pokémon's attacks, for one whose attack tcgdex sends as an Ability. */
  attacks?: { cost?: string[]; name: string; effect?: string; damage?: number | string }[];
  /** With `attacks`: tcgdex's Ability block was that attack, so the card prints no Ability. */
  noAbilities?: true;
  /** Source, see the header. */
  from: string;
}

const AARUNE =
  "Search your deck for up to 3 in any combination of Supporter and Stadium cards, reveal them, and put them into your hand. Then, shuffle your deck.";
const ADVENTURE_LANTERN =
  "Search your deck for a Basic {R} Energy card and a Basic {L} Energy card, reveal them, and put them into your hand. Then, shuffle your deck.";
const CUSTOM_VEST =
  "If the Pokémon this card is attached to isn't a Mega Evolution Pokémon ex, it takes 60 less damage from attacks from your opponent's Mega Evolution Pokémon ex (after applying Weakness and Resistance).";
const EMCEES_HYPE =
  "Draw 2 cards. If your opponent has 3 or fewer Prize cards remaining, draw 2 more cards.";
const LEGENDARY_PYRODUCT =
  "Evolution Pokémon in play (both yours and your opponent's) have no Abilities.";
const LEGENDARY_SUMMIT =
  "Whenever a {C} Pokémon (yours or your opponent's) is Knocked Out by damage from an attack from the opponent's Pokémon, that player takes 1 fewer Prize card.";
const LEGENDARY_TRENCH =
  "Whenever a Pokémon (yours or your opponent's) is healed, double the amount of damage healed.";
const TATE_AND_LIZA =
  'Draw 2 cards. If you drew any cards in this way, and if a Stadium that has "Legendary" in its name is in play, put this Tate & Liza\'s Training into your hand instead of the discard pile.';
const ZINNIAS_TRUST =
  "Switch your Active Pokémon with 1 of your Benched Pokémon. If you do, move an Energy from the Pokémon you moved to your Bench to the new Active Pokémon.";
const AZURILL_ATTACK = [
  {
    name: "Bouncy-Bounce Charge",
    effect:
      "Search your deck for an Energy card and attach it to 1 of your Benched Pokémon. Then, shuffle your deck.",
  },
];

export const TEXT_SUPPLEMENT: Readonly<Record<string, TextSupplement>> = {
  "me06-080": { attacks: AZURILL_ATTACK, noAbilities: true, from: "L DLR/80" },
  "me06-089": { effect: AARUNE, from: "L DLR/89" },
  "me06-090": { effect: ADVENTURE_LANTERN, from: "L DLR/90" },
  "me06-091": { effect: CUSTOM_VEST, from: "L DLR/91" },
  "me06-092": { effect: EMCEES_HYPE, from: "M sv10-163; L DLR/92" },
  "me06-093": {
    effect: "Heal 50 damage from each Pokémon (both yours and your opponent's).",
    from: "L DLR/93",
  },
  "me06-094": { effect: LEGENDARY_PYRODUCT, from: "L DLR/94" },
  "me06-095": { effect: LEGENDARY_PYRODUCT, from: "L DLR/95" },
  "me06-096": { effect: LEGENDARY_SUMMIT, from: "L DLR/96" },
  "me06-097": { effect: LEGENDARY_SUMMIT, from: "L DLR/97" },
  "me06-098": { effect: LEGENDARY_TRENCH, from: "L DLR/98" },
  "me06-099": { effect: LEGENDARY_TRENCH, from: "L DLR/99" },
  "me06-100": {
    effect:
      "The Pokémon this card is attached to can use the attack on this card. (You still need the necessary Energy to use this attack.)",
    from: "L DLR/100",
  },
  "me06-101": {
    effect:
      "Heal 30 damage from your Active Pokémon. For each Tasty Rice Ball card (not including this card) in your discard pile, heal 30 more damage.",
    from: "L DLR/101",
  },
  "me06-102": { effect: TATE_AND_LIZA, from: "L DLR/102" },
  "me06-103": { effect: ZINNIAS_TRUST, from: "L DLR/103" },
  "me06-115": { attacks: AZURILL_ATTACK, noAbilities: true, from: "L DLR/115" },
  "me06-125": { effect: AARUNE, from: "L DLR/125" },
  "me06-126": { effect: ADVENTURE_LANTERN, from: "L DLR/126" },
  "me06-127": { effect: CUSTOM_VEST, from: "L DLR/127" },
  "me06-128": { effect: EMCEES_HYPE, from: "M sv10-163; L DLR/128" },
  "me06-129": {
    effect:
      "Flip a coin. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot.",
    from: "M sv01-187; L DLR/129",
  },
  "me06-130": { effect: TATE_AND_LIZA, from: "L DLR/130" },
  "me06-131": { effect: ZINNIAS_TRUST, from: "L DLR/131" },
  "me06-132": {
    energyType: "Special",
    effect:
      "As long as this card is attached to a Pokémon, it provides {W} Energy.\n\nThe {W} Pokémon this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions.",
    from: "M me04-084; L DLR/132",
  },
  "me06-133": {
    energyType: "Special",
    effect:
      "As long as this card is attached to a Pokémon, it provides {G} Energy.\nThe {G} Pokémon this card is attached to gets +20 HP.",
    from: "M me03-086; L DLR/133",
  },
  "me06-134": {
    energyType: "Special",
    effect:
      "As long as this card is attached to a Pokémon, it provides {R} Energy.\n\nIf this card is discarded by an effect of an attack used by the {R} Pokémon this card is attached to, put this card into your hand after attack damage and effects.",
    from: "M me04-086; L DLR/134",
  },
  "me06-139": { effect: AARUNE, from: "L DLR/139" },
  "me06-140": { effect: ZINNIAS_TRUST, from: "L DLR/140" },
};
