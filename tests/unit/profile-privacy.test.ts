import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/auth/session/route";
import { getOptionalServerUser } from "@/lib/auth/squad-auth";

const set = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({
  cookies: () => ({ get: () => undefined, set: vi.fn() }),
  headers: () => ({ get: () => "Bearer test-id-token" }),
}));
vi.mock("@/lib/firebase/admin", () => ({
  isFirebaseAdminConfigured: () => true,
  getAdminAuth: () => ({
    verifyIdToken: () => ({ uid: "student" }),
    createSessionCookie: () => "session",
  }),
  getAdminDb: () => ({
    collection: () => ({
      doc: () => ({ get: () => ({ exists: false, data: () => undefined }), set }),
    }),
  }),
}));

it("creates an opted-out profile on session creation", async () => {
  const response = await POST(new Request("https://example.org", {
    method: "POST", body: JSON.stringify({ idToken: "test-id-token" }),
  }));
  expect(response.status).toBe(200);
  expect(set).toHaveBeenCalledWith(expect.objectContaining({ peer_explainer_opt_in: false }));
});

it("creates an opted-out profile during bearer authentication", async () => {
  set.mockClear();
  expect(await getOptionalServerUser()).toMatchObject({ id: "student" });
  expect(set).toHaveBeenCalledWith(expect.objectContaining({ peer_explainer_opt_in: false }));
});
