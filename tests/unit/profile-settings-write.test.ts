import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { writeOwnProfileSettings } from "@/services/profile-settings";

const USER_ID = "11111111-1111-4111-8111-111111111111";

function clientWithExistingRow(existing: boolean) {
  const updatePayloads: unknown[] = [];
  const insertPayloads: unknown[] = [];

  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: existing ? { user_id: USER_ID } : null,
            error: null,
          }),
        }),
      }),
      update: (payload: unknown) => {
        updatePayloads.push(payload);
        return {
          eq: () => ({
            select: async () => ({ data: [{ user_id: USER_ID }], error: null }),
          }),
        };
      },
      insert: async (payload: unknown) => {
        insertPayloads.push(payload);
        return { error: null };
      },
      upsert: () => {
        throw new Error("upsert must not be used");
      },
    }),
  };

  return { client, updatePayloads, insertPayloads };
}

describe("writeOwnProfileSettings", () => {
  it("updates an existing row without writing user_id", async () => {
    const { client, updatePayloads, insertPayloads } = clientWithExistingRow(true);
    const input = {
      handle: "sadanand-konapur",
      public_profile: false,
      show_about: true,
      show_skills: true,
      show_projects: true,
      show_evidence: true,
    };

    const result = await writeOwnProfileSettings(client as never, USER_ID, input);

    expect(result.error).toBeNull();
    expect(insertPayloads).toHaveLength(0);
    expect(updatePayloads).toEqual([input]);
    expect(updatePayloads[0]).not.toHaveProperty("user_id");
  });

  it("inserts a row when the user has no settings yet", async () => {
    const { client, updatePayloads, insertPayloads } = clientWithExistingRow(false);

    const result = await writeOwnProfileSettings(client as never, USER_ID, {
      handle: "sadanand-konapur",
    });

    expect(result.error).toBeNull();
    expect(updatePayloads).toHaveLength(0);
    expect(insertPayloads).toEqual([{ handle: "sadanand-konapur", user_id: USER_ID }]);
  });
});
