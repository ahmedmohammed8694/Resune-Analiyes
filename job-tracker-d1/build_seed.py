import csv

def esc(s):
    return (s or "").replace("'", "''").strip()

def num(s):
    s = (s or "").replace("%", "").strip()
    try:
        v = float(s)
        if 0 < v <= 1:
            v = round(v * 100, 1)
        return v
    except Exception:
        return 0.0

lines = open(r"d:\My Applications\Resune Analiyes\job_tracker_full_export.tsv", encoding="utf-8-sig").read().splitlines()
reader = csv.reader(lines, delimiter="\t")
hdr = next(reader)
stmts = []
for row in reader:
    if not row or not row[0].strip():
        continue
    row = row + [""] * max(0, 21 - len(row))
    vals = [
        f"'{esc(row[0])}'",
        f"'{esc(row[1])}'",
        f"'{esc(row[2])}'",
        f"'{esc(row[3])}'",
        f"'{esc(row[4])}'",
        f"'{esc(row[5])}'",
        f"'{esc(row[6])}'",
        f"'{esc(row[7])}'",
        str(num(row[8])),
        str(num(row[9])),
        f"'{esc(row[10])}'",
        f"'{esc(row[11])}'",
        f"'{esc(row[12] or 'Applied')}'",
        f"'{esc(row[13])}'",
        f"'{esc(row[14])}'",
        f"'{esc(row[15])}'",
        f"'{esc(row[16])}'",
        f"'{esc(row[17])}'",
        f"'{esc(row[18])}'",
        f"'{esc(row[19])}'",
        f"'{esc(row[20] or 'Indian Job')}'"
    ]
    stmts.append(
        "INSERT OR REPLACE INTO applications (job_id_hash, application_date, platform, job_title, company_name, location, job_url, full_jd_summary, initial_ats_score, final_ats_score, resume_version_used, application_method, status, form_questions_answers, recruiter_name, recruiter_email, email_sent_status, recruiter_phone, whatsapp_sent_status, notes, portal_category) VALUES ("
        + ", ".join(vals)
        + ");"
    )

open(r"d:\My Applications\Resune Analiyes\job-tracker-d1\seed.sql", "w", encoding="utf-8").write("\n".join(stmts) + "\n")
print(f"Generated {len(stmts)} INSERT statements in seed.sql")
