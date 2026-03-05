CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text UNIQUE,
  email text UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role in ('farmer','admin')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS farms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  state text,
  district text,
  taluk text,
  village text,
  soil_type text,
  water_source text,
  lat double precision,
  lng double precision,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS crop_guides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crop_name text UNIQUE NOT NULL,
  duration_days int NOT NULL,
  water_need_level text,
  best_months text[],
  suitable_soils text[],
  guide_json jsonb NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS plantings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  farm_id uuid REFERENCES farms(id) ON DELETE CASCADE,
  crop_guide_id uuid REFERENCES crop_guides(id),
  planting_date date NOT NULL,
  area_acres numeric,
  status text NOT NULL DEFAULT 'active',
  risk_score int DEFAULT 0,
  risk_reason text,
  simulation_state jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planting_id uuid REFERENCES plantings(id) ON DELETE CASCADE,
  task_date date NOT NULL,
  task_type text,
  message text NOT NULL,
  is_done boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planting_id uuid REFERENCES plantings(id) ON DELETE CASCADE,
  severity text,
  alert_type text,
  message text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS qa_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  question text NOT NULL,
  answer jsonb NOT NULL,
  intent text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schemes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  eligibility text,
  documents text,
  steps text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
