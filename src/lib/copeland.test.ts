import { describe, expect, it } from "vitest";
import { computeCopelandResult } from "./copeland";
import type { SnapshotVote } from "../types";

function vote(id: string, choice: number[], vp: number): SnapshotVote {
  return {
    id,
    voter: `0x${id.padStart(40, "0")}`,
    choice,
    vp,
    vp_by_strategy: [vp]
  };
}

describe("computeCopelandResult", () => {
  it("scores wins and ties from ranked Snapshot choices", () => {
    const result = computeCopelandResult(
      ["A", "B", "C"],
      [vote("1", [1, 2, 3], 3), vote("2", [2, 1, 3], 2), vote("3", [3, 2, 1], 1)],
      null
    );

    expect(result.validVotes).toHaveLength(3);
    expect(result.totalVotingPower).toBe(6);
    expect(result.choices[0].copelandPoints).toBe(1.5);
    expect(result.choices[1].copelandPoints).toBe(1.5);
    expect(result.choices[2].copelandPoints).toBe(0);
    expect(result.choices[0].normalizedScore).toBe(3);
    expect(result.choices[1].normalizedScore).toBe(3);
    expect(result.choices[2].normalizedScore).toBe(0);
  });

  it("keeps equal Copeland scores tied, ignoring pairwise margins", () => {
    // Condorcet cycle: A beats B by 30, B beats C by 20, C beats A by 10.
    // Every candidate has a 1-1 pairwise record, so their Copeland scores are
    // equal. Formal Copeland does not use margins to separate them: all three
    // share rank 1, and the margins must not reorder them.
    const result = computeCopelandResult(
      ["A", "B", "C"],
      [vote("1", [1, 2, 3], 25), vote("2", [2, 3, 1], 15), vote("3", [3, 1, 2], 20)],
      null
    );

    expect(result.choices.map((choice) => choice.copelandPoints)).toEqual([1, 1, 1]);
    expect(result.rankedChoices.map((choice) => choice.rank)).toEqual([1, 1, 1]);
    expect(result.rankedChoices.map((choice) => choice.name)).toEqual(["A", "B", "C"]);
  });

  it("shares a rank among tied choices while ranking a clear winner first", () => {
    // A beats B and C; B and C tie head-to-head. Copeland: A first, B and C
    // tied for second. Standard competition ranking gives 1, 2, 2.
    const result = computeCopelandResult(
      ["A", "B", "C"],
      [vote("1", [1, 2, 3], 10), vote("2", [1, 3, 2], 10)],
      null
    );

    expect(result.rankedChoices.map((choice) => choice.name)).toEqual(["A", "B", "C"]);
    expect(result.rankedChoices.map((choice) => choice.rank)).toEqual([1, 2, 2]);
  });

  it("ignores invalid votes and only compares ranked pairs", () => {
    const result = computeCopelandResult(
      ["A", "B", "C"],
      [
        vote("1", [1, 2], 10),
        vote("2", [2, 2], 20),
        { ...vote("3", [3, 4], 30), choice: [3, 4] }
      ],
      null
    );

    expect(result.validVotes).toHaveLength(1);
    expect(result.invalidVotes).toHaveLength(2);
    expect(result.matches.find((match) => match.id === "0-1")?.supportA).toBe(10);
    expect(result.matches.find((match) => match.id === "0-2")?.total).toBe(0);
  });
});
