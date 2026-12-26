DROP TABLE IF EXISTS applications;
CREATE TABLE applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id_hash TEXT UNIQUE NOT NULL,
  application_date TEXT NOT NULL,
  platform TEXT NOT NULL,
  job_title TEXT NOT NULL,
  company_name TEXT NOT NULL,
  location TEXT DEFAULT '',
  job_url TEXT DEFAULT '',
  full_jd_summary TEXT DEFAULT '',
  initial_ats_score REAL DEFAULT 0,
  final_ats_score REAL DEFAULT 0,
  resume_version_used TEXT DEFAULT '',
  application_method TEXT DEFAULT '',
  status TEXT DEFAULT 'Applied',
  form_questions_answers TEXT DEFAULT '',
  recruiter_name TEXT DEFAULT '',
  recruiter_email TEXT DEFAULT '',
  email_sent_status TEXT DEFAULT '',
  recruiter_phone TEXT DEFAULT '',
  whatsapp_sent_status TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  portal_category TEXT DEFAULT 'Indian Job',
  batch_order INTEGER DEFAULT 0,
  screening_qa_logs TEXT DEFAULT '',
  country TEXT DEFAULT '',
  application_data TEXT DEFAULT '',
  date_checked TEXT DEFAULT '',
  update_source TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_apps_date ON applications(application_date);
CREATE INDEX IF NOT EXISTS idx_apps_platform ON applications(platform);
CREATE INDEX IF NOT EXISTS idx_apps_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_apps_market ON applications(portal_category);
