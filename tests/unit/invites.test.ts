import { afterEach, expect, it, vi } from "vitest";
import { POST as join } from "@/app/api/squads/join/route";
import { POST as rotate } from "@/app/api/squads/[squadId]/invite/rotate/route";
import { createSquadForUser } from "@/services/squads/squad-service";

const tx = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn(), set: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDb: () => ({
    collection: () => ({
      doc: (id = "s") => ({ id }),
      add: vi.fn(), where: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
    }),
    runTransaction: (run: (transaction: unknown) => unknown) => run(tx),
  }),
}));
vi.mock("@/lib/auth/squad-auth", () => ({
  requireApiUser: () => ({ id: "user", displayName: "Student" }),
  requireApiSquadMember: () => ({ user: { id: "user" } }),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

const request = (inviteCode = "TG-ABCDEF") =>
  new Request("https://example.org", { method: "POST", body: JSON.stringify({ inviteCode }) });
const context = { params: Promise.resolve({ squadId: "s" }) };

it("creates and rotates seven-day invites for the owner", async () => {
  vi.useFakeTimers({ now: 0 });
  const squad = await createSquadForUser({
    userId: "user", displayName: "Student", name: "Study", subject: "Math", description: "",
  });
  expect(squad.invite_code_expires_at).toBe("1970-01-08T00:00:00.000Z");
  tx.get.mockResolvedValueOnce({ data: () => squad });
  vi.advanceTimersByTime(86_400_000);
  const response = await rotate(request(), context);
  expect(response.status).toBe(200);
  const invite = await response.json();
  expect(invite.invite_code).not.toBe(squad.invite_code);
  expect(invite.invite_code_expires_at).toBe("1970-01-09T00:00:00.000Z");
  expect(tx.update).toHaveBeenCalledWith({ id: "s" }, invite);
});

it("denies rotation by a non-owner", async () => {
  tx.get.mockResolvedValueOnce({ data: () => ({ owner_id: "owner" }) });
  expect((await rotate(request(), context)).status).toBe(403);
  expect(tx.update).not.toHaveBeenCalled();
});

it("returns identical failures for malformed, unknown, expired and legacy codes", async () => {
  const expired = new Date().toISOString();
  for (const docs of [[], [expired], [undefined], ["bad date"]]) {
    tx.get.mockResolvedValueOnce({
      docs: docs.map(invite_code_expires_at => ({ data: () => ({ invite_code_expires_at }) })),
    });
  }
  for (const code of ["x", "unknown", "expired", "legacy", "invalid"]) {
    const response = await join(request(code));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Invalid or expired invite code." });
  }
  expect(tx.set).not.toHaveBeenCalled();
});

it("accepts a current invite and writes membership", async () => {
  tx.get.mockResolvedValueOnce({ docs: [{ id: "s", data: () => ({
    name: "Study", invite_code_expires_at: new Date(Date.now() + 60_000).toISOString(),
  }) }] }).mockResolvedValueOnce({ exists: false });
  expect((await join(request())).status).toBe(200);
  expect(tx.set).toHaveBeenCalledWith({ id: "s_user" }, expect.objectContaining({ user_id: "user" }));
});
