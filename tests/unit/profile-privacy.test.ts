import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/auth/sign-up/route";
import { getOptionalServerUser } from "@/lib/auth/squad-auth";

const txSet = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({
  cookies: () => ({ get: () => ({ value: "valid-session-token" }), set: vi.fn() }),
}));
vi.mock("@/lib/auth/session", () => ({
  SESSION_COOKIE_NAME: "__session",
  signSessionToken: () => "signed-token",
  verifySessionToken: () => ({
    uid: "student",
    email: "student@example.com",
    displayName: "Student",
  }),
}));
vi.mock("@/lib/firebase/admin", () => ({
  isFirebaseAdminConfigured: () => true,
  getAdminDb: () => ({
    runTransaction: async (fn: (tx: { get: () => Promise<{ exists: boolean }>; set: typeof txSet }) => Promise<boolean>) =>
      fn({
        get: async () => ({ exists: false }),
        set: txSet,
      }),
    collection: () => ({
      doc: () => ({ get: async () => ({ exists: false, data: () => undefined }) }),
    }),
  }),
}));

it("creates an opted-out profile on sign-up", async () => {
  const response = await POST(
    new Request("https://example.org/api/auth/sign-up", {
      method: "POST",
      body: JSON.stringify({
        displayName: "Student",
        email: "student@example.com",
        password: "password123",
      }),
    })
  );
  expect(response.status).toBe(201);
  expect(txSet).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ peer_explainer_opt_in: false })
  );
});

it("resolves server user from signed session cookie", async () => {
  expect(await getOptionalServerUser()).toMatchObject({
    id: "student",
    displayName: "Student",
  });
});
