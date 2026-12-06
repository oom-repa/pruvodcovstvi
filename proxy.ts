import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Katalog, detail prohlídky a profil průvodce jsou veřejné (i s podstránkami);
// rezervace, správa nabídek a admin chtějí přihlášení. Webhook Neon Auth je ověřený podpisem.
export default function proxy(request: NextRequest) {
  return auth().middleware({
    loginUrl: "/auth/sign-in",
    publicRoutes: ["/", "/tours", "/guides", "/api/health", "/api/neon-auth-webhook"],
  })(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt)$).*)"],
};
