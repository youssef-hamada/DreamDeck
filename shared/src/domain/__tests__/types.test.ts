import { describe, it, expect } from "vitest";
import type { Schedule, User } from "../types.js";

describe("domain types", () => {
  it("accepts a valid sample schedule", () => {
    const users: User[] = [
      {
        id: "u1",
        name: "Ada",
        email: "ada@example.com",
        tz: "America/New_York",
      },
      {
        id: "u2",
        name: "Grace",
        email: "grace@example.com",
        tz: "Europe/London",
      },
    ];

    const schedule: Schedule = {
      id: "s1",
      name: "Platform On-Call",
      layers: [
        {
          id: "l1",
          strategy: "weekly",
          memberIds: [users[0].id, users[1].id],
          handoffIso: "2024-01-01T14:00:00.000Z",
          tz: "America/New_York",
        },
      ],
    };

    expect(schedule.layers).toHaveLength(1);
    expect(schedule.layers[0].memberIds).toContain("u1");
  });
});
