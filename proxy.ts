import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { OD_COOKIE, odFromParams } from "@/lib/feedback-format";

// Katalog, detail prohlídky, profil průvodce , stránka O tomto demu a stav rezervace bez účtu (/r/…) jsou veřejné (i s podstránkami);
// rezervace, správa nabídek a admin chtějí přihlášení. Webhook Neon Auth je ověřený podpisem.
// Zpětná vazba (/api/feedback) jde poslat i bez přihlášení.
// Osobní odkaz ?od=jmeno se uloží do cookie a přidá se ke zpětné vazbě toho člověka.
export default async function proxy(request: NextRequest) {
  const response = await auth().middleware({
    loginUrl: "/auth/sign-in",
    publicRoutes: ["/", "/tours", "/guides", "/o-demu", "/r", "/api/health", "/api/neon-auth-webhook", "/api/feedback"],
  })(request);
  const od = odFromParams(request.nextUrl.searchParams);
  if (od) response.cookies.set(OD_COOKIE, od, { maxAge: 60 * 60 * 24 * 90, sameSite: "lax", path: "/" });
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt)$).*)"],
};
