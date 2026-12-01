# Full Job Auto-Apply Workflow

## 1. Startup & Mode Selection Gate (Mandatory)
Before starting any job application session, **always ask the user**:
> **Which job portals should we apply on today?**
> 1. **Indian Job Portals** (Indian portals only)
> 2. **International Job Portals** (International portals only — specify target country/region or All)

- If **Indian** is selected → apply strictly on the **Indian Job Portals** list below.
- If **International** is selected → apply strictly on the **International Job Portals** list below.
- In Cloudflare D1 (`https://resune-analiyes.jobs-4b5.workers.dev` via `POST /api/applications`) and Google Sheet `Job_Tracker` (`portal_category` column `U`), log every row as either `Indian Job` or `International Job`.

---

## 2. PC Control, Resume Uploading & Chrome Access Rules
- **Resume Uploading:** Take full PC control to prepare, tailor, and upload `Resume_Updated.pdf` (ask user approval only if a new skill, command, or system/MCP setting needs to be changed).
- **Google Chrome Remote Debugging:** Obtain Chrome remote debugging approval via `chrome://inspect/#remote-debugging` (`--autoConnect`) every time.
- **Candidate Profile Integrity:** Use Mohammed Ahmed's verified resume details (`Iamneo.ai`, `Turito Inc.`, `Vedantu Innovations Pvt. Ltd.`, `Destination Insurance Web Aggregators`, `Tata Business Support Services`; `7 LPA -> 8 LPA`; Immediate Joiner; `MCA 2020`; `+91-9014008694`; `ahmed.mohammed8694@gmail.com`; `https://www.linkedin.com/in/ma8694`). Update every portal's profile to match `Resume_Updated.docx` / `Resume_Updated.pdf` before applying.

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

## 4. International Job Portals List

### Global (Use for Every Country)
- **LinkedIn:** Best option for Client Relationship, Account Management, and Customer Success roles. Set location filter to target country and turn on "Open to Work" for recruiters.
- **Indeed:** Use country-specific versions (`sg.indeed.com`, `jp.indeed.com`, `ae.indeed.com`, etc.).
- **Glassdoor:** Use for salary checks and company reviews.

### Singapore
- **MyCareersFuture** (official government portal — employers must advertise here before hiring foreigners on an Employment Pass)
- **JobStreet / JobsDB**, **Glints**, **FastJobs**

### Malaysia
- **JobStreet Malaysia** (largest portal)
- **Hiredly**, **Maukerja**, **Indeed Malaysia**

### Thailand
- **JobsDB Thailand** (main portal)
- **ThaiVisa job board** (small, expat roles)
- *(Note: JobThai and JobsBKK are mostly Thai-language; focus on English-only IT, BPO, education, and international company roles.)*

### Indonesia
- **JobStreet Indonesia**, **Glints**, **Kalibrr**
- *(Note: Karir.com and TopKarir are mostly local-language; foreigner hiring requires specific skills and company-sponsored work permit / KITAS.)*

### Japan
- **LinkedIn**, **Wantedly**
- **GaijinPot Jobs** (English-friendly)
- **Daijob**, **CareerCross** (bilingual roles)
- **Japan Dev**, **TokyoDev** (tech roles only)
- **Recruiters:** Robert Walters, Michael Page, Hays, Pasona
- *(Note: Japanese JLPT N2+ is a big advantage for non-tech roles.)*

### Luxembourg
- **Jobs.lu**, **Moovijob** (main local portals)
- **ADEM** (national employment agency), **EURES**
- **LinkedIn** (strong for finance, banking, and IT)
- *(Note: Requires employer sponsorship via EU Blue Card or highly-skilled worker permit.)*

### Gulf Countries (UAE, Saudi Arabia, Qatar, Kuwait, Oman, Bahrain)
- **Bayt** (largest Gulf portal)
- **NaukriGulf**
- **GulfTalent** (mid to senior professionals)
- **Dubizzle Jobs** (UAE only)
- **LinkedIn** & **Indeed** (strong in UAE and Saudi Arabia)
- **Qatar Living Jobs** (Qatar only)

### International Application Rules & Tips
1. **Avoid scams:** Genuine employers never charge for visas, interviews, or "job guarantees." Verify agents on India's **eMigrate** portal.
2. **Tailor CV per country:** Gulf & Southeast Asia accept a 1–2 page CV with photo & nationality; Japan uses Japanese formats; Luxembourg follows European CV style.
3. **Keywords:** `"Account Manager"`, `"Client Success Manager"`, `"Customer Success"`, `"Relationship Manager"` — highlight EdTech, SaaS, and retention metrics.
4. **Visa sponsorship:** Filter/search for `"visa sponsorship"` or `"relocation support"`.
5. **Go direct:** Check MNC official career pages directly before/alongside portals.
