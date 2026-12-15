-- Překlady obsahu do dalších jazyků rozhraní (prohlídka: název, popis, co uvidíte; průvodce: o mně, proč se mnou).
-- Originál zůstává v tours / guides (průvodce píše česky). Pro ostatní jazyky se při uložení vytvoří
-- strojový překlad (je-li nastavený), průvodce ho může upravit. Čte a zapisuje lib/content-translations.ts.
CREATE TABLE content_translations (
  kind text NOT NULL CHECK (kind IN ('tour', 'guide')),
  ref_id text NOT NULL,              -- tours.id nebo guides.user_id
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  fields jsonb NOT NULL DEFAULT '{}', -- {"title": "...", "description": "..."}
  machine boolean NOT NULL DEFAULT false, -- aspoň jedno pole je strojový překlad
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, ref_id, locale)
);
