import os
import shutil
import subprocess
import tempfile

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
OUT_DIR = r"d:\My Applications\Resune Analiyes\resumes"
os.makedirs(OUT_DIR, exist_ok=True)


def build_pdf(filename: str, html_body: str, page_size: str = "Letter") -> str:
    html = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
@page {{ size: {page_size}; margin: 0.45in 0.55in; }}
body {{ font-family: Calibri, Arial, sans-serif; font-size: 9.5pt; line-height: 1.28; color: #111; margin: 0; }}
h1 {{ font-size: 16pt; margin: 0 0 2px 0; text-align: center; letter-spacing: 0.5px; color: #1b365d; }}
.sub {{ text-align: center; font-size: 9.2pt; margin-bottom: 8px; color: #222; }}
h2 {{ font-size: 10pt; margin: 8px 0 3px 0; border-bottom: 1px solid #1b365d; color: #1b365d; text-transform: uppercase; letter-spacing: 0.4px; }}
p {{ margin: 2px 0 4px 0; }}
.role {{ font-weight: bold; margin-top: 4px; }}
ul {{ margin: 2px 0 4px 16px; padding: 0; }}
li {{ margin-bottom: 1.5px; }}
</style></head><body>
{html_body}
</body></html>"""
    html_path = os.path.join(OUT_DIR, f"_{filename}.html")
    pdf_path = os.path.join(OUT_DIR, filename)
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)
    tmp_dir = tempfile.mkdtemp(prefix="chrome_pdf_")
    try:
        subprocess.run(
            [CHROME, "--headless", "--disable-gpu", f"--user-data-dir={tmp_dir}", "--no-pdf-header-footer", f"--print-to-pdf={pdf_path}", html_path],
            check=True,
        )
    finally:
        if os.path.exists(html_path):
            os.remove(html_path)
        shutil.rmtree(tmp_dir, ignore_errors=True)
    return pdf_path


GLOBAL_BODY = """
<h1>MOHAMMED AHMED</h1>
<div class="sub">Customer Success &amp; Client Operations | EdTech, SaaS &amp; IT Support<br>
Hyderabad, India (Open to Remote &amp; Relocation) | +91-9014008694 | mdahmed08061994@gmail.com | linkedin.com/in/ma8694</div>
<h2>Professional Summary</h2>
<p>Client-facing Customer Success and Operations specialist with 8+ years of total experience, including 5+ years in EdTech and SaaS. Most recently managed 15 enterprise and academic partners supporting 15,000+ learners (97% on-time milestone delivery), and previously sustained a 95% renewal rate across 200+ student accounts. Skilled in client onboarding, renewals, churn tracking, escalation management, and IT service operations using HubSpot CRM, ServiceNow, Active Directory, Microsoft 365, Excel, and Google Sheets.</p>
<h2>Core Skills</h2>
<p><b>Customer Success:</b> Client Onboarding, Account Retention &amp; Renewals, Churn Tracking, Upselling &amp; Expansion, Escalation Management, NPS &amp; CSAT, Stakeholder Communication<br>
<b>Delivery:</b> Program Planning, Milestone Tracking, Cross-Team Coordination, Process Design, Risk &amp; Issue Tracking<br>
<b>Tools &amp; Platforms:</b> HubSpot CRM, Freshdesk, Excel (Advanced), Google Sheets, Power BI, Looker Studio, Cloudflare (Pages, D1, R2), Firebase Auth, Python<br>
<b>IT Operations &amp; Cloud:</b> Microsoft 365 (M365), Azure Fundamentals, Virtual Desktop, Active Directory, Incident Management, ServiceNow</p>
<h2>Professional Experience</h2>
<div class="role">Client Relationship Manager | Iamneo.ai | Mar 2025 – Aug 2026</div>
<ul>
<li>Managed IT upskilling and assessment programs for 15 enterprise and academic partners across Andhra Pradesh and Telangana, supporting 15,000+ learners.</li>
<li>Delivered 97% of program milestones on schedule by aligning client requirements, running regular progress reviews, and tracking cross-team deliverables.</li>
<li>Simplified learner intake and partner communication workflows to speed up institutional onboarding.</li>
<li>Consolidated milestone tracking from scattered spreadsheets into a single shared reporting tracker, reducing missed deadlines across delivery teams.</li>
</ul>
<div class="role">Relationship Manager | Turito Inc., Hyderabad | May 2024 – Feb 2025</div>
<ul>
<li>Owned EdTech client accounts through regular account reviews and CSAT/NPS feedback tracking to maintain retention and satisfaction.</li>
<li>Built automated follow-up workflows in HubSpot CRM, reducing manual outreach effort and standardizing response timelines.</li>
<li>Drove account reviews to surface upsell and expansion opportunities.</li>
</ul>
<div class="role">Senior Student Account Manager | Vedantu Innovations Pvt. Ltd., Hyderabad | Nov 2020 – Feb 2024</div>
<ul>
<li>Managed 200+ active student accounts—tracking engagement, progress, and churn risk—and sustained a 95% renewal rate through structured mentoring and proactive outreach.</li>
<li>Flagged at-risk accounts early and ran proactive retention check-ins with students and parents.</li>
<li>Built Excel and Google Sheets tracking dashboards for academic and content teams to monitor student outcomes.</li>
<li>Partnered with academic, content, and tech teams to resolve escalations and keep account delivery on schedule.</li>
</ul>
<div class="role">Sales &amp; Business Development Associate (Insurance) | Destination Insurance Web Aggregators | Nov 2019 – Oct 2020</div>
<ul><li>Advised clients on insurance plans, coverage, and claims while maintaining a 98% customer satisfaction score (concurrent with MCA).</li></ul>
<div class="role">Customer Care Executive | Tata Business Support Services Pvt. Ltd. | Apr 2016 – Apr 2018</div>
<ul><li>Resolved inbound customer queries in line with defined SLAs and quality feedback standards (partly concurrent with MCA).</li></ul>
<h2>Projects</h2>
<p><b>Midnight Stories (Live, 2026):</b> Anonymous story-sharing platform with login, sorting, and book library built on Cloudflare Pages, D1, and R2 (midnightstories.dpdns.org).<br>
<b>PC Bazaar (PCB) (In development, 2026):</b> Local PC hardware classifieds marketplace with city/pincode search and Firebase Auth login, built on Cloudflare.</p>
<h2>Education</h2>
<p><b>Master of Computer Applications (MCA)</b> | Deccan College of Engineering &amp; Technology, Hyderabad | 2017 – 2020<br>
<b>B.Sc. (Mathematics &amp; Computer Science)</b> | Anwar-ul-Uloom Degree College, Hyderabad | 2013 – 2016</p>
"""

if __name__ == "__main__":
    p = build_pdf("Resume_Global_Remote.pdf", GLOBAL_BODY, "Letter")
    print("Generated:", p, os.path.getsize(p))
