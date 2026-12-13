-- WhatsApp Jobs Apply Module Migration (Central D1 Database)
-- Preserves all existing job portal and email tables & records.

CREATE TABLE IF NOT EXISTS whatsapp_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id TEXT UNIQUE NOT NULL,
  group_name TEXT NOT NULL,
  is_authorised INTEGER DEFAULT 1,
  notes TEXT DEFAULT '',
  last_scanned_at TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_job_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id TEXT UNIQUE NOT NULL,
  group_id TEXT DEFAULT '',
  group_name TEXT DEFAULT '',
  sender_name TEXT DEFAULT '',
  sender_number TEXT DEFAULT '',
  message_date TEXT NOT NULL DEFAULT '',
  message_time TEXT NOT NULL DEFAULT '',
  message_timestamp TEXT NOT NULL DEFAULT '',
  message_type TEXT DEFAULT 'Text',
  original_message TEXT DEFAULT '',
  original_caption TEXT DEFAULT '',
  is_forwarded INTEGER DEFAULT 0,
  message_category TEXT DEFAULT 'Other',
  is_job_related INTEGER DEFAULT 0,
  processed INTEGER DEFAULT 0,
  error_details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_job_attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id TEXT NOT NULL,
  file_name TEXT DEFAULT '',
  file_type TEXT DEFAULT 'image',
  mime_type TEXT DEFAULT '',
  file_size INTEGER DEFAULT 0,
  image_hash TEXT DEFAULT '',
  storage_ref TEXT DEFAULT '',
  ocr_status TEXT DEFAULT 'Pending',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_ocr_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attachment_id INTEGER DEFAULT NULL,
  message_id TEXT NOT NULL,
  ocr_text TEXT DEFAULT '',
  ocr_confidence REAL DEFAULT 0,
  extracted_emails_json TEXT DEFAULT '[]',
  extracted_phones_json TEXT DEFAULT '[]',
  extracted_urls_json TEXT DEFAULT '[]',
  extracted_qr_urls_json TEXT DEFAULT '[]',
  needs_manual_verification INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id TEXT NOT NULL,
  job_hash TEXT UNIQUE NOT NULL,
  group_id TEXT DEFAULT '',
  group_name TEXT DEFAULT '',
  message_date TEXT DEFAULT '',
  message_time TEXT DEFAULT '',
  sender_name TEXT DEFAULT '',
  sender_number TEXT DEFAULT '',
  message_type TEXT DEFAULT 'Text',
  original_message TEXT DEFAULT '',
  original_attachment TEXT DEFAULT '',
  original_caption TEXT DEFAULT '',
  ocr_extracted_text TEXT DEFAULT '',
  ocr_confidence REAL DEFAULT 0,
  job_reference_id TEXT DEFAULT '',
  advertisement_reference TEXT DEFAULT '',
  company_name TEXT DEFAULT '',
  consultancy_name TEXT DEFAULT '',
  job_role TEXT DEFAULT '',
  department TEXT DEFAULT '',
  job_location TEXT DEFAULT '',
  work_mode TEXT DEFAULT 'On-site',
  employment_type TEXT DEFAULT 'Full-time',
  experience_required TEXT DEFAULT '',
  salary_offered TEXT DEFAULT '',
  qualification TEXT DEFAULT '',
  required_skills TEXT DEFAULT '',
  job_description TEXT DEFAULT '',
  shift_details TEXT DEFAULT '',
  working_days TEXT DEFAULT '',
  notice_period TEXT DEFAULT '',
  hr_name TEXT DEFAULT '',
  hr_email TEXT DEFAULT '',
  hr_mobile TEXT DEFAULT '',
  whatsapp_number TEXT DEFAULT '',
  application_link TEXT DEFAULT '',
  application_deadline TEXT DEFAULT '',
  referral_name TEXT DEFAULT '',
  referral_code TEXT DEFAULT '',
  interview_venue TEXT DEFAULT '',
  interview_date TEXT DEFAULT '',
  interview_time TEXT DEFAULT '',
  eligibility_status TEXT DEFAULT 'Under Review',
  eligibility_reason TEXT DEFAULT '',
  ats_score REAL DEFAULT 0,
  matching_skills TEXT DEFAULT '',
  missing_skills TEXT DEFAULT '',
  selected_resume TEXT DEFAULT 'Resume_Updated.pdf',
  customised_resume TEXT DEFAULT '',
  cover_letter TEXT DEFAULT '',
  application_method TEXT DEFAULT 'WhatsApp',
  application_status TEXT DEFAULT 'Job Extracted',
  approval_status TEXT DEFAULT 'Pending Approval',
  duplicate_status TEXT DEFAULT 'Unique',
  duplicate_reason TEXT DEFAULT '',
  original_application_id INTEGER DEFAULT NULL,
  is_suspicious INTEGER DEFAULT 0,
  error_details TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_recruiters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hr_name TEXT DEFAULT '',
  hr_email TEXT DEFAULT '',
  hr_mobile TEXT DEFAULT '',
  whatsapp_number TEXT DEFAULT '',
  company_name TEXT DEFAULT '',
  consultancy_name TEXT DEFAULT '',
  is_verified INTEGER DEFAULT 1,
  is_suspicious INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_job_references (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER NOT NULL,
  message_id TEXT NOT NULL,
  job_reference_id TEXT DEFAULT '',
  advertisement_reference TEXT DEFAULT '',
  group_name TEXT DEFAULT '',
  advertisement_date TEXT DEFAULT '',
  recruitment_campaign TEXT DEFAULT '',
  referral_code TEXT DEFAULT '',
  walkin_date TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_recruiter_instructions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER UNIQUE NOT NULL,
  instructions_text TEXT DEFAULT '',
  requested_details_json TEXT DEFAULT '[]',
  required_email_subject TEXT DEFAULT '',
  required_message_format TEXT DEFAULT '',
  preferred_channel TEXT DEFAULT 'Auto',
  do_not_call INTEGER DEFAULT 0,
  attach_cover_letter INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_ats_analysis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER UNIQUE NOT NULL,
  ats_score REAL DEFAULT 0,
  recommended_resume TEXT DEFAULT 'Resume_Updated.pdf',
  matching_skills TEXT DEFAULT '',
  missing_skills TEXT DEFAULT '',
  ats_report_json TEXT DEFAULT '{}',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER UNIQUE NOT NULL,
  application_method TEXT DEFAULT 'WhatsApp',
  application_status TEXT DEFAULT 'Pending Approval',
  application_date TEXT DEFAULT '',
  application_reference_id TEXT DEFAULT '',
  approval_status TEXT DEFAULT 'Pending Approval',
  email_sent_status TEXT DEFAULT 'Not Sent',
  whatsapp_sent_status TEXT DEFAULT 'Not Sent',
  resume_attachment_status TEXT DEFAULT 'Pending',
  recruiter_response TEXT DEFAULT '',
  interview_status TEXT DEFAULT '',
  interview_date TEXT DEFAULT '',
  interview_venue TEXT DEFAULT '',
  submission_confirmation TEXT DEFAULT '',
  direct_email_link TEXT DEFAULT '',
  direct_whatsapp_link TEXT DEFAULT '',
  error_details TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_generated_emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER UNIQUE NOT NULL,
  recipient_name TEXT DEFAULT '',
  recipient_email TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  email_body TEXT DEFAULT '',
  email_reference_text TEXT DEFAULT '',
  attachment_name TEXT DEFAULT '',
  validation_status TEXT DEFAULT 'Valid',
  validation_errors TEXT DEFAULT '',
  email_sent_status TEXT DEFAULT 'Drafted',
  sent_at TEXT DEFAULT '',
  gmail_sent_id TEXT DEFAULT '',
  error_details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_generated_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER UNIQUE NOT NULL,
  recipient_name TEXT DEFAULT '',
  recipient_number TEXT DEFAULT '',
  message_body TEXT DEFAULT '',
  whatsapp_reference_text TEXT DEFAULT '',
  attachment_name TEXT DEFAULT '',
  validation_status TEXT DEFAULT 'Valid',
  validation_errors TEXT DEFAULT '',
  whatsapp_sent_status TEXT DEFAULT 'Drafted',
  sent_at TEXT DEFAULT '',
  error_details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_email_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER NOT NULL,
  generated_email_id INTEGER DEFAULT NULL,
  recipient_email TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  status TEXT DEFAULT 'Sent',
  gmail_message_id TEXT DEFAULT '',
  sent_at TEXT DEFAULT (datetime('now')),
  error_details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_sent_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER NOT NULL,
  generated_message_id INTEGER DEFAULT NULL,
  recipient_number TEXT DEFAULT '',
  message_body TEXT DEFAULT '',
  status TEXT DEFAULT 'Sent',
  sent_at TEXT DEFAULT (datetime('now')),
  error_details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_job_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER UNIQUE NOT NULL,
  selected_resume TEXT DEFAULT 'Resume_Updated.pdf',
  customised_resume_name TEXT DEFAULT '',
  customised_resume_content TEXT DEFAULT '',
  cover_letter_content TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER NOT NULL,
  followup_number INTEGER DEFAULT 1,
  followup_date TEXT NOT NULL,
  followup_status TEXT DEFAULT 'Pending Approval',
  followup_subject TEXT DEFAULT '',
  followup_body TEXT DEFAULT '',
  stopped_reason TEXT DEFAULT '',
  sent_at TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_duplicates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER NOT NULL,
  job_hash TEXT DEFAULT '',
  duplicate_source TEXT DEFAULT '',
  original_application_id INTEGER DEFAULT NULL,
  duplicate_reason TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_application_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  whatsapp_job_id INTEGER NOT NULL,
  old_status TEXT DEFAULT '',
  new_status TEXT NOT NULL,
  reason TEXT DEFAULT '',
  actor TEXT DEFAULT 'System',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_execution_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_type TEXT NOT NULL DEFAULT 'On-Demand',
  command_text TEXT DEFAULT '',
  date_from TEXT DEFAULT '',
  date_to TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Success',
  groups_scanned INTEGER DEFAULT 0,
  messages_read INTEGER DEFAULT 0,
  job_messages_found INTEGER DEFAULT 0,
  images_processed INTEGER DEFAULT 0,
  ocr_successful INTEGER DEFAULT 0,
  ocr_failed INTEGER DEFAULT 0,
  jobs_extracted INTEGER DEFAULT 0,
  duplicates_skipped INTEGER DEFAULT 0,
  errors_count INTEGER DEFAULT 0,
  details TEXT DEFAULT '',
  started_at TEXT DEFAULT (datetime('now')),
  finished_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_scan_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id TEXT DEFAULT '',
  group_name TEXT DEFAULT '',
  date_from TEXT DEFAULT '',
  date_to TEXT DEFAULT '',
  messages_count INTEGER DEFAULT 0,
  jobs_found INTEGER DEFAULT 0,
  status TEXT DEFAULT 'Completed',
  scanned_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_settings (
  key TEXT PRIMARY KEY,
  value TEXT DEFAULT '',
  updated_at TEXT DEFAULT (datetime('now'))
);
