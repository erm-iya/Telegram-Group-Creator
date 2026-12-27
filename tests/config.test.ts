import { describe, expect, it } from "vitest";
import {
  JobConfigSchema,
  buildGroupTitle,
  computeJitteredDelay,
  parseCsvPeers,
} from "../src/config.js";
import { DEFAULT_RANDOM_WORDS, pickRandomWords } from "../src/words.js";

describe("JobConfigSchema", () => {
  it("applies sensible defaults and validates valid input", () => {
    const parsed = JobConfigSchema.parse({
      apiId: 12345,
      apiHash: "abcdef123456",
      baseName: "  Team  ",
      count: 3,
      logPeer: "@my_log",
    });
    expect(parsed.baseName).toBe("Team");
    expect(parsed.messagesPerGroup).toBe(10);
    expect(parsed.delays.betweenGroupsMs).toBe(5000);
    expect(parsed.dryRun).toBe(false);
  });

  it("rejects out-of-range group count", () => {
    expect(() =>
      JobConfigSchema.parse({
        apiId: 12345,
        apiHash: "abcdef123456",
        baseName: "Bad",
        count: 0,
        logPeer: "@log",
      }),
    ).toThrow();
  });
});

describe("helpers", () => {
  it("deduplicates comma-separated peer lists", () => {
    expect(parseCsvPeers("@alice, @bob , , @alice")).toEqual(["@alice", "@bob"]);
  });

  it("formats numbered titles and bounded jitter", () => {
    expect(buildGroupTitle(" Squad ", 2)).toBe("Squad 2");
    expect(computeJitteredDelay(1000, 500, 0.5)).toBe(1250);
    expect(computeJitteredDelay(0, 0, 1)).toBe(0);
  });

  it("keeps random word list deduplicated and typo-free", () => {
    const unique = new Set(DEFAULT_RANDOM_WORDS);
    expect(unique.size).toBe(DEFAULT_RANDOM_WORDS.length);
    expect(unique.has("انگور")).toBe(true);
    expect(unique.has("انگوز")).toBe(false);
    expect(pickRandomWords(3, ["a", "b"], () => 0.1)).toEqual(["a", "a", "a"]);
  });
});
