import { describe, expect, it } from "vitest";
import { formatPrice, pricePerM2 } from "@/lib/format";

describe("formát cen", () => {
  it("prodej, nájem a cena na dotaz", () => {
    expect(formatPrice(7450000, null, "sale")).toBe("7\u00a0450\u00a0000\u00a0Kč");
    expect(formatPrice(18000, null, "rent")).toBe("18\u00a0000\u00a0Kč/měsíc");
    expect(formatPrice(null, null, "sale")).toBe("Cena na dotaz");
  });
  it("cena za m²", () => {
    expect(pricePerM2(6000000, 60)).toBe("100\u00a0000\u00a0Kč/m²");
    expect(pricePerM2(6000000, null)).toBeNull();
  });
});
