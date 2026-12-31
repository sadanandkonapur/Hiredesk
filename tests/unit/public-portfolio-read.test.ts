import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPublicPortfolioByHandle } from "@/services/portfolio";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({ rpc }),
}));

afterEach(() => vi.restoreAllMocks());

describe("public portfolio", () => {
  it("does not query a reserved handle", async () => {
    expect(await loadPublicPortfolioByHandle("admin")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns null for a successful lookup without a public profile", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await loadPublicPortfolioByHandle(" Test-User ")).toBeNull();
    expect(rpc).toHaveBeenCalledWith("get_public_portfolio", { p_handle: "test-user" });
  });

  it("returns the published profile", async () => {
    const data = { handle: "test-user" };
    rpc.mockResolvedValueOnce({ data, error: null });
    expect(await loadPublicPortfolioByHandle("test-user")).toEqual(data);
  });

  it.each(["database", "network"])("distinguishes a %s failure from a missing profile", async (kind) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    if (kind === "database") {
      rpc.mockResolvedValueOnce({ error: { code: "PGRST202", message: "private details" } });
    } else {
      rpc.mockRejectedValueOnce(new Error("private details"));
    }
    await expect(loadPublicPortfolioByHandle("test-user")).rejects.toThrow("Portfolio temporarily unavailable");
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/private details|test-user/);
  });
});
