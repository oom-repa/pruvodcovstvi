# Průvodcovství

Marketplace místních průvodců (MVP, „Airbnb na prohlídky“): místní lidé vypíší prohlídky s termíny, turista si zarezervuje termín, průvodce potvrdí a obě strany uvidí kontakty a přesné místo srazu. **Platba probíhá offline na místě přímo průvodci.** Rozhraní česky i anglicky (přepínač CS/EN). Zadání: [Trello karta](https://trello.com/c/8ihDcqpV).

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, next-intl (cs/en, volba v cookie), Neon Postgres (Frankfurt) + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo), Neon Object Storage (privátní bucket, presigned URL, fotky se zmenšují v prohlížeči). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

## Jak to funguje

1. **Průvodce** (`/guide`): kdokoli vyplní profil průvodce (fotka, město, jazyky, o mně, proč se mnou). Do schválení adminem nejsou jeho prohlídky veřejné.
2. **Prohlídka** (`/guide/tours/new`, `/guide/tours/[id]`): fotky 1–5, název, město, čtvrť, popis, co uvidíte, délka, jazyky, cena za osobu v Kč nebo EUR (bez přepočtů), max. skupina, místo srazu, koncept/zveřejněno. Termíny = datum + čas (pražský čas) + kapacita.
3. **Katalog** (`/`) a detail (`/tours/[id]`): filtry město (bez diakritiky), jazyk, den s volným termínem, cena do; veřejné i bez přihlášení.
4. **Rezervace** (`/bookings`, `/bookings/[id]`): turista vybere termín, počet osob a zprávu → průvodce potvrdí/odmítne → po potvrzení obě strany vidí telefon, e-mail, WhatsApp a přesný sraz. Stavy `requested → confirmed → completed`, dále `rejected`, `cancelled`, `no_show`. Dokončeno/nedorazil označí průvodce po termínu.
5. **Recenze:** po dokončení turista dá 1–5 hvězd + text; průměr na prohlídce i profilu průvodce (`/guides/[id]`).
6. **Admin** (`/admin`): schválení průvodců, badge „Ověřený průvodce“, skrytí prohlídky nebo recenze, přehled rezervací. Admin = účet, jehož e-mail je v env `ADMIN_EMAILS` (čárkami oddělený seznam); sloupec `profiles.is_admin` se už nepoužívá.

**Oprávnění** (v zadání RLS) hlídá server: zápisy v `app/actions.ts` kontrolují přihlášení a vlastníka, kontakty a přesný sraz čte jen `getBookingForParty` (`lib/queries.ts`) pro strany potvrzené rezervace, neveřejné prohlídky vidí jen vlastník a admin. **Kapacita** se zvyšuje až při potvrzení jedním podmíněným `UPDATE … WHERE booked_count + persons <= capacity` (+ `CHECK` v tabulce), takže se nepřekročí ani při souběhu.

## Struktura

- `app/` – stránky, server actions (`app/actions.ts`), `app/api/health`
- `lib/` – `tours.ts` (číselníky, stavy rezervace, formátování; čistá logika), `queries.ts` (čtení), `access.ts` (profil, průvodce, admin), `storage.ts` (S3), `upload.ts` (nahrání z prohlížeče), `schema.ts` (zrcadlí migrace)
- `messages/cs.json`, `messages/en.json`, `i18n/request.ts` – texty a volba jazyka
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); nasazenou migraci needitovat, přidat novou
- `seed.sql` + `seed/photos` + `npm run db:seed` – 3 fiktivní průvodci, 5 prohlídek s termíny, rezervace a 3 recenze (fotky jsou vlastní generované obrázky)
- `lib/demo-data.ts` – turista bez rezervací dostane po přihlášení 3 ukázkové rezervace (proběhlou k recenzi, potvrzenou a čekající)
- `tests/` – `node --test`

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole (Postgres, Auth, Storage)
npm install
npm run db:migrate
npm run dev                  # zaregistrujte demo@, admin@, petra@, karel@ a lucie@pruvodcovstvi-demo.cz
npm run db:seed
npm test && npm run lint && npm run build
```

Docker: `docker build -t pruvodcovstvi . && docker run -p 3000:3000 --env-file .env.local pruvodcovstvi`.

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, Node 22, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo pro zájemce: přihlášení jménem `demo` a heslem `demo` server přeloží na demo účet `demo@pruvodcovstvi-demo.cz` (`lib/demo-account.ts`); jeho heslo je jen v env `DEMO_PASSWORD` (ve Vercelu typ sensitive).
