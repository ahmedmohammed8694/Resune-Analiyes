# Full Job Auto-Apply Workflow

## 1. Startup & Mode Selection Gate (Mandatory)
Use the mode the user explicitly requests. If no mode is specified, ask:
> **Which job portals should we apply on today?**
> 1. **Indian Job Portals** (Indian portals only)
> 2. **International Job Portals** (International portals only — specify target country/region or All)

- If **Indian** is selected → apply strictly on the **Indian Job Portals** list below.
- If the user asks to apply for **International** jobs, follow Section 4 in order. If the user names specific countries or regions, run only those entries in the order shown.
- In Cloudflare D1 (`https://resune-analiyes.jobs-4b5.workers.dev` via `POST /api/applications`) and Google Sheet `Job_Tracker` (`portal_category` column `U`), log every row as either `Indian Job` or `International Job`.

---

## 2. PC Control, Resume Uploading & Chrome Access Rules
- **Resume Uploading:** Use `Resume_Updated.pdf` as the source résumé. For international applications, prepare and upload the country-specific résumé described in Section 4.
- **Google Chrome Remote Debugging:** Obtain Chrome remote debugging approval via `chrome://inspect/#remote-debugging` (`--autoConnect`) every time.
- **Candidate Profile Integrity:** Use `Resume_Updated.pdf` for Mohammed Ahmed's profile and application details. Ask the user for any required detail missing from the résumé. Use the international signup and phone details in Section 4 for the relevant fields.

---

## 3. Indian Job Portals List (11 Portals, Quota: 95)
*(Removed: HackerEarth / HackerRank, We Work Remotely)*

| # | Portal | Target Quota |
|---:|---|---:|
| 1 | LinkedIn | 15 |
| 2 | Naukri | 20 |
| 3 | Indeed | 10 |
| 4 | Glassdoor | 10 |
| 5 | Foundit | 10 |
| 6 | TimesJobs | 5 |
| 7 | Wellfound | 5 |
| 8 | Instahyre | 5 |
| 9 | Cutshort | 5 |
| 10 | Hirist.tech | 5 |
| 11 | YC Work at a Startup | 5 |

---

## 4. International Job Application Workflow

When the user asks to apply internationally, work through the table from top to bottom, one entry at a time. A full run targets **35 submitted applications**, with **five per row** across its listed portals. Global is a separate batch. The Gulf countries share one batch.

| Country or region | Application target | Portals |
|---|---:|---|
| Global | 5 | LinkedIn, Indeed, Glassdoor |
| Singapore | 5 | MyCareersFuture, JobStreet, JobsDB, FastJobs |
| Malaysia | 5 | JobStreet Malaysia, Hiredly, Maukerja, Indeed Malaysia |
| Indonesia | 5 | JobStreet Indonesia, Kalibrr |
| Japan | 5 | LinkedIn, Wantedly, GaijinPot Jobs, Daijob, CareerCross, Japan Dev, TokyoDev |
| Luxembourg | 5 | Jobs.lu, Moovijob, ADEM, EURES, LinkedIn |
| Gulf countries (UAE, Saudi Arabia, Qatar, Kuwait, Oman, Bahrain) | 5 | Bayt, NaukriGulf, GulfTalent, LinkedIn, Indeed, Dubizzle Jobs (UAE), Qatar Living Jobs (Qatar) |

### Steps for each batch

1. Identify the actual destination country for each role. Before signing up on a portal for that country, check current local résumé conventions using reliable sources, such as public employment services and the portal's own guidance. Check language, length, layout, file type, and any employer-specific instructions.
2. Create a country-specific résumé from `Resume_Updated.pdf` and save it under a country-specific filename. Use verified details from the source résumé and tailor the presentation to local conventions. Ask the user for any required information missing from the résumé before filling that field or submitting the affected application. Prepare the résumé for the destination country even when the listing appears in the Global or Gulf batch.
3. For first-time signup, use **Continue with Google** with `mdahmed08061994@gmail.com`. Use `+91-9014008694` for phone fields. Use the existing account on return visits. If Google signup is unavailable or the portal rejects the phone number, report the blocker and continue with another listed portal where possible.
4. Upload the résumé for the destination country to the portal profile or application form. Look for relevant roles such as Account Manager, Client Success Manager, Customer Success, and Relationship Manager. Check eligibility and look for visa sponsorship or relocation support where needed. Skip listings that request payment for an interview, visa, or job guarantee.
5. Check the application tracker and portal history for duplicates. Submit eligible applications through jobs sourced from the listed portals, including employer career pages reached through those listings. Count each confirmed submission once, including across batches. Log each submission as `International Job` in Cloudflare D1 and the Google Sheet, as described in Section 1.
6. Move to the next row after five confirmed submissions or after exhausting the viable listings and portals for the current row. Report the submitted count and any shortfall or blocker for each batch.

---

## 5. Mandatory Automatic D1 Database Sync (Default for Every Website)
Always log every evaluated job (**Applied**, **Skipped**, or **Needs-my-input**) from **any website or portal** to Cloudflare D1 (`https://resune-analiyes.jobs-4b5.workers.dev/api/applications`), **even if the user does not mention the database in their prompt**:

1. **Duplicate check first:** Query `GET /api/applications` before applying.
2. **Real-time logging:** Call `POST /api/applications` immediately after each submission or skip decision (do not defer until the end of the run).
3. **Full schema fields:** Populate `job_id_hash`, `application_date` (`YYYY-MM-DD` IST), `platform`, `job_title`, `company_name`, `location`, `job_url`, `full_jd_summary`, `initial_ats_score`, `final_ats_score`, `resume_version_used`, `application_method`, `status`, `recruiter_name`, `recruiter_email`, `recruiter_phone`, `email_sent_status`, `whatsapp_sent_status`, `form_questions_answers`, `screening_qa_logs`, `notes`, `portal_category` (`Indian Job` / `International Job`), and `country`.
4. **End-of-run verification:** Re-query `GET /api/applications` and confirm all today's counts by platform and status before replying to the user.
5. **Transport note:** On Windows, use PowerShell `Invoke-RestMethod` / `Invoke-WebRequest` if Python `urllib` gets Cloudflare `403`.

