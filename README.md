# Průvodcovství

Marketplace místních průvodců (MVP, „Airbnb na prohlídky“): místní lidé vypíší prohlídky s termíny, turista si zarezervuje termín, průvodce potvrdí a obě strany uvidí kontakty a přesné místo srazu. **Platba probíhá offline na místě přímo průvodci.** Rozhraní česky i anglicky (přepínač CS/EN).

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, next-intl (cs/en, volba v cookie), Neon Postgres (Frankfurt) + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo), Neon Object Storage (privátní bucket, presigned URL, fotky se zmenšují v prohlížeči). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

## Kontext

Co appka řeší a proč. Tahle sekce je zadání pro vývojáře a coding agenty; zbytek README popisuje, co je hotové a jak to spustit.

### Problém
Turisté chtějí poznat město s někým místním. Místní lidé, studenti, starousedlíci a nadšenci by rádi prováděli, ale nemají se kde s turisty potkat.

### Pro koho
Turisté, hlavně zahraniční, a místní průvodci. Provozovatel schvaluje průvodce.

### Co má appka dělat
- Profil průvodce: fotka, město, jazyky, o mně, proč se mnou; stav ověření nastavuje správce.
- Prohlídka: název, město a čtvrť, popis a co uvidíte, délka, jazyky, cena za osobu v korunách nebo eurech, největší skupina, místo srazu, 1–5 fotek. Průvodce vypisuje konkrétní termíny s kapacitou.
- Katalog s filtry město, jazyk, datum, cena; karty s fotkou, cenou, jazyky a hodnocením.
- Rezervace je jádro: turista vybere termín, počet osob a napíše zprávu, průvodce potvrdí nebo odmítne. Kapacita termínu se nikdy nepřekročí.
- Kontakty a přesné místo srazu se ukážou až po potvrzení.
- Stavy rezervace: požádáno, potvrzeno, proběhlo, zrušeno nebo nedorazil.
- Recenze hvězdami a textem jen od skutečných rezervací; průměr na prohlídce i profilu.
- Správce: schvalování nových průvodců (do té doby nejsou jejich prohlídky veřejné), ověření, přehled rezervací, skrytí závadného obsahu.
- Rozhraní celé česky i anglicky. U rezervace věta, že se platí na místě přímo průvodci.

### Co záměrně není v rozsahu
- Platby a provize, kalendáře, chat, mapy, hledání podle polohy, AI, mobilní appky.

### Hotovo, když
1. Průvodce po schválení vypíše prohlídku s termíny.
2. Turista v anglickém rozhraní najde prohlídku a zarezervuje čtyři osoby, průvodce potvrdí, oba vidí kontakty a sraz.
3. Kapacita se hlídá; po proběhlé prohlídce jde napsat recenze a propíše se do průměru.
4. Vše funguje česky i anglicky na mobilu.

### Kde je potenciál a co má prototyp ověřit
- Jako samostatné tržiště bez šance: turista hledá zážitky tam, kde hledá ubytování, a distribuci drží velké platformy (Airbnb Experiences, GetYourGuide, Viator) s obřími rozpočty.
- Živé využití je lokální: nabídka zážitků prodávaná přímo hostům vlastního ubytování (recepce, e-mail před příjezdem, QR kód na pokoji). To je doplněk ubytovacího provozu, ne startup.
- Nejlepší zážitky lze vystavit na velké platformě a využít její distribuci místo boje s ní.
- Ověřit: najde turista prohlídku, pochopí ji a zarezervuje?

### Rizika a hranice
- Likviditu obou stran nejde bez velkých peněz získat.
- Sezónnost.
- Nábor průvodců, kvalita a spory jsou ruční práce. Nápad je hodnocený jako slabší.

### Zásady pro prototyp
- Řeší se hlavní průchod, ne okrajové stavy. Appka má vypadat jako hotový produkt, uvnitř zůstat jednoduchá.
- Nemusí být v produkční kvalitě, ale musí jít snadno hlásit a rychle opravovat chyby.
- Rozhoduje, jestli prototyp ukáže podnikatelský potenciál nápadu.
- Repo je veřejné: žádná tajemství, v seedu jen vymyšlená data.

## Jak to funguje

1. **Průvodce** (`/guide`): kdokoli vyplní profil průvodce (fotka, město, jazyky, o mně, proč se mnou). Do schválení adminem nejsou jeho prohlídky veřejné.
2. **Prohlídka** (`/guide/tours/new`, `/guide/tours/[id]`): fotky 1–5, název, město, čtvrť, popis, co uvidíte, délka, jazyky, cena za osobu v Kč nebo EUR (bez přepočtů), max. skupina, místo srazu, koncept/zveřejněno. Termíny = datum + čas (pražský čas) + kapacita.
3. **Katalog** (`/`) a detail (`/tours/[id]`): filtry město (bez diakritiky), jazyk, den s volným termínem, cena do; veřejné i bez přihlášení.
   **Obsah v angličtině:** průvodce píše česky; ve formuláři prohlídky i profilu jsou anglická pole (název, popis, co uvidíte; proč se mnou, o mně). Prázdná anglická pole se při uložení doplní strojovým překladem (DeepL, env `DEEPL_API_KEY`; bez klíče zůstanou prázdná) a průvodce je může upravit. Překlady leží v tabulce `content_translations` (`lib/content-translations.ts`); v anglickém rozhraní se ukáže překlad, chybí-li, český originál.
4. **Rezervace** (`/bookings`, `/bookings/[id]`): turista vybere termín, počet osob a zprávu. **Bez registrace:** nepřihlášený turista vyplní jméno, e-mail nebo WhatsApp a počet osob; vznikne mu profil hosta (`profiles.user_id` = `guest:<uuid>`, bez přihlášení) a stav rezervace vidí na tajném odkazu `/r/<id rezervace>` (po potvrzení i kontakt na průvodce a sraz, rezervaci tam může zrušit). Dál: průvodce potvrdí/odmítne → po potvrzení obě strany vidí telefon, e-mail, WhatsApp a přesný sraz. Stavy `requested → confirmed → completed`, dále `rejected`, `cancelled`, `no_show`. Dokončeno/nedorazil označí průvodce po termínu.
5. **Recenze:** po dokončení turista dá 1–5 hvězd + text; průměr na prohlídce i profilu průvodce (`/guides/[id]`).
6. **Admin** (`/admin`): schválení průvodců, badge „Ověřený průvodce“, skrytí prohlídky nebo recenze, přehled rezervací. Admin = účet, jehož e-mail je v env `ADMIN_EMAILS` (čárkami oddělený seznam); sloupec `profiles.is_admin` se už nepoužívá.

6. **Zpětná vazba:** plovoucí tlačítko „Zpětná vazba“ / „Feedback“ na každé stránce i bez přihlášení (Chyba / Nápad / Dojem, diktování, nepovinné „Kdo jste“). Přiloží se adresa stránky, verze (commit), účet a role, jazyk, prohlížeč, okno a poslední chyba z konzole. Otázky ve správnou chvíli (nejvýš jedna za návštěvu): po odeslání rezervace „Co vám na stránce chybělo?“, po zveřejnění prohlídky „Co vás zdrželo?“. Na detailu prohlídky pole „Jaký den a jazyk hledáte?“ uloží poptávku termínu, kterou průvodce vidí u úprav prohlídky. Vše jde do tabulky `feedback` (přehled v `/admin`) a s env `FEEDBACK_GITHUB_TOKEN` i jako issue do `FEEDBACK_GITHUB_REPO` (výchozí `oom-repa/zpetna-vazba`, štítek `pruvodcovstvi`). Osobní odkaz `?od=jmeno` se uloží do cookie a přidá ke všemu, co ten člověk pošle.

**Oprávnění** (v zadání RLS) hlídá server: zápisy v `app/actions.ts` kontrolují přihlášení a vlastníka, kontakty a přesný sraz čte jen `getBookingForParty` (`lib/queries.ts`) pro strany potvrzené rezervace, neveřejné prohlídky vidí jen vlastník a admin. **Kapacita** se zvyšuje až při potvrzení jedním podmíněným `UPDATE … WHERE booked_count + persons <= capacity` (+ `CHECK` v tabulce), takže se nepřekročí ani při souběhu.

## Demo

Stejný text je v aplikaci na stránce **O tomto demu** (`/o-demu`, odkaz v horní liště i na přihlašovací stránce, česky i anglicky; texty v `messages/*.json`, klíč `about`).

Průvodcovství propojuje turisty, hlavně zahraniční, s místními průvodci. Průvodce vypíše prohlídku s termíny, turista si vybere termín a pošle žádost o rezervaci, průvodce ji potvrdí a obě strany pak uvidí kontakty a přesné místo srazu. Platí se na místě přímo průvodci. Všechna data v demu jsou vymyšlená: průvodci, prohlídky, rezervace, recenze i kontakty.

**Role a demo účty** – Na přihlašovací stránce stačí kliknout na „Vyzkoušet jako …“, heslo je vždy demo.

- Turistka Dana (turista.dana): hledá prohlídky, posílá žádosti o rezervaci, vidí své rezervace a píše recenze.
- Průvodkyně Lucie (pruvodce.lucie): spravuje profil, prohlídky a termíny, potvrzuje nebo odmítá žádosti.
- Provozovatel (provozovatel): schvaluje průvodce, uděluje badge ověření, skrývá závadný obsah a vidí všechny rezervace.
- Turista bez účtu: prohlíží katalog a detail prohlídek, bez přihlášení.

**Co skutečně funguje**

- Katalog s filtry město, jazyk, datum a cena; detail prohlídky s fotkami, termíny a recenzemi.
- Celá rezervace: žádost, potvrzení nebo odmítnutí průvodcem, zrušení, označení proběhlo nebo nedorazil.
- Turista bez účtu pošle žádost o rezervaci jen se jménem a e-mailem nebo WhatsAppem; stav rezervace, a po potvrzení kontakt a sraz, vidí na svém odkazu.
- Kapacita termínu se hlídá v databázi a nepřekročí se ani při souběžném potvrzení.
- Kontakty a přesné místo srazu se ukážou až po potvrzení.
- Recenze jen k proběhlé rezervaci; průměr hodnocení na prohlídce i na profilu průvodce.
- Průvodce zakládá prohlídky s fotkami a vypisuje termíny; nový průvodce je neveřejný do schválení provozovatelem.
- Administrace: schvalování, badge ověření, skrytí prohlídky nebo recenze, přehled rezervací.
- Prohlídky a profily průvodců v angličtině: průvodce píše česky a vyplní nebo nechá strojově doplnit anglické texty, turista v anglickém rozhraní vidí prohlídky anglicky.
- Přepínání rozhraní česky a anglicky, ovládání na mobilu.
- Zpětná vazba tlačítkem na každé stránce.

**Co je simulované nebo chybí**

- Platby záměrně nejsou: platí se na místě přímo průvodci.
- Odkaz na rezervaci bez účtu se ukáže hned po odeslání žádosti; e-mailem ani přes WhatsApp se zatím neposílá.
- Strojový překlad je připravený, ale zapne se až s klíčem překladové služby; ukázkové prohlídky mají anglické texty připravené ručně.
- Demo turistka dostane ukázkové rezervace automaticky a demo průvodkyně má vždy aspoň jednu čekající žádost (založí ji systém za demo turistku).
- Registrace je otevřená jen pro pozvané e-maily; pro ukázku slouží demo účty.
- Demo provozovatel vidí a mění jen ukázková data.
- Kalendáře, chat, mapy a hledání podle polohy nejsou v rozsahu prototypu.

**Doporučený postup ukázky (5 minut)**

1. Bez přihlášení otevřete katalog, přepněte do angličtiny (EN vpravo nahoře): prohlídky jsou anglicky. U termínu zvolte „Book this date“ a pošlete žádost bez registrace; dostanete odkaz se stavem rezervace.
2. Přihlaste se jako turistka Dana, otevřete prohlídku a pošlete žádost o rezervaci pro 4 osoby.
3. Odhlaste se, přihlaste se jako průvodkyně Lucie a v sekci Průvodce žádost potvrďte; uvidíte kontakt na turistku a místo srazu.
4. Jako turistka Dana otevřete Rezervace, u proběhlé prohlídky napište recenzi a podívejte se na průměr na prohlídce.
5. Jako provozovatel otevřete Admin: schvalování průvodců, skrytí obsahu a přehled rezervací.

**Vrátit demo do výchozího stavu** – tlačítko „Přegenerovat demo data“ v `/admin` a na stránce O tomto demu (jen pro provozovatele).

## Struktura

- `app/` – stránky, server actions (`app/actions.ts`), `app/api/health`
- `lib/` – `tours.ts` (číselníky, stavy rezervace, formátování; čistá logika), `queries.ts` (čtení), `access.ts` (profil, průvodce, admin), `storage.ts` (S3), `upload.ts` (nahrání z prohlížeče), `schema.ts` (zrcadlí migrace)
- `messages/cs.json`, `messages/en.json`, `i18n/request.ts` – texty a volba jazyka
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); nasazenou migraci needitovat, přidat novou
- `lib/demo-seed.mjs` (výchozí sada `SEED_SQL`, mazání `WIPE_SQL`) + `seed/photos` + `scripts/seed.mjs` – demo účty, 3 fiktivní průvodci, 5 prohlídek s termíny, rezervace a 3 recenze (fotky jsou vlastní generované obrázky); běží samo při produkčním buildu
- **Přegenerovat demo data** (tlačítko v `/admin` a na stránce „O tomto demu“, jen pro admina včetně demo provozovatele): po potvrzení v jedné transakci smaže všechna demo data (rezervace a recenze demo účtů, prohlídky demo průvodců se vším, co na ně kdo zarezervoval, profily demo účtů a osiřelé profily hostů) a nahraje výchozí sadu znovu s termíny podle dnešního data. Skutečné účty, jejich prohlídky a zpětná vazba zůstanou. Automatické testy (`node --test`) do databáze nesahají, takže v datech nic nenechávají.
- `lib/demo-account.ts` (přihlašovací jména demo účtů), `lib/demo-users.mjs` (založení demo účtů v `neon_auth`)
- `lib/demo-data.ts` – turista bez rezervací dostane po přihlášení 3 ukázkové rezervace (proběhlou k recenzi, potvrzenou a čekající)
- `tests/` – `node --test`

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole (Postgres, Auth, Storage)
npm install
npm run db:migrate
npm run db:seed              # demo účty (heslo z DEMO_PASSWORD) + ukázková data, idempotentně
npm run dev
npm test && npm run lint && npm run build
```

Docker: `docker build -t pruvodcovstvi . && docker run -p 3000:3000 --env-file .env.local pruvodcovstvi`.

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build` (migrace → demo účty a ukázková data → `next build`), Node 22, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo pro zájemce: na přihlašovací stránce jsou tlačítka „Vyzkoušet jako …“, jeden personalizovaný demo účet pro každou roli (role + křestní jméno ze seedu), heslo vždy `demo`:

| Jméno | Role | V appce | Co ukáže |
|---|---|---|---|
| `turista.dana` | turista | Dana Demová | potvrzená a proběhlé rezervace, rezervace další prohlídky |
| `pruvodce.lucie` | průvodce | Lucie Příkladná | ověřená průvodkyně s prohlídkami, termíny a čekající žádostí (když žádná nečeká, turistka Dana o termín požádá sama) |
| `provozovatel` | provozovatel | Admin Ukázkový | administrace |

Skryté aliasy (na stránce se neukazují): `demo` / `demo` = provozovatel, starší `demo1`–`demo3` = turista, průvodce, provozovatel.

**Jak to funguje:** Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (`app/api/auth`) přihlašovací jméno a `demo` přeloží na skrytý technický e-mail (`demo@`, `lucie@`, `admin@pruvodcovstvi-demo.cz`) a skutečné heslo z env `DEMO_PASSWORD` (sensitive, při buildu i za běhu). Účty nikdo neregistruje ručně: `scripts/seed.mjs` je při produkčním buildu po migracích idempotentně zapíše přímo do schématu `neon_auth` (`lib/demo-users.mjs`: uživatel s ověřeným e-mailem + credential účet s hashem hesla ve formátu Better Auth scrypt; nesouhlasící heslo srovná) a pak vloží ukázková data z `lib/demo-seed.mjs` (jen jednou) a nahraje chybějící seed fotky. Pojistka: když účty chybí, založí je první demo přihlášení. Demo provozovatel je admin natvrdo v kódu (`lib/auth.ts`), `ADMIN_EMAILS` je jen pro další adminy. Demo účty nemohou změnit roli a demo provozovatel vidí a mění jen ukázková data (účty v doméně `@pruvodcovstvi-demo.cz`).
