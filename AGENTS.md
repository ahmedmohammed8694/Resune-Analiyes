# Workspace Rules — Job Application Automation

## Mandatory Automatic Cloudflare D1 Database Sync (Always On)

Whenever applying to or evaluating **any job on any website** (LinkedIn, Naukri, Indeed, Glassdoor, Foundit, Wellfound, international portals, company career pages, email, or WhatsApp), **automatically update the Cloudflare D1 database every time**, even if the user does not mention the database in their prompt.

- **Endpoint:** `https://resune-analiyes.jobs-4b5.workers.dev/api/applications`
- **Before applying:** `GET /api/applications` to prevent applying to duplicate jobs/companies.
- **Immediately after each job (Applied / Skipped / Pending):** `POST /api/applications` with all matching schema fields:
  - `job_id_hash` (unique key, e.g. `linkedin_<id>`, `naukri_<id>`, or `<platform>_<date>_<slug>`)
  - `application_date` (`YYYY-MM-DD`, IST)
  - `platform`
  - `job_title`
  - `company_name`
  - `location`
  - `job_url`
  - `full_jd_summary`
  - `initial_ats_score`
  - `final_ats_score`
  - `resume_version_used`
  - `application_method`
  - `status` (`Applied` | `Skipped` | `External Portal Pending` | `Needs-my-input`)
  - `recruiter_name`, `recruiter_email`, `recruiter_phone`
  - `email_sent_status`, `whatsapp_sent_status`
  - `form_questions_answers`, `screening_qa_logs` (when applicable)
  - `notes` (include shortlist chance, screening highlights, skip reason, etc.)
  - `portal_category` (`Indian Job` | `International Job`)
  - `country`
- **End-of-run verification:** Run `GET /api/applications` and confirm every job applied or skipped in the run is present in D1 before reporting completion.
- **Transport note:** On Windows, use PowerShell `Invoke-RestMethod` / `Invoke-WebRequest` if Python `urllib` receives Cloudflare `403`.
