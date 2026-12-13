-- Email-Based Job Search, Application Automation & Dashboard Integration
-- Additive migration on existing job_tracker_db (preserves all existing `applications` data)

CREATE TABLE IF NOT EXISTS email_inbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_id TEXT UNIQUE NOT NULL,
  thread_id TEXT NOT NULL DEFAULT '',
  received_date TEXT NOT NULL DEFAULT '',
  received_time TEXT NOT NULL DEFAULT '',
  received_at TEXT NOT NULL DEFAULT '',
  sender_name TEXT DEFAULT '',
  sender_email TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  email_category TEXT DEFAULT 'Other',
  is_job_related INTEGER DEFAULT 0,
  body_text TEXT DEFAULT '',
  body_html TEXT DEFAULT '',
  gmail_link TEXT DEFAULT '',
  processed INTEGER DEFAULT 0,
  error_details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS email_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_inbox_id INTEGER NOT NULL,
  email_id TEXT NOT NULL,
  thread_id TEXT DEFAULT '',
  job_hash TEXT UNIQUE NOT NULL,
  company_name TEXT DEFAULT '',
  job_role TEXT DEFAULT '',
  job_location TEXT DEFAULT '',
  work_mode TEXT DEFAULT '',
  experience_required TEXT DEFAULT '',
  salary_offered TEXT DEFAULT '',
  required_skills TEXT DEFAULT '',
  job_description TEXT DEFAULT '',
  job_source TEXT DEFAULT 'Email',
  job_portal_name TEXT DEFAULT 'Direct Email',
  job_portal_link TEXT DEFAULT '',
  direct_apply_link TEXT DEFAULT '',
  application_deadline TEXT DEFAULT '',
  hr_name TEXT DEFAULT '',
  hr_email TEXT DEFAULT '',
  hr_mobile TEXT DEFAULT '',
  eligibility_status TEXT DEFAULT 'Under Review',
  eligibility_reason TEXT DEFAULT '',
  ats_score REAL DEFAULT 0,
  matching_skills TEXT DEFAULT '',
  missing_skills TEXT DEFAULT '',
  recommended_resume TEXT DEFAULT 'Resume_Updated.pdf',
  duplicate_status TEXT DEFAULT 'Unique',
  linked_application_id INTEGER DEFAULT NULL,
  status TEXT DEFAULT 'Job Extracted',
  remarks TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (email_inbox_id) REFERENCES email_inbox(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_job_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_job_id INTEGER UNIQUE NOT NULL,
  email_inbox_id INTEGER NOT NULL,
  opportunity_source TEXT DEFAULT 'Email',
  application_method TEXT DEFAULT 'Direct Email',
  application_status TEXT DEFAULT 'Pending Approval',
  application_date TEXT DEFAULT '',
  application_reference_id TEXT DEFAULT '',
  approval_status TEXT DEFAULT 'Pending Approval',
  recruiter_response TEXT DEFAULT '',
  interview_status TEXT DEFAULT '',
  interview_date TEXT DEFAULT '',
  direct_email_link TEXT DEFAULT '',
  direct_whatsapp_link TEXT DEFAULT '',
  error_details TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (email_job_id) REFERENCES email_jobs(id) ON DELETE CASCADE,
  FOREIGN KEY (email_inbox_id) REFERENCES email_inbox(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_job_id INTEGER NOT NULL,
  email_inbox_id INTEGER NOT NULL,
  thread_id TEXT DEFAULT '',
  recipient_name TEXT DEFAULT '',
  recipient_email TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  reply_body TEXT DEFAULT '',
  reply_type TEXT DEFAULT 'Direct job opportunity',
  attachments_json TEXT DEFAULT '[]',
  reply_status TEXT DEFAULT 'Reply Drafted',
  sent_at TEXT DEFAULT '',
  gmail_sent_id TEXT DEFAULT '',
  error_details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (email_job_id) REFERENCES email_jobs(id) ON DELETE CASCADE,
  FOREIGN KEY (email_inbox_id) REFERENCES email_inbox(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_job_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_job_id INTEGER UNIQUE NOT NULL,
  selected_resume TEXT DEFAULT 'Resume_Updated.pdf',
  customised_resume_name TEXT DEFAULT '',
  customised_resume_content TEXT DEFAULT '',
  cover_letter_content TEXT DEFAULT '',
  ats_report_json TEXT DEFAULT '{}',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (email_job_id) REFERENCES email_jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_job_id INTEGER NOT NULL,
  email_application_id INTEGER DEFAULT NULL,
  followup_number INTEGER DEFAULT 1,
  followup_date TEXT NOT NULL,
  followup_status TEXT DEFAULT 'Pending Approval',
  followup_subject TEXT DEFAULT '',
  followup_body TEXT DEFAULT '',
  stopped_reason TEXT DEFAULT '',
  approved_at TEXT DEFAULT '',
  sent_at TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (email_job_id) REFERENCES email_jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_application_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_job_id INTEGER NOT NULL,
  email_application_id INTEGER DEFAULT NULL,
  old_status TEXT DEFAULT '',
  new_status TEXT NOT NULL,
  reason TEXT DEFAULT '',
  actor TEXT DEFAULT 'System',
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (email_job_id) REFERENCES email_jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_processing_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_type TEXT NOT NULL DEFAULT 'Manual Scan',
  status TEXT NOT NULL DEFAULT 'Success',
  emails_scanned INTEGER DEFAULT 0,
  job_emails_found INTEGER DEFAULT 0,
  jobs_extracted INTEGER DEFAULT 0,
  duplicates_skipped INTEGER DEFAULT 0,
  errors_count INTEGER DEFAULT 0,
  details TEXT DEFAULT '',
  started_at TEXT DEFAULT (datetime('now')),
  finished_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS email_settings (
  key TEXT PRIMARY KEY,
  value TEXT DEFAULT '',
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_email_inbox_thread ON email_inbox(thread_id);
CREATE INDEX IF NOT EXISTS idx_email_inbox_rel ON email_inbox(is_job_related);
CREATE INDEX IF NOT EXISTS idx_email_jobs_status ON email_jobs(status);
CREATE INDEX IF NOT EXISTS idx_email_jobs_company ON email_jobs(company_name);
CREATE INDEX IF NOT EXISTS idx_email_jobs_ats ON email_jobs(ats_score);
CREATE INDEX IF NOT EXISTS idx_email_apps_status ON email_job_applications(application_status);
CREATE INDEX IF NOT EXISTS idx_email_apps_approval ON email_job_applications(approval_status);
CREATE INDEX IF NOT EXISTS idx_email_followups_date ON email_followups(followup_date, followup_status);
CREATE INDEX IF NOT EXISTS idx_email_history_job ON email_application_history(email_job_id);
