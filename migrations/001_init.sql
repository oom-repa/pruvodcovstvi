-- Průvodcovství: profily, průvodci, prohlídky s fotkami a termíny, rezervace, recenze.
-- Uživatelé žijí v neon_auth (Neon Auth); tady jen jejich id jako text.
-- Oprávnění („RLS“ ze zadání) hlídá server (lib/access.ts, app/actions.ts, lib/queries.ts).

CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE profiles (
  user_id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'tourist' CHECK (role IN ('guide', 'tourist')),
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Profil průvodce. Do schválení adminem (approved) nejsou jeho prohlídky veřejné.
CREATE TABLE guides (
  user_id text PRIMARY KEY REFERENCES profiles (user_id) ON DELETE CASCADE,
  city text NOT NULL,
  languages text[] NOT NULL DEFAULT '{}',
  bio text NOT NULL DEFAULT '',
  why_me text NOT NULL DEFAULT '',
  photo_key text,
  approved boolean NOT NULL DEFAULT false,
  verified boolean NOT NULL DEFAULT false, -- badge „Ověřený průvodce“, nastavuje admin
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guide_id text NOT NULL REFERENCES guides (user_id) ON DELETE CASCADE,
  title text NOT NULL,
  city text NOT NULL,
  area text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  highlights text NOT NULL DEFAULT '', -- „co uvidíte“
  duration_h numeric(3, 1) NOT NULL CHECK (duration_h > 0),
  languages text[] NOT NULL DEFAULT '{}',
  price integer NOT NULL CHECK (price >= 0), -- za osobu, v měně listingu
  currency text NOT NULL CHECK (currency IN ('CZK', 'EUR')),
  max_group integer NOT NULL CHECK (max_group > 0),
  meeting_point text NOT NULL, -- přesný sraz vidí jen strany potvrzené rezervace
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  hidden_by_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tours_city ON tours (city);
CREATE INDEX tours_guide ON tours (guide_id);

CREATE TABLE tour_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id uuid NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  storage_key text NOT NULL,
  position integer NOT NULL DEFAULT 0
);
CREATE INDEX tour_photos_tour ON tour_photos (tour_id, position);

CREATE TABLE tour_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id uuid NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  booked_count integer NOT NULL DEFAULT 0,
  -- Kapacita se nikdy nepřekročí: potvrzení zvyšuje booked_count podmíněným UPDATE a tohle je pojistka.
  CHECK (booked_count >= 0 AND booked_count <= capacity)
);
CREATE INDEX tour_slots_tour ON tour_slots (tour_id, starts_at);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id uuid NOT NULL REFERENCES tour_slots (id) ON DELETE CASCADE,
  tourist_id text NOT NULL REFERENCES profiles (user_id),
  persons integer NOT NULL CHECK (persons > 0),
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'confirmed', 'rejected', 'completed', 'cancelled', 'no_show')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bookings_slot ON bookings (slot_id);
CREATE INDEX bookings_tourist ON bookings (tourist_id);

-- Recenze jen k dokončené rezervaci, jedna na rezervaci.
CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES bookings (id) ON DELETE CASCADE,
  stars integer NOT NULL CHECK (stars BETWEEN 1 AND 5),
  text text NOT NULL DEFAULT '',
  hidden_by_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
