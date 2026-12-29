import { tcgdexCardSchema, tcgdexSetSchema } from "@colorless/schema";
import { describe, expect, it } from "vitest";
import { isAssetOriginUrl } from "../assets/files";
import { isLocalPayload, LOCAL_SET_IDS, withLocalSets } from "./localSets";
import { CATALOG_SCOPE } from "./scope";
import type { CatalogSource } from "./source";

function recordingSource(): { source: CatalogSource; asked: string[] } {
  const asked: string[] = [];
  const answer = (id: string): Promise<unknown> => {
    asked.push(id);
    return Promise.resolve({ from: "tcgdex", id });
  };
  return {
    asked,
    source: {
      transport: "fetch",
      requestCount: 7,
      getSerie: answer,
      getSet: answer,
      getCard: answer,
    },
  };
}

describe("withLocalSets", () => {
  it("answers for a local set and every card it lists without a request", async () => {
    const { source, asked } = recordingSource();
    const local = withLocalSets(source);
    for (const setId of LOCAL_SET_IDS) {
      const set = tcgdexSetSchema.parse(await local.getSet(setId));
      expect(set.cards.length).toBe(set.cardCount.total);
      for (const brief of set.cards) {
        const card = tcgdexCardSchema.parse(await local.getCard(brief.id));
        expect([card.id, card.name, card.set.id]).toEqual([brief.id, brief.name, setId]);
        expect(isLocalPayload(card.id)).toBe(true);
        expect(isAssetOriginUrl(card.image ?? "")).toBe(true);
      }
    }
    expect(asked).toEqual([]);
  });

  it("asks the wrapped source for everything else", async () => {
    const { source, asked } = recordingSource();
    const local = withLocalSets(source);
    await local.getSerie("me");
    await local.getSet("sv01");
    await local.getCard("sv01-001");
    expect(asked).toEqual(["me", "sv01", "sv01-001"]);
    expect([local.transport, local.requestCount]).toEqual(["fetch", 7]);
    expect(isLocalPayload("sv01-001")).toBe(false);
  });

  it("puts every local set in the catalog scope, whose series tcgdex lists without it", () => {
    for (const setId of LOCAL_SET_IDS) expect(CATALOG_SCOPE.sets).toContain(setId);
  });
});
