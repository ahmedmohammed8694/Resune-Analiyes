# Job Application Analytics — Looker Project

Standardized LookML project built using the Google `looker-skills` architecture (`looker-architect`, `lookml-model`, `lookml-explore`, `lookml-view`, `lookml-fields`, `lookml-tests`, and `creating-looker-dashboard`).

## Structure
- `manifest.lkml` — Project constants (`CONNECTION_NAME`)
- `job_analytics.model.lkml` — Model definition, hourly `datagroup`, and includes
- `views/raw/applications.view.lkml` — 1:1 raw table mapping for D1 `applications`
- `views/refined/applications_rfn.view.lkml` — Business logic, normalized dimensions (`platform_clean`, `portal_category_clean`), safe-math measures (`interview_rate`, `avg_final_ats_score`), and `detail_fields` drill set
- `explores/applications.explore.lkml` — Modular Explore definition
- `tests/applications.test.lkml` — Primary key uniqueness test
- `dashboards/job_application_analytics.dashboard.lookml` — 24-column `newspaper` layout dashboard

## Live Google Looker Studio Equivalent
Your live editable Looker Studio dashboard (connected to Cloudflare D1 via Google Sheets + Apps Script hourly sync) is available at:
https://datastudio.google.com/u/2/reporting/8f081407-b105-49b1-94c2-b3e9d0467abe/page/wvXFG
