// Výchozí sada ukázkových dat (dřív seed.sql) a jejich přegenerování.
// Používá ji build (scripts/seed.mjs) i tlačítko „Přegenerovat demo data“ (app/actions.ts → regenerateDemoData).
// Čistý JS (.mjs), aby šel spustit i z node skriptu při buildu bez překladu TypeScriptu.

/** Doména technických e-mailů demo účtů; data těchto účtů jsou „demo data“ (lib/demo-account.ts). */
export const DEMO_DOMAIN = "@pruvodcovstvi-demo.cz";

/**
 * Výchozí ukázková data. Vloží se jen tehdy, když demo průvodci ještě nemají profil (idempotentní).
 * Termíny jsou relativní k dnešku (pražský čas), takže ukázka nikdy nevypadá zastarale.
 */
export const SEED_SQL = `
-- Fiktivní ukázková data (výchozí sada pro build i tlačítko „Přegenerovat demo data“): 3 schválení průvodci, 5 prohlídek s termíny, rezervace a 3 recenze.
-- Fotky jsou vlastní generované obrázky v seed/photos (nahraje je scripts/seed.mjs).
-- Spouští se automaticky při produkčním buildu (scripts/seed.mjs po migracích), idempotentně:
-- účty demo@, admin@, petra@, karel@ a lucie@pruvodcovstvi-demo.cz předtím založí lib/demo-users.mjs,
-- data se vloží jen jednou. Termíny jsou relativní k dnešku.
-- Admin (admin@…) je admin natvrdo v kódu (lib/auth.ts) nebo přes env ADMIN_EMAILS; sloupec is_admin se už nepoužívá.
-- Demo přihlášení (lib/demo-account.ts): turista.dana = demo@ (Dana Demová), pruvodce.lucie = lucie@ (Lucie Příkladná),
-- provozovatel = admin@; skryté aliasy demo = provozovatel, demo1–demo3.
DO $$
DECLARE
  demo text := (SELECT id::text FROM neon_auth."user" WHERE email = 'demo@pruvodcovstvi-demo.cz');
  adm text := (SELECT id::text FROM neon_auth."user" WHERE email = 'admin@pruvodcovstvi-demo.cz');
  petra text := (SELECT id::text FROM neon_auth."user" WHERE email = 'petra@pruvodcovstvi-demo.cz');
  karel text := (SELECT id::text FROM neon_auth."user" WHERE email = 'karel@pruvodcovstvi-demo.cz');
  lucie text := (SELECT id::text FROM neon_auth."user" WHERE email = 'lucie@pruvodcovstvi-demo.cz');
  day date := (now() AT TIME ZONE 'Europe/Prague')::date;
  t1 uuid; t2 uuid; t3 uuid; t4 uuid; t5 uuid;
  past1 uuid; past2 uuid; past3 uuid; next1 uuid;
  b uuid;
BEGIN
  IF demo IS NULL OR adm IS NULL OR petra IS NULL OR karel IS NULL OR lucie IS NULL THEN
    RAISE EXCEPTION 'Chybí demo účty demo@, admin@, petra@, karel@ nebo lucie@pruvodcovstvi-demo.cz (zakládá je scripts/seed.mjs)';
  END IF;
  IF EXISTS (SELECT 1 FROM guides WHERE user_id IN (petra, karel, lucie)) THEN
    RAISE NOTICE 'seed: data už existují';
    RETURN;
  END IF;

  INSERT INTO profiles (user_id, name, email, phone, whatsapp, role, is_admin) VALUES
    (demo, 'Dana Demová', 'demo@pruvodcovstvi-demo.cz', '+420 600 000 001', '', 'tourist', false),
    (adm, 'Admin Ukázkový', 'admin@pruvodcovstvi-demo.cz', '', '', 'tourist', true),
    (petra, 'Petra Smyšlená', 'petra@pruvodcovstvi-demo.cz', '+420 600 000 011', '+420 600 000 011', 'guide', false),
    (karel, 'Karel Vymyšlený', 'karel@pruvodcovstvi-demo.cz', '+420 600 000 012', '', 'guide', false),
    (lucie, 'Lucie Příkladná', 'lucie@pruvodcovstvi-demo.cz', '+420 600 000 013', '+420 600 000 013', 'guide', false)
  ON CONFLICT (user_id) DO UPDATE
    SET name = EXCLUDED.name, phone = EXCLUDED.phone, whatsapp = EXCLUDED.whatsapp, role = EXCLUDED.role, is_admin = EXCLUDED.is_admin;

  INSERT INTO guides (user_id, city, languages, bio, why_me, photo_key, approved, verified) VALUES
    (petra, 'Praha', '{cs,en,de}', 'Studuji historii na univerzitě a po Praze provádím přátele už pět let. Ráda vyprávím příběhy domů, které v průvodcích nenajdete.',
      'Studentka historie, zná příběhy každého domu', 'seed/guide-petra.jpg', true, true),
    (karel, 'Praha', '{cs,en}', 'Na Žižkově jsem se narodil a žiju tu celý život. Ukážu vám hospody, dvorky a lidi, kteří tvoří čtvrť.',
      'Rodilý Žižkovák', 'seed/guide-karel.jpg', true, false),
    (lucie, 'Brno', '{cs,en,fr}', 'Architektka a nadšenkyně do brněnského funkcionalismu. Provádím i v jižních Čechách.',
      'Architektka, miluje funkcionalismus', 'seed/guide-lucie.jpg', true, true);

  INSERT INTO tours (guide_id, title, city, area, description, highlights, duration_h, languages, price, currency, max_group, meeting_point)
    VALUES (petra, 'Staré Město, jak ho neznáte', 'Praha', 'Staré Město',
      'Procházka křivolakými uličkami mimo hlavní turistické trasy. Dvorky, pasáže a příběhy obyvatel.',
      'Skryté pasáže, středověké sklepy zvenku, nejstarší kavárna v ulici', 2.5, '{cs,en,de}', 450, 'CZK', 8,
      'U vchodu do pasáže na rohu fiktivní ulice Ukázková 1, u modrých dveří')
    RETURNING id INTO t1;
  INSERT INTO tours (guide_id, title, city, area, description, highlights, duration_h, languages, price, currency, max_group, meeting_point)
    VALUES (karel, 'Žižkov po žižkovsku', 'Praha', 'Žižkov',
      'Čtvrť s nejvíc hospodami na hlavu. Vyprávění o dělnické historii, vysílači a místních legendách.',
      'Vyhlídka z kopce, dvorky, místní pekárna', 3, '{cs,en}', 20, 'EUR', 10,
      'Před vchodem do parku na náměstí Vymyšlených, u lavičky s cedulí')
    RETURNING id INTO t2;
  INSERT INTO tours (guide_id, title, city, area, description, highlights, duration_h, languages, price, currency, max_group, meeting_point)
    VALUES (petra, 'Večerní Vyšehrad a pověsti', 'Praha', 'Vyšehrad',
      'Podvečerní procházka po hradbách s pověstmi o kněžně a rytířích. Výhled na řeku za soumraku.',
      'Hradby, hřbitov, výhled na řeku', 2, '{cs,en}', 390, 'CZK', 12,
      'U brány na konci smyšlené ulice Pověstná, pod lampou')
    RETURNING id INTO t3;
  INSERT INTO tours (guide_id, title, city, area, description, highlights, duration_h, languages, price, currency, max_group, meeting_point)
    VALUES (lucie, 'Funkcionalistické Brno', 'Brno', 'Černá Pole',
      'Architektonická procházka po vilách a činžácích první republiky.',
      'Vily, sídliště z 30. let, kavárna v původním interiéru', 3, '{cs,en,fr}', 18, 'EUR', 6,
      'Na zastávce Ukázková, u informační tabule')
    RETURNING id INTO t4;
  INSERT INTO tours (guide_id, title, city, area, description, highlights, duration_h, languages, price, currency, max_group, meeting_point)
    VALUES (lucie, 'Český Krumlov za ranního světla', 'Český Krumlov', 'Historické centrum',
      'Ranní procházka, dokud město ještě spí. Ideální pro fotografy.',
      'Zámecká věž zvenku, meandr řeky, prázdné uličky', 2, '{cs,en}', 500, 'CZK', 8,
      'Na mostě přes řeku, u sochy (fiktivní místo srazu)')
    RETURNING id INTO t5;

  INSERT INTO tour_photos (tour_id, storage_key) VALUES
    (t1, 'seed/tour-1-stare-mesto.jpg'), (t2, 'seed/tour-2-zizkov.jpg'), (t3, 'seed/tour-3-vysehrad.jpg'),
    (t4, 'seed/tour-4-brno.jpg'), (t5, 'seed/tour-5-krumlov.jpg');

  -- Budoucí termíny (pražský čas) ke všem prohlídkám.
  INSERT INTO tour_slots (tour_id, starts_at, capacity)
  SELECT t.id, ((day + d) + time '10:00') AT TIME ZONE 'Europe/Prague', t.max_group
  FROM tours t CROSS JOIN (VALUES (3), (7), (14)) AS v(d)
  WHERE t.id IN (t1, t2, t3, t4, t5);

  -- Proběhlé termíny s dokončenými rezervacemi a recenzemi Dany.
  INSERT INTO tour_slots (tour_id, starts_at, capacity, booked_count)
    VALUES (t1, ((day - 20) + time '10:00') AT TIME ZONE 'Europe/Prague', 8, 2) RETURNING id INTO past1;
  INSERT INTO tour_slots (tour_id, starts_at, capacity, booked_count)
    VALUES (t2, ((day - 12) + time '15:00') AT TIME ZONE 'Europe/Prague', 10, 3) RETURNING id INTO past2;
  INSERT INTO tour_slots (tour_id, starts_at, capacity, booked_count)
    VALUES (t4, ((day - 5) + time '11:00') AT TIME ZONE 'Europe/Prague', 6, 2) RETURNING id INTO past3;

  INSERT INTO bookings (slot_id, tourist_id, persons, message, status) VALUES (past1, demo, 2, 'Těšíme se!', 'completed') RETURNING id INTO b;
  INSERT INTO reviews (booking_id, stars, text) VALUES (b, 5, 'Skvělé vyprávění, Petra zná každý dům. Doporučujeme.');
  INSERT INTO bookings (slot_id, tourist_id, persons, message, status) VALUES (past2, demo, 3, '', 'completed') RETURNING id INTO b;
  INSERT INTO reviews (booking_id, stars, text) VALUES (b, 4, 'Autentický Žižkov, jen trochu do kopce.');
  INSERT INTO bookings (slot_id, tourist_id, persons, message, status) VALUES (past3, demo, 2, '', 'completed') RETURNING id INTO b;
  INSERT INTO reviews (booking_id, stars, text) VALUES (b, 5, 'Krásná architektura a skvělý výklad.');

  -- Aktuální rezervace: jedna potvrzená, jedna čeká na průvodce.
  SELECT id INTO next1 FROM tour_slots WHERE tour_id = t3 ORDER BY starts_at LIMIT 1;
  INSERT INTO bookings (slot_id, tourist_id, persons, message, status) VALUES (next1, demo, 2, 'Bude to i za deště?', 'confirmed');
  UPDATE tour_slots SET booked_count = 2 WHERE id = next1;
  INSERT INTO bookings (slot_id, tourist_id, persons, message, status)
    SELECT id, demo, 1, 'Mluvíte i německy?', 'requested' FROM tour_slots WHERE tour_id = t5 ORDER BY starts_at LIMIT 1;
END $$;

-- Anglické texty ukázkových prohlídek a průvodců (content_translations, migrace 003). Samostatný blok,
-- běží při každém seedu: doplní chybějící překlady i k už existujícím ukázkovým datům. Bez tabulky nic nedělá.
DO $$
BEGIN
  IF to_regclass('content_translations') IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO content_translations (kind, ref_id, locale, fields)
  SELECT 'tour', t.id::text, 'en', v.fields::jsonb
  FROM (VALUES
    ('petra@pruvodcovstvi-demo.cz', 'Staré Město, jak ho neznáte',
      '{"title": "The Old Town you don''t know", "description": "A walk through winding lanes away from the main tourist routes. Courtyards, passages and stories of the people who lived here.", "highlights": "Hidden passages, medieval cellars from the outside, the oldest café in the street"}'),
    ('karel@pruvodcovstvi-demo.cz', 'Žižkov po žižkovsku',
      '{"title": "Žižkov the local way", "description": "The district with the most pubs per head. Stories about its working-class history, the TV tower and local legends.", "highlights": "Hilltop viewpoint, courtyards, a local bakery"}'),
    ('petra@pruvodcovstvi-demo.cz', 'Večerní Vyšehrad a pověsti',
      '{"title": "Vyšehrad at dusk and its legends", "description": "An early-evening walk along the ramparts with legends of the princess and the knights. A view of the river at sunset.", "highlights": "Ramparts, cemetery, river view"}'),
    ('lucie@pruvodcovstvi-demo.cz', 'Funkcionalistické Brno',
      '{"title": "Functionalist Brno", "description": "An architecture walk among villas and apartment houses of the interwar republic.", "highlights": "Villas, a 1930s housing estate, a café in its original interior"}'),
    ('lucie@pruvodcovstvi-demo.cz', 'Český Krumlov za ranního světla',
      '{"title": "Český Krumlov in the morning light", "description": "A morning walk while the town is still asleep. Ideal for photographers.", "highlights": "Castle tower from the outside, the river bend, empty lanes"}')
  ) AS v(email, title, fields)
  JOIN profiles p ON lower(p.email) = v.email
  JOIN tours t ON t.guide_id = p.user_id AND t.title = v.title
  ON CONFLICT (kind, ref_id, locale) DO NOTHING;

  INSERT INTO content_translations (kind, ref_id, locale, fields)
  SELECT 'guide', p.user_id, 'en', v.fields::jsonb
  FROM (VALUES
    ('petra@pruvodcovstvi-demo.cz',
      '{"whyMe": "History student who knows the story of every house", "bio": "I study history at university and have been showing friends around Prague for five years. I love telling the stories of houses you won''t find in guidebooks."}'),
    ('karel@pruvodcovstvi-demo.cz',
      '{"whyMe": "Born and bred in Žižkov", "bio": "I was born in Žižkov and have lived here all my life. I''ll show you the pubs, the courtyards and the people who make the district."}'),
    ('lucie@pruvodcovstvi-demo.cz',
      '{"whyMe": "Architect who loves functionalism", "bio": "Architect and fan of Brno functionalism. I also guide in South Bohemia."}')
  ) AS v(email, fields)
  JOIN profiles p ON lower(p.email) = v.email
  JOIN guides g ON g.user_id = p.user_id
  ON CONFLICT (kind, ref_id, locale) DO NOTHING;
END $$;
`;

/**
 * Smaže všechna demo data: rezervace a recenze demo účtů, prohlídky demo průvodců (s fotkami, termíny
 * a všemi rezervacemi na ně, i od návštěvníků bez účtu), profily demo účtů, osiřelé profily hostů a překlady
 * smazaného obsahu.
 * Skutečné účty, jejich prohlídky a zpětná vazba (tabulka feedback) zůstávají.
 */
export const WIPE_SQL = `
CREATE TEMP TABLE demo_users ON COMMIT DROP AS
  SELECT user_id FROM profiles WHERE lower(email) LIKE '%${DEMO_DOMAIN}';
DELETE FROM bookings WHERE tourist_id IN (SELECT user_id FROM demo_users);
DELETE FROM tours WHERE guide_id IN (SELECT user_id FROM demo_users);
DELETE FROM guides WHERE user_id IN (SELECT user_id FROM demo_users);
DELETE FROM profiles WHERE user_id IN (SELECT user_id FROM demo_users);
DELETE FROM profiles p WHERE p.user_id LIKE 'guest:%' AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.tourist_id = p.user_id);
DO $$
BEGIN
  IF to_regclass('content_translations') IS NOT NULL THEN
    -- překlady smazaných prohlídek a průvodců
    DELETE FROM content_translations c
    WHERE (c.kind = 'tour' AND NOT EXISTS (SELECT 1 FROM tours t WHERE t.id::text = c.ref_id))
       OR (c.kind = 'guide' AND NOT EXISTS (SELECT 1 FROM guides g WHERE g.user_id = c.ref_id));
  END IF;
END $$;
`;

/** Vloží výchozí sadu (jen pokud chybí). @param {import("pg").ClientBase} client */
export async function seedDemoData(client) {
  await client.query(SEED_SQL);
}

/**
 * Přegeneruje demo data v jedné transakci: smaže je a nahraje výchozí sadu znovu.
 * Demo účty (neon_auth) musí existovat – zakládá je lib/demo-users.mjs.
 * @param {import("pg").ClientBase} client
 */
export async function resetDemoData(client) {
  await client.query("BEGIN");
  try {
    await client.query("SELECT pg_advisory_xact_lock(727274)"); // dvě kliknutí najednou nezdvojí data
    await client.query(WIPE_SQL);
    await client.query(SEED_SQL);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
