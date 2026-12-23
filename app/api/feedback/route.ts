import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveFeedback } from "@/lib/feedback";
import { clean, FEEDBACK_KINDS, QUESTIONS, type FeedbackKind, type QuestionKey } from "@/lib/feedback-format";
import { takeFeedbackSlot } from "@/lib/feedback-limit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Zpětná vazba z panelu, z otázek a poptávka chybějícího termínu. Veřejné, ukládá server. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const kind = String(body.kind) as FeedbackKind;
  if (!(kind in FEEDBACK_KINDS)) return NextResponse.json({ error: "Neznámý typ" }, { status: 400 });
  const rating = body.rating === "nahoru" || body.rating === "dolu" ? body.rating : null;
  const message = clean(body.message);
  if (!message && !rating) return NextResponse.json({ error: "Prázdná zpětná vazba" }, { status: 400 });

  // Znění otázek dává kód, z prohlížeče přichází jen klíč.
  const questionKey = String(body.question) as QuestionKey;
  const question =
    kind === "poptavka" ? QUESTIONS.missingSlot : kind === "otazka" && questionKey in QUESTIONS ? QUESTIONS[questionKey] : null;
  const tourId = typeof body.tourId === "string" && UUID.test(body.tourId) ? body.tourId : null;

  const user = await currentUser().catch(() => null);
  const limited = await takeFeedbackSlot(db(), request.headers, user?.id);
  if (limited) return NextResponse.json({ ok: false, error: limited }, { status: 429 });

  await saveFeedback({
    kind,
    question,
    rating,
    message,
    who: clean(body.who, 120),
    tourId,
    pageUrl: clean(body.pageUrl, 500),
    userAgent: clean(request.headers.get("user-agent"), 300),
    viewport: clean(body.viewport, 40),
    lastError: clean(body.lastError, 1000),
  });

  return NextResponse.json({ ok: true });
}
