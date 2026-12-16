import { requireApiUser } from "@/lib/auth/squad-auth";
import { handleApiError } from "@/lib/api/http";

export { POST as DELETE } from "../sign-out/route";

// Legacy callers can check their signed session, but only sign-in/up issue cookies.
export async function POST() {
  try {
    const user = await requireApiUser();
    return Response.json({ authenticated: true, uid: user.id, displayName: user.displayName });
  } catch (error) {
    return handleApiError(error);
  }
}
