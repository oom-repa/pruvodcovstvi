/**
 * Demo účty pro zájemce, jeden pro každou roli: `demo1` turista, `demo2` průvodce, `demo3` provozovatel,
 * heslo vždy `demo`. Původní `demo` je alias provozovatele (zpětná kompatibilita, na stránce se neukazuje).
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před přihlášením
 * přeloží jméno a `demo` na technický e-mail demo účtu a skutečné heslo z env `DEMO_PASSWORD`.
 * Účty i ukázková data zakládá automaticky build a pojistně první demo přihlášení (lib/demo-users.mjs).
 *
 * Demo data = účty s e-mailem v doméně `DEMO_DOMAIN` (seed.sql). Demo provozovatel smí měnit jen je.
 */
export const DEMO_PASSWORD_INPUT = "demo";
export const DEMO_DOMAIN = "@pruvodcovstvi-demo.cz";

export type DemoRole = "tourist" | "guide" | "admin";

export const DEMO_ACCOUNTS: { login: string; email: string; role: DemoRole }[] = [
  { login: "demo1", email: "demo@pruvodcovstvi-demo.cz", role: "tourist" },
  { login: "demo2", email: "lucie@pruvodcovstvi-demo.cz", role: "guide" },
  { login: "demo3", email: "admin@pruvodcovstvi-demo.cz", role: "admin" },
];

/** Skrytá jména (aliasy), která se na stránce neukazují. */
const DEMO_ALIASES: Record<string, string> = { demo: "demo3" };

/** E-mail demo turisty (seed: Dana Demová). */
export const DEMO_EMAIL = DEMO_ACCOUNTS[0].email;

/** E-mail demo provozovatele; admin je natvrdo v kódu (lib/auth.ts), ne přes ADMIN_EMAILS. */
export const DEMO_ADMIN_EMAIL = DEMO_ACCOUNTS.find((a) => a.role === "admin")!.email;

/** Patří e-mail k ukázkovým (seed) účtům? */
export function isDemoEmail(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase().endsWith(DEMO_DOMAIN);
}

/** Demo účet podle přihlašovacího jména (`demo1`…, alias `demo`), jinak undefined. */
export function findDemoAccount(login: string) {
  const name = login.trim().toLowerCase();
  const resolved = DEMO_ALIASES[name] ?? name;
  return DEMO_ACCOUNTS.find((a) => a.login === resolved);
}

/** Demo jméno + `demo` → e-mail a heslo demo účtu z env `DEMO_PASSWORD`; jinak (i bez hesla v env) beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  env: Record<string, string | undefined>,
): { email: string; password: string } {
  const account = findDemoAccount(email);
  if (account && env.DEMO_PASSWORD && password === DEMO_PASSWORD_INPUT) {
    return { email: account.email, password: env.DEMO_PASSWORD };
  }
  return { email, password };
}
