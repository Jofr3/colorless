// Sets the catalog carries before tcgdex does, one file per set in ./localSets with its payloads in
// tcgdex's own shape. The ingest reads them through the same validation and mapping as a fetched
// set. Not re-exported from ./index.ts: the Worker never runs an ingest.

import M7 from "./localSets/M7.json";
import type { CatalogSource } from "./source";

interface LocalSet {
  readonly set: { readonly id: string; readonly serie: { readonly id: string } };
  readonly cards: readonly { readonly id: string }[];
}

/** Aura Seeker is Japanese only until its English release, whose set will have its own tcgdex id. */
const LOCAL_SETS: readonly LocalSet[] = [M7];

/** The ids `CATALOG_SCOPE` lists as loose sets, since tcgdex's serie payloads do not name them. */
export const LOCAL_SET_IDS: readonly string[] = LOCAL_SETS.map(({ set }) => set.id);

const SET_BY_ID = new Map(LOCAL_SETS.map(({ set }) => [set.id, set]));
const CARD_BY_ID = new Map(LOCAL_SETS.flatMap(({ cards }) => cards.map((card) => [card.id, card])));

/** Whether `id` names a local set or one of its cards, so it must not come from the payload cache. */
export function isLocalPayload(id: string): boolean {
  return SET_BY_ID.has(id) || CARD_BY_ID.has(id);
}

/** `source`, answering for the local sets and their cards without a request. */
export function withLocalSets(source: CatalogSource): CatalogSource {
  return {
    get transport() {
      return source.transport;
    },
    get requestCount() {
      return source.requestCount;
    },
    getSerie: (serieId) => source.getSerie(serieId),
    getSet: async (setId) => SET_BY_ID.get(setId) ?? source.getSet(setId),
    getCard: async (cardId) => CARD_BY_ID.get(cardId) ?? source.getCard(cardId),
  };
}
