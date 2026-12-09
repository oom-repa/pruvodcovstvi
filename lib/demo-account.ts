/**
 * Demo účty pro zájemce, jeden pro každou roli. Přihlášení jménem (např. `demo-turista`) a heslem `demo`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před přihlášením
 * přeloží jméno a `demo` na e-mail demo účtu a jeho skutečné heslo. Hesla jsou jen v env:
 * `passwordEnv` daného účtu, jinak společné `DEMO_PASSWORD`.
 *
 * Demo data = účty s e-mailem v doméně `DEMO_DOMAIN` (seed.sql). Demo provozovatel smí měnit jen je.
 */
export const DEMO_PASSWORD_INPUT = "demo";
export const DEMO_DOMAIN = "@pruvodcovstvi-demo.cz";

export type DemoRole = "tourist" | "guide" | "admin";

export const DEMO_ACCOUNTS: { login: string; email: string; role: DemoRole; passwordEnv: string }[] = [
  { login: "demo-turista", email: "demo@pruvodcovstvi-demo.cz", role: "tourist", passwordEnv: "DEMO_PASSWORD_TURISTA" },
  { login: "demo-pruvodce", email: "lucie@pruvodcovstvi-demo.cz", role: "guide", passwordEnv: "DEMO_PASSWORD_PRUVODCE" },
  { login: "demo", email: "admin@pruvodcovstvi-demo.cz", role: "admin", passwordEnv: "DEMO_PASSWORD_ADMIN" },
];

/** E-mail demo turisty (seed: Dana Demová). */
export const DEMO_EMAIL = DEMO_ACCOUNTS[0].email;

/** Patří e-mail k ukázkovým (seed) účtům? */
export function isDemoEmail(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase().endsWith(DEMO_DOMAIN);
}

/** Demo jméno + `demo` → e-mail a heslo demo účtu z env; jinak (i bez hesla v env) beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  env: Record<string, string | undefined>,
): { email: string; password: string } {
  const account = DEMO_ACCOUNTS.find((a) => a.login === email.trim().toLowerCase());
  const demoPassword = account && (env[account.passwordEnv] || env.DEMO_PASSWORD);
  if (account && demoPassword && password === DEMO_PASSWORD_INPUT) {
    return { email: account.email, password: demoPassword };
  }
  return { email, password };
}
