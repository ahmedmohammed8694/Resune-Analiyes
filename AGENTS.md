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

---

## Prompt Trigger: "Job Apply" (`apply job` / `job apply`)

Whenever the user writes **`apply job`** or **`job apply`**, run the **Job Apply** workflow:

- **Candidate details (always use in applications & outreach):**
  - Email: `mdahmed08061994@gmail.com`
  - Phone / WhatsApp: `+91-9014008694`
  - Portfolio: `https://ahmed-com.mdahmed08061994-3ea.workers.dev/`
- **Local portal database:** `d:\My Applications\Resune Analiyes\portals.json`
  - Maintains two lists: `Indian` and `International`.
  - Whenever the user enters a new portal under `Others`, save it to the matching list (case- and whitespace-insensitive duplicate check) so it appears next time.
- **Interactive form file:** `d:\My Applications\Resune Analiyes\job_apply_form.html`
- **Part 1 — Show ALL 5 fields together INLINE in chat FIRST using `<agent-embed>` (do NOT search or apply until submitted; never split into separate back-and-forth turns):**
  - On `apply job`, `job apply`, or `run apply job`: copy `d:\My Applications\Resune Analiyes\job_apply_form.html` into the current conversation's artifact directory with `ArtifactMetadata` (`UserFacing: true`, `RequestFeedback: false`) if not already there, then embed it directly in chat with `<agent-embed src="file:///<artifact_dir>/job_apply_form.html"></agent-embed>` so the user can fill out all 5 fields inline.
  1. `portal_category` (required): `Indian` or `International`
  2. `Portals` (multi-select from `portals.json` for the chosen category + `Others`)
  3. `Other portal name` (text entry, only if `Others` is selected — save to `portals.json` without duplicates when the submission is pasted back)
  4. `Job count per portal` (whole number ≥ 1, one line per selected portal — **no default counts**; never assume a quota, always use only the exact numbers the user enters in the form)
  5. `Optional`: target job role, location, work mode (`remote`, `hybrid`, `onsite`), experience level (defaults to resume if blank)
- **Part 2 — After form submission:**
  1. Review latest resume in project folder (`resumes/Resume_Updated.pdf`).
  2. Check Cloudflare D1 (`GET /api/applications`) for duplicates, then search active, recent jobs on each selected portal.
  3. Read full JD and extract any HR email/phone numbers.
  4. Estimate ATS match score and skip low-match roles.
  5. Use existing resume by default (customize only from real experience, never fabricate).
  6. Submit up to exact requested count per portal (stop on a portal if blocked/login/CAPTCHA/shortfall, report, and continue with others).
  7. Direct HR outreach (once per contact per job; skip if none found or opted out): email from `mdahmed08061994@gmail.com` with resume + phone + portfolio, or polite WhatsApp message referencing role & portal + email + phone + portfolio.
  8. Immediately sync every evaluated job (`Applied` / `Skipped` / `Failed` / `Needs-my-input`) to Cloudflare D1 **and** save a summary table report file in the project folder with requested vs. completed counts per portal.

