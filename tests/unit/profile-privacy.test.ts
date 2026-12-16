import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/auth/sign-up/route";
import { POST as checkSession } from "@/app/api/auth/session/route";
import { signSessionToken } from "@/lib/auth/session";
import { getOptionalServerUser } from "@/lib/auth/squad-auth";

const { set, get } = vi.hoisted(() => ({ set: vi.fn(), get: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: () => ({ get, set: vi.fn() }),
}));
vi.mock("@/lib/firebase/admin", () => ({
  isFirebaseAdminConfigured: () => true,
  getAdminDb: () => ({
    collection: (name: string) => ({
      doc: () => ({ name, get: () => ({ exists: false, data: () => undefined }), set }),
    }),
    runTransaction: (run: (tx: unknown) => unknown) => run({ get: () => ({ exists: false }), set }),
  }),
}));

it("creates an opted-out profile on sign-up", async () => {
  const response = await POST(new Request("https://example.org", {
    method: "POST", body: JSON.stringify({ email: "student@example.org", displayName: "Student", password: "example-password" }),
  }));
  expect(response.status).toBe(201);
  expect(set).toHaveBeenCalledWith(expect.objectContaining({ name: "profiles" }),
    expect.objectContaining({ peer_explainer_opt_in: false }));
});

it("creates an opted-out missing profile for a signed session", async () => {
  set.mockClear();
  get.mockReturnValueOnce({ value: signSessionToken({ uid: "student", email: "student@example.org", displayName: "Student" }) });
  expect(await getOptionalServerUser()).toMatchObject({ id: "student" });
  expect(set).toHaveBeenCalledWith(expect.objectContaining({ peer_explainer_opt_in: false }));
});

it("rejects an invalid session cookie", async () => {
  get.mockReturnValueOnce({ value: "invalid" });
  expect((await checkSession()).status).toBe(401);
});
