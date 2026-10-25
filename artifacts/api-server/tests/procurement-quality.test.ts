import { describe, it, expect } from "vitest";
import { evaluateProcurementQuality } from "../src/lib/procurement-quality";

describe("Procurement quality", () => {
  it("should score complete procurement as 100", () => {
    const result = evaluateProcurementQuality({
      title: "Поставка офисной мебели",
      buyer: "ООО Тест",
      price: 500000,
      deadline: "2026-12-01",
      sourceUrl: "https://example.com/tender/123",
    });

    expect(result.score).toBe(100);
    expect(result.level).toBe("high");
    expect(result.issues).toHaveLength(0);
  });

  it("should detect missing fields", () => {
    const result = evaluateProcurementQuality({
      title: "Поставка мебели",
    });

    expect(result.score).toBe(20);
    expect(result.level).toBe("low");
    expect(result.issues).toHaveLength(4);
  });
});