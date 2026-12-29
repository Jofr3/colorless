// The Mega Evolution (`me`) serie's legal attack column, kept separate from `censusAttackCorpus.ts`
// (the `sv` column); the Standard pool is the sum of both. Same format, and the same generator:
// `bun scripts/census-corpus.ts` writes CORPUS_ME. Never hand-edit it.

import { parseAttackCorpus } from "./censusAttackCorpus";

/** The `me` serie's `legal_standard = 1` Pokémon attack column, grouped by sentence. */
const CORPUS_ME = `
1 At the end of your opponent's next turn, discard the Defending Pokémon and all attached cards.
2 Attach up to 2 Basic Energy cards from your discard pile to 1 of your Pokémon.
1 Attach up to 2 Basic {F} Energy cards from your discard pile to this Pokémon.
1 Attach up to 2 Basic {M} Energy cards from your discard pile to this Pokémon.
1 Attach up to 2 Basic {W} Energy cards from your discard pile to this Pokémon.
7 Attach up to 3 Basic {F} Energy cards from your discard pile to your Benched Pokémon in any way you like.
5 Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon.
2 Choose 1 of your Benched N's Pokémon's attacks and use it as this attack.
1 Choose 1 of your opponent's Active Mega Evolution Pokémon ex's attacks and use it as this attack.
1 Choose 1 of your opponent's Active Pokémon's attacks and use it as this attack.
2 Choose 1 of your opponent's Active Pokémon's attacks. During your opponent's next turn, that Pokémon can't use that attack.
2 Choose 1 of your opponent's Active Tera Pokémon's attacks and use it as this attack.
2 Choose 1 of your opponent's Pokémon and flip a coin for each of your Pokémon in play that has "Tauros" in its name. This attack does 50 damage to the chosen Pokémon for each heads. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 Choose 2 of your opponent's Pokémon. Put damage counters on each of them until its remaining HP is 60.
2 Choose Basic {L} Energy cards from your discard pile up to the amount of Energy attached to all of your opponent's Pokémon and attach them to your {L} Pokémon in any way you like.
3 Choose a Pokémon in play (yours or your opponent's) that has the least HP remaining, except for this Pokémon, and it is Knocked Out.
1 Choose a random card from your opponent's hand, and your opponent reveals that card and shuffles it into their deck.
1 Choose a random card from your opponent's hand. Your opponent reveals that card and shuffles it into their deck.
1 Devolve each of your opponent's evolved Pokémon by putting the highest Stage Evolution card on it into your opponent's hand.
2 Discard 2 Energy from this Pokémon, and this attack also does 50 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 Discard 2 Energy from this Pokémon, and this attack does 120 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 Discard 2 Energy from this Pokémon, and this attack does 60 damage to each of 2 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 Discard 2 Energy from this Pokémon, and your opponent's Active Pokémon is now Paralyzed.
19 Discard 2 Energy from this Pokémon.
1 Discard 2 {F} Energy from this Pokémon.
1 Discard 2 {L} Energy from this Pokémon.
3 Discard 3 Energy from this Pokémon, and this attack does 280 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
5 Discard 3 Energy from this Pokémon.
2 Discard 4 Basic {R} Energy cards from your hand. If you can't discard 4 cards in this way, this attack does nothing.
2 Discard a Stadium in play.
1 Discard a Stadium in play. If you can't, this attack does nothing.
6 Discard a random card from your opponent's hand.
3 Discard a random card from your opponent's hand. Discard the top card of your opponent's deck.
1 Discard a {L} Energy from this Pokémon.
1 Discard a {R} Energy from this Pokémon.
1 Discard a {R} Energy, a {W} Energy, and a {L} Energy from this Pokémon.
1 Discard all Energy from this Pokémon and place 12 damage counters on 1 of your opponent's Pokémon.
1 Discard all Energy from this Pokémon, and this attack also does 90 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 Discard all Energy from this Pokémon, and this attack does 120 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 Discard all Energy from this Pokémon, and this attack does 90 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
16 Discard all Energy from this Pokémon.
1 Discard all Energy from this Pokémon. Heal all damage from 1 of your Benched Pokémon.
1 Discard all Energy from this Pokémon. This attack also does 100 damage to 1 of your opponent's Benched Pokémon.
2 Discard all Energy from this Pokémon. Your opponent's Active Pokémon is now Paralyzed.
3 Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon.
1 Discard all {L} Energy from this Pokémon, and this attack does 90 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
17 Discard an Energy from this Pokémon.
4 Discard an Energy from your opponent's Active Pokémon.
2 Discard any amount of Basic Energy from this Pokémon, and this attack does 60 damage for each card you discarded in this way.
6 Discard any amount of {R} Energy from among your Pokémon, and this attack does 90 damage for each card you discarded in this way.
1 Discard random cards from your opponent's hand until they have 5 cards in their hand.
3 Discard the top 2 cards of your deck.
5 Discard the top 2 cards of your opponent's deck.
2 Discard the top 3 cards of your deck and put 1 of them into your hand.
2 Discard the top 6 cards of your deck, and this attack does 100 damage for each Basic {W} Energy card that you discarded in this way.
1 Discard the top 6 cards of your deck, and this attack does 60 damage for each Basic {W} Energy card you discarded in this way.
1 Discard the top card of each player's deck. This attack does 100 more damage for each Trainer card discarded in this way.
1 Discard the top card of your deck, and if that card is a Supporter card, use the effect of that card as the effect of this attack.
3 Discard the top card of your deck.
5 Discard the top card of your opponent's deck.
1 Discard up to 2 Basic {M} Energy cards from your hand, and this attack does 40 damage for each card you discarded in this way.
3 Discard up to 2 Energy cards from this Pokémon, and this attack does 120 damage for each card you discarded in this way.
1 Discard up to 2 Energy cards from your hand, and this attack does 60 damage for each card you discarded in this way.
2 Discard up to 5 {R} Energy from this Pokémon. This attack does 70 damage for each card you discarded in this way.
1 Double the number of damage counters on each of your opponent's Pokémon.
12 Draw 2 cards.
1 Draw 3 cards.
19 Draw a card.
2 Draw cards until you have 7 cards in your hand.
1 During your next turn, attacks used by this Pokémon do 120 more damage to your opponent's Active Pokémon (before applying Weakness and Resistance).
2 During your next turn, attacks used by this Pokémon do 150 more damage to your opponent's Active Pokémon (before applying Weakness and Resistance).
1 During your next turn, the Defending Pokémon takes 30 more damage from attacks (after applying Weakness and Resistance).
2 During your next turn, this Pokémon can't attack.
3 During your next turn, this Pokémon can't use Accelerating Stab.
1 During your next turn, this Pokémon can't use Bright Horns.
1 During your next turn, this Pokémon can't use Combustion Blast.
2 During your next turn, this Pokémon can't use Dark Strike.
1 During your next turn, this Pokémon can't use Dragon Strike.
1 During your next turn, this Pokémon can't use Flare Strike.
5 During your next turn, this Pokémon can't use Flashing Bolt.
1 During your next turn, this Pokémon can't use Frosty Typhoon.
1 During your next turn, this Pokémon can't use Impact Blow.
7 During your next turn, this Pokémon can't use Mega Brave.
2 During your next turn, this Pokémon can't use Slashing Strike.
17 During your next turn, this Pokémon can't use attacks.
1 During your next turn, this Pokémon's Full Power Needle attack's base damage is 60.
1 During your next turn, this Pokémon's Mochi Rush attack does 50 more damage (before applying Weakness and Resistance).
1 During your opponent's next turn, Energy can't be attached from your opponent's hand to the Defending Pokémon.
2 During your opponent's next turn, attacks used by the Defending Pokémon do 20 less damage (before applying Weakness and Resistance).
3 During your opponent's next turn, attacks used by the Defending Pokémon do 30 less damage (before applying Weakness and Resistance).
2 During your opponent's next turn, attacks used by the Defending Pokémon do 50 less damage (before applying Weakness and Resistance).
1 During your opponent's next turn, if the Defending Pokémon tries to use an attack, your opponent flips 2 coins. If either of them is tails, that attack doesn't happen.
2 During your opponent's next turn, if the Defending Pokémon tries to use an attack, your opponent flips a coin. If tails, that attack doesn't happen.
1 During your opponent's next turn, if this Pokémon is damaged by an attack (even if this Pokémon is Knocked Out), place 12 damage counters on the Attacking Pokémon.
5 During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Basic Pokémon.
1 During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Basic non-{C} Pokémon.
1 During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Burned Pokémon.
2 During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Evolution Pokémon.
1 During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Pokémon that have an Ability.
1 During your opponent's next turn, prevent all damage from attacks done to this Pokémon. If 1 of your Pokémon used Chaos Crawler during your last turn, this attack can't be used.
16 During your opponent's next turn, the Defending Pokémon can't retreat.
1 During your opponent's next turn, the Defending Pokémon can't retreat. During your next turn, the Defending Pokémon takes 100 more damage from attacks (after applying Weakness and Resistance).
6 During your opponent's next turn, the Defending Pokémon can't use attacks.
3 During your opponent's next turn, they can't play any Item cards from their hand.
1 During your opponent's next turn, they can't play any Special Energy or Stadium cards from their hand.
1 During your opponent's next turn, this Pokémon takes 100 less damage from attacks from Evolution Pokémon (after applying Weakness and Resistance).
1 During your opponent's next turn, this Pokémon takes 100 more damage from attacks (after applying Weakness and Resistance).
1 During your opponent's next turn, this Pokémon takes 20 less damage from attacks (after applying Weakness and Resistance).
13 During your opponent's next turn, this Pokémon takes 30 less damage from attacks (after applying Weakness and Resistance).
4 During your opponent's next turn, this Pokémon takes 50 less damage from attacks (after applying Weakness and Resistance).
3 During your opponent's next turn, this Pokémon takes 60 less damage from attacks (after applying Weakness and Resistance).
1 During your opponent's next turn, whenever they attach an Energy card from their hand to the Defending Pokémon, place 8 damage counters on that Pokémon.
1 During your opponent's next turn, whenever they try to use a Trainer card from their hand, they flip a coin. If tails, your opponent discards that Trainer card instead of using it.
1 Each player may attach up to 3 Basic Energy cards from their hand to their Pokémon in any way they like. Your opponent does this first.
1 Each player shuffles their hand into their deck and draws 4 cards.
1 Flip 2 coins. For each heads, discard an Energy from your opponent's Active Pokémon.
1 Flip 2 coins. If both of them are heads, heal all damage from 1 of your Pokémon.
1 Flip 2 coins. If both of them are heads, search your deck for a Pokémon and put it onto your Bench. Then, shuffle your deck.
1 Flip 2 coins. If both of them are heads, this attack does 100 more damage.
1 Flip 2 coins. If both of them are heads, this attack does 150 more damage.
5 Flip 2 coins. This attack does 10 damage for each heads.
1 Flip 2 coins. This attack does 20 damage for each heads.
2 Flip 2 coins. This attack does 30 damage for each heads.
3 Flip 2 coins. This attack does 70 damage for each heads.
1 Flip 3 coins. Attach an amount of Basic Energy up to the number of heads from your discard pile to your Benched Pokémon in any way you like.
1 Flip 3 coins. For each heads, discard an Energy from your opponent's Active Pokémon.
2 Flip 3 coins. For each heads, search your deck for up to 2 Basic Energy cards and attach them to your Pokémon in any way you like. Then, shuffle your deck.
1 Flip 3 coins. If all of them are heads, Knock Out 1 of your opponent's Pokémon.
2 Flip 3 coins. If any of them are heads, your opponent reveals their hand. For each heads, choose a card you find there and shuffle it into your opponent's deck.
4 Flip 3 coins. This attack does 10 damage for each heads.
3 Flip 3 coins. This attack does 20 damage for each heads.
2 Flip 3 coins. This attack does 50 damage for each heads.
1 Flip 4 coins. This attack does 10 damage for each heads.
1 Flip 4 coins. This attack does 30 damage for each heads.
1 Flip 5 coins. This attack does 30 damage for each heads.
2 Flip a coin for each Energy attached to this Pokémon. This attack does 70 damage for each heads.
1 Flip a coin for each Energy attached to this Pokémon. This attack does 80 damage for each heads.
2 Flip a coin for each Maushold you have in play. For each heads, discard the top 2 cards of your opponent's deck.
1 Flip a coin for each {W} Energy attached to this Pokémon. This attack does 90 damage for each heads.
2 Flip a coin until you get tails. For each heads, choose a random card from your opponent's hand. Your opponent reveals those cards and shuffles them into their deck.
3 Flip a coin until you get tails. For each heads, discard the top card of your opponent's deck.
1 Flip a coin until you get tails. Search your deck for a number of cards up to the number of heads and put them into your hand. Then, shuffle your deck.
1 Flip a coin until you get tails. Search your deck for an amount of Basic Energy up to the number of heads and attach it to this Pokémon. Then, shuffle your deck.
1 Flip a coin until you get tails. Search your deck for an amount of Basic {L} Energy up to the number of heads and attach it to this Pokémon. Then, shuffle your deck.
1 Flip a coin until you get tails. This attack does 100 more damage for each heads.
3 Flip a coin until you get tails. This attack does 20 damage for each heads.
1 Flip a coin until you get tails. This attack does 30 damage for each heads.
2 Flip a coin until you get tails. This attack does 30 more damage for each heads.
4 Flip a coin until you get tails. This attack does 50 more damage for each heads.
1 Flip a coin. If heads, choose 1 of your opponent's Pokémon. Shuffle that Pokémon and all attached cards into their deck.
1 Flip a coin. If heads, choose a Special Condition. Your opponent's Active Pokémon is now affected by that Special Condition.
4 Flip a coin. If heads, discard an Energy from your opponent's Active Pokémon.
1 Flip a coin. If heads, during your opponent's next turn, prevent all damage done to this Pokémon by attacks.
12 Flip a coin. If heads, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon.
1 Flip a coin. If heads, during your opponent's next turn, the Defending Pokémon can't retreat.
2 Flip a coin. If heads, search your deck for a Pokémon and switch it with this Pokémon. Any attached cards, damage counters, Special Conditions, turns in play, and any other effects remain on the new Pokémon. If you switched a Pokémon in this way, put this card into your deck. Then, shuffle your deck.
1 Flip a coin. If heads, search your deck for a card and put it into your hand. Then, shuffle your deck.
1 Flip a coin. If heads, switch 1 of your opponent's Benched Pokémon with their Active Pokémon.
3 Flip a coin. If heads, this attack does 10 more damage.
16 Flip a coin. If heads, this attack does 20 more damage.
2 Flip a coin. If heads, this attack does 30 more damage.
1 Flip a coin. If heads, this attack does 50 more damage.
1 Flip a coin. If heads, this attack does 60 more damage.
1 Flip a coin. If heads, this attack does 70 more damage.
1 Flip a coin. If heads, this attack does 80 more damage.
22 Flip a coin. If heads, your opponent's Active Pokémon is now Paralyzed.
4 Flip a coin. If tails, during your next turn, this Pokémon can't use attacks.
10 Flip a coin. If tails, this attack does nothing.
1 Flip a coin. If tails, this attack does nothing. If heads, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon.
6 For each of your Benched Pokémon, search your deck for a Basic {P} Energy card and attach it to that Pokémon. Then, shuffle your deck.
5 For each of your opponent's Pokémon, flip a coin. If heads, this attack does 150 damage to that Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
3 Heal 10 damage from this Pokémon.
2 Heal 120 damage from 1 of your Benched {P} Pokémon.
7 Heal 20 damage from this Pokémon.
2 Heal 30 damage from 1 of your Pokémon.
3 Heal 30 damage from each Pokémon (both yours and your opponent's).
15 Heal 30 damage from this Pokémon.
1 Heal 50 damage from each of your Pokémon.
3 Heal 50 damage from this Pokémon.
1 Heal 80 damage from 1 of your Benched Pokémon.
1 Heal all damage from 1 of your Benched Pokémon.
2 If Rosa's Encouragement is in your discard pile, this attack does 150 more damage.
1 If a Stadium is in play, this attack does 120 more damage. Then, discard that Stadium.
3 If a Stadium is in play, this attack does 140 more damage. Then, discard that Stadium.
1 If a Stadium is in play, this attack does 60 more damage.
2 If a Stadium that has "Legendary" in its name is in play, this attack also does 50 damage to each of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 If a Stadium that has "Legendary" in its name is in play, this attack does 170 more damage.
1 If any of your Benched Pancham have any damage counters on them, this attack does 120 more damage.
2 If any of your Hop's Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does 100 more damage.
1 If any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does 100 more damage.
1 If any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does 120 more damage.
1 If any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does 160 more damage.
1 If any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does 90 more damage.
2 If there is no Stadium in play, this attack does nothing.
1 If this Pokémon evolved from Magneton during this turn, this attack does 120 more damage.
1 If this Pokémon evolved from Wattrel during this turn, this attack does 90 more damage.
1 If this Pokémon has 2 or more damage counters on it, this attack does 90 more damage. This attack's damage isn't affected by Weakness.
1 If this Pokémon has a Pokémon Tool attached, this attack does 140 more damage.
1 If this Pokémon has a Pokémon Tool attached, this attack does 40 more damage.
1 If this Pokémon has a Pokémon Tool attached, this attack does 70 more damage.
1 If this Pokémon has any Special Energy attached, this attack does 70 more damage.
1 If this Pokémon has any damage counters on it, this attack can be used for {D}.
2 If this Pokémon has any damage counters on it, this attack does 100 more damage.
3 If this Pokémon has any damage counters on it, this attack does 150 more damage.
1 If this Pokémon has any {L} Energy attached, this attack does 80 more damage.
1 If this Pokémon has any {R} Energy attached, this attack does 80 more damage.
1 If this Pokémon has at least 2 extra Energy attached (in addition to this attack's cost), this attack also does 120 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 If this Pokémon has at least 2 extra Energy attached (in addition to this attack's cost), this attack does 130 more damage.
1 If this Pokémon has at least 2 extra Energy attached (in addition to this attack's cost), this attack does 140 more damage.
1 If this Pokémon has no Voltaic {L} Energy attached, this attack does nothing.
1 If this Pokémon has no damage counters on it, this attack does 150 more damage.
2 If this Pokémon is Burned or Poisoned, this attack does 100 more damage.
3 If this Pokémon moved from your Bench to the Active Spot this turn, this attack does 170 more damage.
1 If this Pokémon moved from your Bench to the Active Spot this turn, this attack does 90 more damage.
1 If this Pokémon used Spiky Rolling during your last turn, this attack does 80 more damage.
4 If this Pokémon was damaged by an attack during your opponent's last turn, this attack does that much more damage.
1 If this Pokémon was healed during this turn, this attack does 120 more damage.
2 If this Pokémon was healed during this turn, this attack does 200 more damage.
1 If this Pokémon's remaining HP is 50 or less, this attack does 170 more damage.
2 If you don't have Lunatone on your Bench, this attack does nothing. This attack's damage isn't affected by Weakness or Resistance.
2 If you don't have exactly 7 cards in your hand, this attack does nothing.
1 If you go first, you can use this attack during your first turn. Discard your hand and draw 5 cards.
2 If you go first, you can use this attack during your first turn. Search your deck for a card and put it into your hand. Then, shuffle your deck.
3 If you go first, you can use this attack during your first turn. Search your deck for an Energy card and attach it to this Pokémon. Then, shuffle your deck.
1 If you go second, you can't use this attack during your first turn. This attack does 30 damage for each of your Benched Pokémon.
1 If you have 13 or more Pokémon that have the Hide 'n' Sneak Ability in your discard pile, choose 2 of your opponent's Pokémon and quadruple the number of damage counters on each of them.
3 If you have 4 or more Pokémon that have the Hide 'n' Sneak Ability in your discard pile, this attack does 140 more damage.
1 If you have 6 or more Pokémon that have the Hide 'n' Sneak Ability in your discard pile, place 4 damage counters on each of your opponent's Pokémon.
1 If you have a Stadium in play, this attack does 50 more damage.
1 If you have any Stage 2 {D} Pokémon on your Bench, this attack does 70 more damage.
1 If you have at least 4 {L} Energy in play, this attack does 90 more damage.
1 If you have at least 4 {R} Energy in play, this attack does 90 more damage.
1 If you have at least 4 {W} Energy in play, this attack does 90 more damage.
2 If you have exactly 30 cards in your hand, take 2 Prize cards. If you do, shuffle your hand into your deck.
2 If you have exactly 6 Prize cards remaining, this attack does 200 more damage.
2 If you have no cards in your hand, choose an attack from 1 of your opponent's Pokémon in play and use it as this attack.
3 If you have no cards in your hand, this attack does 160 more damage.
1 If you played Emma from your hand during this turn, this attack does 60 more damage.
1 If you played Tarragon from your hand during this turn, discard the top 3 cards of your opponent's deck.
1 If you played a Supporter card that has "Team Rocket" in its name from your hand during this turn, this attack does 100 more damage.
2 If your Benched Pokémon have any Shadowy {D} Energy attached, this attack does 70 more damage.
5 If your Benched Pokémon have any damage counters on them, this attack does 110 more damage.
1 If your Benched Pokémon have any damage counters on them, this attack does 60 more damage.
1 If your opponent doesn't have exactly 3 or 4 Prize cards remaining, this attack does nothing.
2 If your opponent has 2 or fewer Prize cards remaining, this attack does 100 more damage.
3 If your opponent has 3 or fewer Prize cards remaining, this attack does 90 more damage.
1 If your opponent has 4 or fewer Prize cards remaining, this attack does 90 more damage.
1 If your opponent has a Stadium in play, discard it. If you do, your opponent can't play any Stadium cards from their hand during their next turn.
1 If your opponent has exactly 1 Prize card remaining, this attack does 200 more damage.
2 If your opponent's Active Pokémon already has any damage counters on it, this attack does 140 more damage.
3 If your opponent's Active Pokémon already has any damage counters on it, this attack does 160 more damage.
3 If your opponent's Active Pokémon already has any damage counters on it, this attack does 200 more damage.
1 If your opponent's Active Pokémon already has any damage counters on it, this attack does 80 more damage.
1 If your opponent's Active Pokémon already has any damage counters on it, this attack does 90 more damage.
2 If your opponent's Active Pokémon already has any damage counters on it, this attack's base damage is 30.
1 If your opponent's Active Pokémon has a Pokémon Tool attached, this attack does 80 more damage.
3 If your opponent's Active Pokémon has exactly 6 damage counters on it, that Pokémon is Knocked Out.
1 If your opponent's Active Pokémon has no Retreat Cost, this attack does 80 more damage.
2 If your opponent's Active Pokémon is Burned, this attack does 160 more damage.
1 If your opponent's Active Pokémon is Poisoned, this attack does 50 more damage.
3 If your opponent's Active Pokémon is a Pokémon ex, this attack does 100 more damage.
2 If your opponent's Active Pokémon is a Pokémon ex, this attack does 120 more damage.
2 If your opponent's Active Pokémon is a Pokémon ex, this attack does 80 more damage.
1 If your opponent's Active Pokémon is a Pokémon ex, this attack does 90 more damage.
1 If your opponent's Active Pokémon is a Stage 2 Pokémon, this attack does 140 more damage.
1 If your opponent's Active Pokémon is a {M} Pokémon, this attack does 30 more damage.
5 If your opponent's Active Pokémon is affected by a Special Condition, it is Knocked Out.
1 If your opponent's Active Pokémon is affected by a Special Condition, place 6 damage counters on 1 of your opponent's Benched Pokémon.
1 If your opponent's Active Pokémon is an Evolution Pokémon, this attack does 30 more damage.
1 If your opponent's Active Pokémon is an Evolution Pokémon, this attack does 80 more damage.
2 If your opponent's Active Pokémon is an evolved Pokémon, devolve it by putting the highest Stage Evolution card on it into your opponent's hand.
1 If your opponent's Active Pokémon isn't Burned, this attack does nothing.
1 If your opponent's Active Pokémon isn't Confused, this attack does nothing.
3 If your opponent's Pokémon is Knocked Out by damage from this attack, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon.
1 If your opponent's Pokémon is Knocked Out by damage from this attack, take 1 more Prize card.
2 Knock Out each of your opponent's Pokémon that has 50 HP or less remaining.
1 Look at the top 3 cards of either player's deck and put them back in any order.
1 Look at the top 6 cards of your deck, and you may reveal any number of Pokémon you find there and put them into your hand. Shuffle the other cards back into your deck.
1 Look at the top 9 cards of your deck, and you may put any number of Pokémon you find there onto your Bench. Shuffle the other cards back into your deck.
1 Move a {W} Energy from this Pokémon to 1 of your Benched Pokémon.
1 Move all damage counters from 1 of your Benched Pokémon to your opponent's Active Pokémon.
7 Move an Energy from this Pokémon to 1 of your Benched Pokémon.
1 Place 1 damage counter on 1 of your opponent's Pokémon.
1 Place 1 damage counter on your opponent's Active Pokémon.
2 Place 13 damage counters on 1 of your opponent's Pokémon.
3 Place 2 damage counters on your opponent's Active Pokémon for each card in your hand.
1 Place 3 damage counters on your opponent's Active Pokémon.
1 Place 5 damage counters on 1 of your opponent's Benched Pokémon.
1 Place 5 damage counters on 1 of your opponent's Pokémon.
1 Place damage counters on your opponent's Active Pokémon until its remaining HP is 50.
1 Put 2 {R} Energy attached to this Pokémon into your hand.
1 Put 3 damage counters on your opponent's Pokémon in any way you like.
1 Put 6 damage counters on your opponent's Benched Pokémon in any way you like.
1 Put an Energy attached to this Pokémon into your hand.
6 Put this Pokémon and all attached cards into your hand.
1 Put up to 2 Basic Energy cards from your discard pile into your hand.
1 Put up to 3 Basic Pokémon from your discard pile onto your Bench.
2 Put up to 3 {N} Pokémon from your discard pile onto your Bench.
3 Reveal any number of Honedge, Doublade, and Aegislash from your hand, and this attack does 60 damage for each card you revealed in this way.
2 Reveal any number of Pokémon from your hand, and this attack does 30 damage for each different type of Pokémon you revealed in this way.
6 Reveal the bottom 7 cards of your deck, and this attack does 50 damage for each Pokémon you find there that has the Bug Out attack. Then, shuffle any revealed Pokémon back into your deck. Discard the other cards.
1 Reveal the top 5 cards of your opponent's deck. You may choose any number of Basic Pokémon you find there and put those Pokémon onto their Bench. Your opponent shuffles the other cards back into their deck.
1 Search your deck for a Basic Energy card and attach it to 1 of your {N} Pokémon. Then, shuffle your deck.
1 Search your deck for a Basic Pokémon and put it onto your Bench. Then, shuffle your deck.
2 Search your deck for a Basic {G} Energy card and attach it to this Pokémon. Then, shuffle your deck.
1 Search your deck for a Pokémon Tool card, reveal it, and put it into your hand. Then, shuffle your deck.
7 Search your deck for a Pokémon, reveal it, and put it into your hand. Then, shuffle your deck.
6 Search your deck for a Supporter card, reveal it, and put it into your hand. Then, shuffle your deck.
3 Search your deck for a card that evolves from this Pokémon and put it onto this Pokémon to evolve it. Then, shuffle your deck.
2 Search your deck for an Energy card and attach it to 1 of your Benched Pokémon. Then, shuffle your deck.
1 Search your deck for an Energy card and attach it to 1 of your Benched {G} Pokémon. Then, shuffle your deck.
1 Search your deck for an Energy card, reveal it, and put it into your hand. Then, shuffle your deck.
1 Search your deck for an Item card, reveal it, and put it into your hand. Then, shuffle your deck.
3 Search your deck for any number of Basic Pokémon and put them onto your Bench. Then, shuffle your deck.
1 Search your deck for up to 2 Basic Energy cards and attach them to your Pokémon in any way you like. Then, shuffle your deck.
5 Search your deck for up to 2 Basic Energy cards, reveal them, and put them into your hand. Then, shuffle your deck.
14 Search your deck for up to 2 Basic Pokémon and put them onto your Bench. Then, shuffle your deck.
1 Search your deck for up to 2 Basic {D} Energy cards and attach them to this Pokémon. Then, shuffle your deck.
2 Search your deck for up to 2 Basic {P} Energy cards and attach them to this Pokémon. Then, shuffle your deck.
1 Search your deck for up to 2 Pokémon with {F} Resistance, reveal them, and put them into your hand. Then, shuffle your deck.
1 Search your deck for up to 2 Stadium cards, reveal them, and put them into your hand. Then, shuffle your deck.
1 Search your deck for up to 2 Surskit and put them onto your Bench. Then, shuffle your deck.
1 Search your deck for up to 2 Transformation Tome cards, reveal them, and put them into your hand. Then, shuffle your deck.
2 Search your deck for up to 2 cards and put them into your hand. Then, shuffle your deck.
1 Search your deck for up to 3 Basic Energy cards and attach them to your Benched Pokémon in any way you like. Then, shuffle your deck.
1 Search your deck for up to 3 Basic Energy cards of different types and attach them to your Tera Pokémon in any way you like. Then, shuffle your deck.
1 Search your deck for up to 3 Basic Pokémon and put them onto your Bench. Then, shuffle your deck.
1 Search your deck for up to 3 Basic {P} Pokémon and put them onto your Bench. Then, shuffle your deck.
1 Search your deck for up to 3 Lampent and put them onto your Bench. Then, shuffle your deck.
1 Search your deck for up to 3 Pokémon that have a Retreat Cost of 4, reveal them, and put them into your hand. Then, shuffle your deck.
4 Search your deck for up to 3 Pokémon, reveal them, and put them into your hand. Then, shuffle your deck.
1 Search your deck for up to 3 in any combination of {G} Pokémon and Stadium cards, reveal them, and put them into your hand. Then, shuffle your deck.
3 Search your deck for up to 4 Basic {P} Energy cards and attach them to your Benched Pokémon in any way you like. Then, shuffle your deck.
2 Shuffle all Energy attached to this Pokémon into your deck, and this attack does 220 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
3 Shuffle this Pokémon and all attached cards into your deck.
1 Shuffle up to 3 in any combination of Pokémon and Basic Energy cards from your discard pile into your deck.
5 Shuffle your hand into your deck. Then, draw 6 cards.
3 Switch in 1 of your opponent's Benched Pokémon to the Active Spot.
1 Switch in 1 of your opponent's Benched Pokémon to the Active Spot. This attack does 40 damage to the new Active Pokémon.
9 Switch out your opponent's Active Pokémon to the Bench. (Your opponent chooses the new Active Pokémon.)
13 Switch this Pokémon with 1 of your Benched Pokémon.
1 Switch this Pokémon with 1 of your Benched Pokémon. If you do, attach a Basic {M} Energy card from your discard pile to this Pokémon.
1 Switch this Pokémon with 1 of your Benched Pokémon. If you do, switch out your opponent's Active Pokémon to the Bench. (Your opponent chooses the new Active Pokémon.)
2 Switch this Pokémon with 1 of your Benched {L} Pokémon.
1 The Defending Pokémon's Weakness is now {L} until the end of your next turn. (Apply Weakness as ×2.)
14 This Pokémon also does 10 damage to itself.
6 This Pokémon also does 20 damage to itself.
14 This Pokémon also does 30 damage to itself.
2 This Pokémon also does 50 damage to itself.
7 This Pokémon also does 60 damage to itself.
1 This Pokémon also does 70 damage to itself.
2 This Pokémon also does 70 damage to itself. Your opponent's Active Pokémon is now Paralyzed and Poisoned.
1 This Pokémon does 30 damage to itself.
4 This Pokémon is now Asleep.
1 This Pokémon is now Asleep. Draw 2 cards.
1 This Pokémon is now Asleep. Draw cards until you have 6 cards in your hand.
1 This Pokémon is now Confused.
1 This Pokémon recovers from all Special Conditions.
1 This attack also does 10 damage to each of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack also does 120 damage to 1 of your opponent's Benched Pokémon that has any damage counters on it. (Don't apply Weakness and Resistance for Benched Pokémon.)
7 This attack also does 20 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack also does 20 damage to each Benched Pokémon (both yours and your opponent's). (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack also does 20 damage to each of your Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack also does 30 damage to 1 of your Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack also does 30 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack also does 30 damage to each of your Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
3 This attack also does 50 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack also does 60 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack does 10 damage for each card in your hand.
2 This attack does 10 damage for each damage counter on all of your Benched Cynthia's Pokémon. This attack's damage isn't affected by Weakness.
1 This attack does 10 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack does 10 less damage for each damage counter on this Pokémon.
1 This attack does 10 more damage for each damage counter on all of your opponent's Pokémon.
3 This attack does 10 more damage for each damage counter on this Pokémon.
2 This attack does 100 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack does 110 damage for each of your Beedrill and Beedrill ex in play.
1 This attack does 140 damage to 1 of your opponent's Pokémon. If you don't have 10 or more Basic {F} Energy cards in your discard pile, this attack does nothing. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 180 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 20 damage for each Basic {W} Energy card in your discard pile. Then, shuffle those cards into your deck.
2 This attack does 20 damage for each Energy attached to all of your opponent's Pokémon.
1 This attack does 20 damage for each card in your hand.
1 This attack does 20 damage for each card in your opponent's hand.
3 This attack does 20 damage for each damage counter on this Pokémon.
4 This attack does 20 damage for each damage counter on your opponent's Active Pokémon.
4 This attack does 20 damage for each of your Pokémon in play.
1 This attack does 20 damage to 1 of your opponent's Pokémon for each {G} Energy attached to this Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 20 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 20 damage to each of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 20 damage to each of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.) Your opponent's Active Pokémon is now Asleep.
4 This attack does 20 more damage for each Benched Pokémon (both yours and your opponent's).
1 This attack does 20 more damage for each Energy attached to your opponent's Active Pokémon.
1 This attack does 20 more damage for each Energy card in your discard pile.
1 This attack does 20 more damage for each {R} Energy attached to this Pokémon.
2 This attack does 20 more damage for each {W} Energy attached to this Pokémon.
1 This attack does 30 damage for each Basic Energy card in your opponent's discard pile.
2 This attack does 30 damage for each Basic {R} Energy card in your discard pile. Then, shuffle those cards into your deck.
2 This attack does 30 damage for each Energy attached to all Pokémon.
1 This attack does 30 damage for each Pokémon Tool attached to all of your Pokémon.
1 This attack does 30 damage for each card in your opponent's hand.
1 This attack does 30 damage for each of your Benched Pokémon that has a maximum HP of 30.
2 This attack does 30 damage for each of your Pokémon in play.
1 This attack does 30 damage for each of your Team Rocket's Pokémon in play.
1 This attack does 30 damage for each {C} in your opponent's Active Pokémon's Retreat Cost.
1 This attack does 30 damage for each {N} Pokémon in your discard pile.
2 This attack does 30 damage for each {P} Energy attached to all of your Pokémon.
1 This attack does 30 damage for each {W} Energy attached to this Pokémon. Switch this Pokémon with 1 of your Benched Pokémon.
3 This attack does 30 damage to 1 of your opponent's Pokémon for each damage counter on that Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 30 damage to 1 of your opponent's Pokémon for each {W} Energy attached to this Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 30 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
3 This attack does 30 damage to each of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack does 30 more damage for each Energy attached to your opponent's Active Pokémon.
1 This attack does 30 more damage for each of your Benched Pokémon that has "Antique" in its name.
1 This attack does 30 more damage for each of your opponent's Benched Pokémon.
2 This attack does 30 more damage for each {G} Energy attached to this Pokémon.
1 This attack does 30 more damage for each {W} Energy attached to this Pokémon.
1 This attack does 40 damage for each Energy attached to all of your opponent's Pokémon.
3 This attack does 40 damage for each Energy attached to this Pokémon.
1 This attack does 40 damage for each Pokémon Tool attached to all Pokémon.
2 This attack does 40 damage for each damage counter on all of your Benched Rattata.
1 This attack does 40 damage for each of your Erika's Pokémon in play.
1 This attack does 40 damage for each of your Pikachu and Pikachu ex in play.
2 This attack does 40 damage for each of your Pokémon in play that has the Round attack.
1 This attack does 40 damage for each of your Pokémon that has "Tauros" in its name that has any damage counters on it.
1 This attack does 40 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
6 This attack does 40 more damage for each Energy attached to your opponent's Active Pokémon.
3 This attack does 40 more damage for each damage counter on this Pokémon.
2 This attack does 40 more damage for each of your Benched Pokémon that has any {R} Energy attached.
1 This attack does 40 more damage for each {P} Energy attached to this Pokémon.
1 This attack does 40 more damage for each {R} Energy attached to this Pokémon.
3 This attack does 50 damage for each card in your opponent's hand.
1 This attack does 50 damage for each of your opponent's Basic Pokémon in play.
1 This attack does 50 damage for each of your opponent's Evolution Pokémon in play.
3 This attack does 50 damage for each type of Basic Energy attached to all of your Pokémon.
6 This attack does 50 damage for each {P} Energy attached to all of your Pokémon.
3 This attack does 50 damage for each {R} Energy and each {L} Energy attached to all of your Pokémon.
1 This attack does 50 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack does 50 damage to 1 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
3 This attack does 50 damage to each of your opponent's Pokémon ex. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 50 damage to each of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.) This Pokémon also does 130 damage to itself.
1 This attack does 50 less damage for each {C} in your opponent's Active Pokémon's Retreat Cost.
1 This attack does 50 more damage for each Special Condition affecting your opponent's Active Pokémon.
2 This attack does 50 more damage for each of your Benched Pokémon that has any damage counters on it.
1 This attack does 50 more damage for each of your opponent's Pokémon in play that has an Ability.
3 This attack does 50 more damage for each {C} in your opponent's Active Pokémon's Retreat Cost.
3 This attack does 50 more damage for each {G} Energy attached to this Pokémon.
1 This attack does 60 damage for each of your Benched Mega Evolution Pokémon ex.
4 This attack does 60 damage for each {L} Energy attached to this Pokémon.
3 This attack does 60 damage to each of 2 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 60 less damage for each Energy attached to your opponent's Active Pokémon.
1 This attack does 60 more damage for each Prize card your opponent took during their last turn.
3 This attack does 70 damage for each Prize card you have taken.
2 This attack does 70 damage for each damage counter on your opponent's Active Pokémon.
2 This attack does 70 damage for each of your opponent's Benched Pokémon.
1 This attack does 70 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
1 This attack does 70 damage to 1 of your opponent's Pokémon that has any Special Energy attached. (Don't apply Weakness and Resistance for Benched Pokémon.)
2 This attack does 80 damage for each Prize card you have taken.
2 This attack does 80 more damage for each Energy attached to your opponent's Active Pokémon.
5 This attack's damage isn't affected by Resistance.
5 This attack's damage isn't affected by Weakness or Resistance, or by any effects on your opponent's Active Pokémon.
9 This attack's damage isn't affected by any effects on your opponent's Active Pokémon.
3 You may attach any number of Basic Energy cards from your hand to your Pokémon in any way you like.
1 You may discard 1 {D} Energy from this Pokémon. If you do, this attack does 140 more damage.
1 You may discard 1 {W} Energy from this Pokémon. If you do, this attack also does 40 damage to each of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)
3 You may discard 2 {L} Energy from this Pokémon and make your opponent's Active Pokémon Paralyzed.
1 You may discard 3 {M} Energy from this Pokémon and have this attack do 150 more damage.
2 You may discard all Energy from this Pokémon and have this attack do 130 more damage.
1 You may discard any number of Supporter cards that have "Team Rocket" in their name from your hand, and this attack does 60 damage for each card you discarded in this way.
1 You may discard any number of cards from your hand.
1 You may discard up to 10 cards from the top of your deck. This attack does 10 more damage for each card you discarded in this way.
2 You may discard up to 2 Energy from your Benched Pokémon. This attack does 60 more damage for each card you discarded in this way.
4 You may discard up to 4 Energy cards from your hand, and this attack does 40 more damage for each card you discarded in this way.
1 You may draw cards until you have 5 cards in your hand.
5 You may draw cards until you have 6 cards in your hand.
1 You may have this Pokémon also do 60 damage to itself and make your opponent's Active Pokémon Paralyzed.
1 You may move an Energy from your opponent's Active Pokémon to 1 of their Benched Pokémon.
5 You may put a {W} Energy attached to this Pokémon into your hand and have this attack do 80 more damage.
1 You may reveal a Crasher Wake's Passion card from your hand. If you do, this attack does 120 more damage.
1 You may reveal any number of Crasher Wake's Passion cards from your hand. This attack does 100 more damage for each card you revealed in this way. Then, shuffle the revealed cards into your deck.
1 You may search your deck for a card and put it into your hand. Then, shuffle your deck.
1 You may search your deck for any number of Pokémon that have "Rotom" in their name and put them onto your Bench. Then, shuffle your deck.
2 You may search your deck for up to 2 cards and put them into your hand. Then, shuffle your deck.
1 You may shuffle 2 Energy attached to your opponent's Active Pokémon into their deck.
1 You may shuffle all Energy attached to this Pokémon into your deck and have this attack do 80 more damage.
2 You may shuffle this Pokémon and all attached cards into your deck.
8 You may switch this Pokémon with 1 of your Benched Pokémon.
2 Your opponent chooses 3 cards from their hand and shuffles those cards into their deck.
2 Your opponent discards a card from their hand. If this Pokémon evolved from Salandit during this turn, your opponent discards 2 more cards.
2 Your opponent reveals their hand, and this attack does 80 damage for each Energy card you find there.
3 Your opponent reveals their hand, and you discard a card you find there.
1 Your opponent reveals their hand, and you put an Item card you find there on the bottom of your opponent's deck.
1 Your opponent reveals their hand.
1 Your opponent reveals their hand. Put up to 3 Basic Pokémon you find there onto your opponent's Bench.
2 Your opponent shuffles their hand into their deck and draws 4 cards.
4 Your opponent's Active Pokémon is now Asleep and Poisoned.
6 Your opponent's Active Pokémon is now Asleep.
3 Your opponent's Active Pokémon is now Burned and Confused.
2 Your opponent's Active Pokémon is now Burned and Poisoned. Switch this Pokémon with 1 of your Benched Pokémon.
10 Your opponent's Active Pokémon is now Burned.
3 Your opponent's Active Pokémon is now Confused and Poisoned.
12 Your opponent's Active Pokémon is now Confused.
10 Your opponent's Active Pokémon is now Poisoned.
3 Your opponent's Active Pokémon is now Poisoned. During Pokémon Checkup, place 16 damage counters on that Pokémon instead of 1.
1 Your opponent's Active Pokémon is now Poisoned. During Pokémon Checkup, place 4 damage counters on that Pokémon instead of 1.
2 Your opponent's Active Pokémon is now Poisoned. During your opponent's next turn, that Pokémon can't retreat.
`;

/** The parsed `me` corpus: `[legal printings, printed sentence]`, one entry per DISTINCT sentence. */
export function meAttackCorpus(): readonly (readonly [number, string])[] {
  return parseAttackCorpus(CORPUS_ME, "me census corpus");
}
