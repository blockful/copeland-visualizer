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

  it("breaks Copeland-score ties by average support, reordering past ballot order", () => {
    // A beats B and C outright; B and C tie head-to-head, so both sit at 0.5
    // Copeland points. C draws more total support than B across its matchups,
    // so the average-support tiebreak ranks C above B — even though B is listed
    // first — and the two receive distinct ranks.
    const result = computeCopelandResult(
      ["A", "B", "C"],
      [
        vote("1", [1, 2, 3], 10),
        vote("2", [1, 3, 2], 10),
        vote("3", [3, 1], 5),
        vote("4", [2, 1], 2)
      ],
      null
    );

    expect(result.choices.map((choice) => choice.copelandPoints)).toEqual([2, 0.5, 0.5]);
    expect(result.rankedChoices.map((choice) => choice.name)).toEqual(["A", "C", "B"]);
    expect(result.rankedChoices.map((choice) => choice.rank)).toEqual([1, 2, 3]);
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
