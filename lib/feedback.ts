import { and, desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import { currentProfile } from "./access";
import { db } from "./db";
import { DEMO_EMAIL } from "./demo-account";
import { issueBody, issueTitle, OD_COOKIE, type FeedbackRecord } from "./feedback-format";
import { feedback } from "./schema";
import { GITHUB_TIMEOUT_MS } from "./feedback-limit";

const APP = "pruvodcovstvi";

/** Verze appky = commit (Vercel ho dává do env), jinak „dev“. */
export function appVersion() {
  return process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || process.env.APP_VERSION || "dev";
}

/**
 * Uloží zpětnou vazbu do DB a založí issue v soukromém repu se zpětnou vazbou.
 * Kontext ze serveru (účet, role, verze, jazyk, ?od=) doplní sám.
 */
export async function saveFeedback(input: FeedbackRecord) {
  const [jar, profile, locale] = await Promise.all([cookies(), currentProfile().catch(() => null), getLocale()]);
  const role = !profile
    ? "nepřihlášený"
    : profile.email === DEMO_EMAIL
      ? `demo (${profile.role})`
      : profile.isAdmin
        ? "admin"
        : profile.role === "guide"
          ? "průvodce"
          : "turista";
  const record: FeedbackRecord = {
    ...input,
    od: jar.get(OD_COOKIE)?.value || null,
    locale,
    appVersion: appVersion(),
    account: profile?.email ?? null,
    role,
  };

  const [row] = await db().insert(feedback).values(record).returning({ id: feedback.id });

  // GitHub je bonus: když selže nebo chybí token, zůstane záznam v DB.
  try {
    const url = await createIssue(record);
    if (url) await db().update(feedback).set({ githubIssueUrl: url }).where(eq(feedback.id, row.id));
  } catch (error) {
    console.error("Zpětná vazba: issue se nepodařilo založit", error);
  }
}

async function createIssue(record: FeedbackRecord): Promise<string | null> {
  const token = process.env.FEEDBACK_GITHUB_TOKEN;
  if (!token) return null;
  const repo = process.env.FEEDBACK_GITHUB_REPO || "oom-repa/zpetna-vazba";

  const post = (labels: string[]) =>
    fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": APP,
      },
      body: JSON.stringify({ title: issueTitle(APP, record), body: issueBody(record), labels }),
    });

  let res = await post([APP]);
  if (res.status === 422) res = await post([]); // štítek nejde založit → aspoň issue bez něj
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { html_url: string }).html_url;
}

/** Poslední zpětná vazba pro admina. */
export async function getRecentFeedback(limit = 50) {
  return db().select().from(feedback).orderBy(desc(feedback.createdAt)).limit(limit);
}

/** Poptávky chybějících termínů k prohlídce (pro průvodce na stránce úprav). */
export async function getSlotRequests(tourId: string) {
  return db()
    .select({ id: feedback.id, message: feedback.message, createdAt: feedback.createdAt })
    .from(feedback)
    .where(and(eq(feedback.tourId, tourId), eq(feedback.kind, "poptavka")))
    .orderBy(desc(feedback.createdAt))
    .limit(20);
}
