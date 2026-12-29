import { describe, expect, it } from "vitest";
import {
  ASSET_ORIGIN,
  CARD_ASSET_FILES,
  cardAssetKey,
  cardOriginUrl,
  contentTypeFor,
  isAssetOriginUrl,
  LOCAL_SET_ASSET_ORIGIN,
  originImageType,
  isCardAssetFile,
  sniffImageType,
} from "./files";

describe("asset file allowlists", () => {
  it("accepts every allowlisted card file", () => {
    for (const file of CARD_ASSET_FILES) {
      expect(isCardAssetFile(file)).toBe(true);
    }
  });

  it("rejects anything else — wrong names, traversal, casing, extra quality", () => {
    const rejected = [
      // Variants no client requests.
      "low.webp",
      "high.png",
      "low.jpg",
      "high.gif",
      "medium.webp",
      "high.jpeg",
      "HIGH.WEBP",
      "high.webp/../../secret",
      "../high.webp",
      "high",
      "",
      "logo.webp",
    ];
    for (const file of rejected) {
      expect(isCardAssetFile(file)).toBe(false);
    }
  });
});

describe("R2 keys", () => {
  it("builds card keys under their prefix", () => {
    expect(cardAssetKey("sv06.5-001", "high.webp")).toBe("cards/sv06.5-001/high.webp");
  });
});

describe("origin URLs (§4.4)", () => {
  it("cards append the quality file as a path segment", () => {
    expect(cardOriginUrl("https://assets.tcgdex.net/en/sv/sv01/081", "high.webp")).toBe(
      "https://assets.tcgdex.net/en/sv/sv01/081/high.webp",
    );
  });

  it("a local set's cards name Limitless's large PNG", () => {
    const url = cardOriginUrl(`${LOCAL_SET_ASSET_ORIGIN}M7/M7_1_R_JP`, "high.webp");
    expect(url).toBe(`${LOCAL_SET_ASSET_ORIGIN}M7/M7_1_R_JP_LG.png`);
    expect(originImageType(url, "image/webp")).toBe("image/png");
    expect(originImageType(`${ASSET_ORIGIN}en/x/high.webp`, "image/webp")).toBe("image/webp");
  });
});

describe("contentTypeFor", () => {
  it("maps each allowlisted extension", () => {
    for (const file of CARD_ASSET_FILES) {
      expect(contentTypeFor(file)).toBe("image/webp");
    }
  });
});

describe("isAssetOriginUrl", () => {
  it("accepts only https URLs on tcgdex's host or in Limitless's card folder", () => {
    expect(isAssetOriginUrl(`${ASSET_ORIGIN}en/sv/sv01/081/high.webp`)).toBe(true);
    expect(isAssetOriginUrl(`${LOCAL_SET_ASSET_ORIGIN}M7/M7_1_R_JP_LG.png`)).toBe(true);
    for (const url of [
      "http://assets.tcgdex.net/en/sv/sv01/081/high.webp",
      "https://evil.example/high.webp",
      "https://assets.tcgdex.net.evil.example/x.webp",
      "https://evil.example/https://assets.tcgdex.net/x.webp",
      "https://assets.tcgdex.net:8443/x.webp",
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/other/x.png",
      `${LOCAL_SET_ASSET_ORIGIN}../other/x.png`,
      "https://other.nyc3.cdn.digitaloceanspaces.com/tpc/x.png",
      "data:image/webp;base64,AAAA",
      "/en/sv/sv01/081",
      "",
    ]) {
      expect(isAssetOriginUrl(url)).toBe(false);
    }
  });
});

describe("sniffImageType", () => {
  const bytes = (...values: (number | string)[]) =>
    new Uint8Array(
      values.flatMap((v) => (typeof v === "string" ? [...v].map((c) => c.charCodeAt(0)) : [v])),
    ).buffer;

  it("reads WebP, PNG and JPEG magic numbers", () => {
    expect(sniffImageType(bytes("RIFF", 1, 2, 3, 4, "WEBPVP8 "))).toBe("image/webp");
    expect(sniffImageType(bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("image/png");
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
  });

  it("refuses anything else, short bodies included", () => {
    for (const body of [
      bytes("<!doctype html>"),
      bytes("RIFF", 1, 2, 3, 4, "WAVE"),
      bytes("RIFF"),
      bytes(0xff, 0xd8),
      bytes(),
    ]) {
      expect(sniffImageType(body)).toBeNull();
    }
  });
});
