import { describe, expect, it } from "vitest";
import { summarizeAwareness } from "./db";

type SnapshotInput = Parameters<typeof summarizeAwareness>[0];

function snapshot(overrides: Partial<SnapshotInput> = {}): SnapshotInput {
  return {
    groups: [],
    participants: [{ id: 1, active: true }],
    memberships: [],
    campaigns: [{ id: 7 }],
    assignments: [{ id: 10, campaignId: 7, participantId: 1 }],
    events: [],
    ...overrides,
  } as SnapshotInput;
}

describe("summarizeAwareness", () => {
  it("counts each anonymous participant response once even if an event is repeated", () => {
    const result = summarizeAwareness(snapshot({
      events: [
        { assignmentId: 10, campaignId: 7, type: "opened" },
        { assignmentId: 10, campaignId: 7, type: "clicked" },
        { assignmentId: 10, campaignId: 7, type: "clicked" },
        { assignmentId: 10, campaignId: 7, type: "reported" },
      ],
    }) as SnapshotInput);

    expect(result).toMatchObject({ totalParticipants: 1, totalAssignments: 1, clickRate: 100, reportRate: 100 });
    expect(result.campaignMetrics[0]).toMatchObject({ opened: 1, clicked: 1, reported: 1, openRate: 100, clickRate: 100, reportRate: 100 });
  });

  it("returns zero rates when no participant has been assigned", () => {
    const result = summarizeAwareness(snapshot({ assignments: [], events: [] }) as SnapshotInput);

    expect(result).toMatchObject({ totalParticipants: 1, totalAssignments: 0, clickRate: 0, reportRate: 0 });
    expect(result.campaignMetrics[0]).toMatchObject({ assigned: 0, openRate: 0, clickRate: 0, reportRate: 0 });
  });
});
