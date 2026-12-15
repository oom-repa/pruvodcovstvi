// Automatické založení demo účtů přímo ve schématu neon_auth (Neon Auth = Managed Better Auth).
// Volá ho build (scripts/seed.mjs, po migracích) a pojistně první demo přihlášení (app/api/auth).
// Čistý JS (.mjs), aby šel spustit i z node skriptu při buildu bez překladu TypeScriptu.
//
// Proč přímý zápis a ne sign-up endpoint: nepotřebuje Origin z trusted domains ani běžící appku,
// obejde blokující webhook user.before_create i ALLOWED_EMAILS a rovnou nastaví ověřený e-mail.
// Heslo je ve formátu Better Auth (scrypt N=16384, r=16, p=1, dkLen=64, salt = 16 náhodných bajtů
// jako hex řetězec, heslo NFKC): "<32 hex salt>:<128 hex klíč>" (@better-auth/utils/password).
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import pg from "pg";

/** Všechny účty, na které odkazují ukázková data (lib/demo-seed.mjs). Přihlásit se dá jen do těch z DEMO_ACCOUNTS (lib/demo-account.ts). */
export const DEMO_USERS = [
  { email: "demo@pruvodcovstvi-demo.cz", name: "Dana Demová" },
  { email: "lucie@pruvodcovstvi-demo.cz", name: "Lucie Příkladná" },
  { email: "admin@pruvodcovstvi-demo.cz", name: "Admin Ukázkový" },
  { email: "petra@pruvodcovstvi-demo.cz", name: "Petra Smyšlená" },
  { email: "karel@pruvodcovstvi-demo.cz", name: "Karel Vymyšlený" },
];

const SCRYPT = { N: 16384, r: 16, p: 1, dkLen: 64 };

/** @param {string} password @param {string} salt @returns {Promise<Buffer>} */
function scryptKey(password, salt) {
  return new Promise((resolve, reject) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      SCRYPT.dkLen,
      { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 128 * SCRYPT.N * SCRYPT.r * 2 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}

/** Hash hesla ve formátu Better Auth. @param {string} password */
export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await scryptKey(password, salt)).toString("hex")}`;
}

/** Odpovídá heslo hashi ve formátu Better Auth? @param {string | null | undefined} hash @param {string} password */
export async function verifyPassword(hash, password) {
  const [salt, key] = (hash ?? "").split(":");
  if (!salt || !key) return false;
  const actual = Buffer.from((await scryptKey(password, salt)).toString("hex"));
  const expected = Buffer.from(key);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Idempotentně založí demo uživatele s ověřeným e-mailem a heslem `password` (credential účet).
 * Existující účet nechá, jen mu nastaví ověřený e-mail a srovná heslo, pokud neodpovídá.
 * @param {pg.ClientBase} client
 * @param {string} password
 * @returns {Promise<string[]>} e-maily, u kterých se něco změnilo
 */
export async function ensureDemoUsers(client, password) {
  if (!password) throw new Error("Chybí DEMO_PASSWORD");
  const changed = [];
  await client.query("BEGIN");
  try {
    await client.query("SELECT pg_advisory_xact_lock(727273)"); // build a první přihlášení najednou
    for (const { email, name } of DEMO_USERS) {
      let { rows } = await client.query(`SELECT id FROM neon_auth."user" WHERE lower(email) = $1`, [email]);
      let userId = rows[0]?.id;
      if (!userId) {
        ({ rows } = await client.query(
          `INSERT INTO neon_auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
           VALUES (gen_random_uuid(), $1, $2, true, now(), now()) RETURNING id`,
          [name, email],
        ));
        userId = rows[0].id;
        changed.push(email);
      } else {
        const res = await client.query(
          `UPDATE neon_auth."user" SET "emailVerified" = true, "updatedAt" = now() WHERE id = $1 AND NOT "emailVerified"`,
          [userId],
        );
        if (res.rowCount) changed.push(email);
      }

      ({ rows } = await client.query(
        `SELECT id, password FROM neon_auth.account WHERE "userId" = $1 AND "providerId" = 'credential'`,
        [userId],
      ));
      if (!rows[0]) {
        await client.query(
          `INSERT INTO neon_auth.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
           VALUES (gen_random_uuid(), $1, 'credential', $1, $2, now(), now())`,
          [userId, await hashPassword(password)],
        );
        changed.push(email);
      } else if (!(await verifyPassword(rows[0].password, password))) {
        await client.query(`UPDATE neon_auth.account SET password = $2, "updatedAt" = now() WHERE id = $1`, [
          rows[0].id,
          await hashPassword(password),
        ]);
        changed.push(email);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
  return [...new Set(changed)];
}

/** Pojistka za běhu: demo účty se ověří/založí nejvýš jednou za život instance. */
let ensured;

/** @param {string | undefined} databaseUrl @param {string | undefined} password @returns {Promise<string[]>} */
export function ensureDemoUsersOnce(databaseUrl, password) {
  ensured ??= (async () => {
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
      return await ensureDemoUsers(client, password ?? "");
    } finally {
      await client.end();
    }
  })().catch((error) => {
    ensured = undefined; // příště zkusit znovu
    throw error;
  });
  return ensured;
}
