CREATE TABLE drugs (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  alt_names JSON NOT NULL,
  active_ingredient VARCHAR(180) NOT NULL,
  pharmacological_group VARCHAR(180) NOT NULL,
  general_indications TEXT NOT NULL,
  contraindications_summary TEXT NOT NULL,
  storage_conditions TEXT NOT NULL,
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT NOT NULL,
  last_verified_at VARCHAR(20) NOT NULL
);
CREATE TABLE scan_history (
  id INTEGER PRIMARY KEY,
  recognized_text TEXT NOT NULL DEFAULT '',
  drug_id VARCHAR(100),
  confidence INTEGER NOT NULL DEFAULT 0,
  created_at VARCHAR(32) NOT NULL
);
