-- Zpětná vazba z appky: tlačítko na každé stránce, otázky ve správnou chvíli a poptávky chybějících termínů.
-- Kopie jde i jako issue do soukromého repa se zpětnou vazbou (když je nastavený FEEDBACK_GITHUB_TOKEN).
CREATE TABLE feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('chyba', 'napad', 'dojem', 'otazka', 'poptavka')),
  question text,                   -- u odpovědi na otázku její znění (česky)
  rating text CHECK (rating IN ('nahoru', 'dolu')), -- palec, jen u otázky
  message text,
  who text,                        -- nepovinné „Kdo jste“ (demo účet je sdílený)
  od text,                         -- osobní odkaz ?od=jmeno (cookie)
  tour_id uuid REFERENCES tours (id) ON DELETE SET NULL, -- u poptávky termínu
  locale text,                     -- jazyk rozhraní (cs / en)
  page_url text,
  app_version text,
  account text,
  role text,
  user_agent text,
  viewport text,
  last_error text,
  github_issue_url text
);

CREATE INDEX feedback_created_at_idx ON feedback (created_at DESC);
CREATE INDEX feedback_tour_idx ON feedback (tour_id) WHERE tour_id IS NOT NULL;
