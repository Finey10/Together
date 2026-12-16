import { expect, it, vi } from "vitest";
import { handleApiError } from "@/lib/api/http";
import { resolveActionProposal } from "@/services/proposals/proposal-service";

const { get, update } = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDb: () => ({
    collection: () => ({ doc: vi.fn(), add: vi.fn(), where: () => ({ limit: vi.fn() }) }),
    runTransaction: (run: (tx: unknown) => unknown) => run({ get, update }),
  }),
}));

const proposal = { squad_id: "s", created_by: "author", approval_status: "pending" };
const params = {
  squadId: "s", proposalId: "p", userId: "reviewer", userDisplayName: "Reviewer",
  decision: "approved" as const,
};

it.each([
  ["author", "pending", 403, "approved"],
  ["author", "pending", 403, "rejected"],
  ["reviewer", "approved", 409, "approved"],
  ["reviewer", "missing", 404, "approved"],
] as const)("maps proposal failures for %s in state %s", async (userId, status, code, decision) => {
  update.mockClear();
  get.mockResolvedValueOnce({
    exists: status !== "missing", data: () => ({ ...proposal, approval_status: status }),
  });
  if (userId === "author") get.mockResolvedValueOnce({ size: 2 });
  const response = await resolveActionProposal({ ...params, userId, decision }).then(
    () => { throw new Error("Expected a proposal error"); }, handleApiError
  );
  expect(response.status).toBe(code);
  expect(update).not.toHaveBeenCalled();
});

it("records another member's approval", async () => {
  get.mockResolvedValueOnce({ exists: true, data: () => proposal });
  await expect(resolveActionProposal(params)).resolves.toMatchObject({ approved_by: "reviewer" });
});

it("logs unknown errors only on the server", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const error = new Error("private database details");
    const response = handleApiError(error);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "An unexpected error occurred." });
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  } finally {
    log.mockRestore();
  }
});

it("allows the sole member to approve their own proposal", async () => {
  get.mockResolvedValueOnce({ exists: true, data: () => proposal })
    .mockResolvedValueOnce({ size: 1, docs: [{ data: () => ({ user_id: "author" }) }] });
  await expect(resolveActionProposal({ ...params, userId: "author" }))
    .resolves.toMatchObject({ approved_by: "author" });
});
