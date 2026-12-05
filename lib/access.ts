import { eq } from "drizzle-orm";
import { currentUser, isAdmin, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { guides, profiles } from "@/lib/schema";

// Profil vzniká sám při první návštěvě přihlášeného uživatele (jméno a e-mail z registrace).
// Každý je turista; průvodcem se stane vyplněním profilu průvodce (do schválení adminem neveřejný).
// Admin = e-mail v env ADMIN_EMAILS (isAdmin/requireAdmin v lib/auth.ts).

async function ensureProfile(user: { id: string; name: string; email: string }) {
  const [profile] = await db().select().from(profiles).where(eq(profiles.userId, user.id));
  if (profile) return profile;
  const [created] = await db()
    .insert(profiles)
    .values({ userId: user.id, name: user.name || user.email, email: user.email })
    .onConflictDoNothing()
    .returning();
  return created ?? (await db().select().from(profiles).where(eq(profiles.userId, user.id)))[0];
}

// Admina určuje env ADMIN_EMAILS, ne sloupec profiles.is_admin (ten se už nepoužívá).
async function profileOf(user: { id: string; name: string; email: string }) {
  return { ...(await ensureProfile(user)), isAdmin: isAdmin(user) };
}

/** Přihlášený uživatel s profilem, nebo null. */
export async function currentProfile() {
  const user = await currentUser();
  return user ? profileOf(user) : null;
}

/** Přihlášený uživatel s profilem; jinak vyhodí chybu (pro server actions). */
export async function requireProfile() {
  return profileOf(await requireUser());
}

/** Profil průvodce přihlášeného uživatele (nebo null, když průvodcem není). */
export async function getOwnGuide(userId: string) {
  const [guide] = await db().select().from(guides).where(eq(guides.userId, userId));
  return guide ?? null;
}

export async function requireGuide() {
  const profile = await requireProfile();
  const guide = await getOwnGuide(profile.userId);
  if (!guide) throw new Error("Not a guide");
  return { profile, guide };
}
