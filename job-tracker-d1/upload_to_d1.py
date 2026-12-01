import csv
import json
import urllib.request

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

ok_count = 0
for row in reader:
    if not row or not row[0].strip():
        continue
    row = row + [""] * max(0, 21 - len(row))
    payload = {
        "job_id_hash": row[0].strip(),
        "application_date": row[1].strip(),
        "platform": row[2].strip(),
        "job_title": row[3].strip(),
        "company_name": row[4].strip(),
        "location": row[5].strip(),
        "job_url": row[6].strip(),
        "full_jd_summary": row[7].strip(),
        "initial_ats_score": num(row[8]),
        "final_ats_score": num(row[9]),
        "resume_version_used": row[10].strip(),
        "application_method": row[11].strip(),
        "status": row[12].strip() or "Applied",
        "form_questions_answers": row[13].strip(),
        "recruiter_name": row[14].strip(),
        "recruiter_email": row[15].strip(),
        "email_sent_status": row[16].strip(),
        "recruiter_phone": row[17].strip(),
        "whatsapp_sent_status": row[18].strip(),
        "notes": row[19].strip(),
        "portal_category": row[20].strip() or "Indian Job",
    }
    req = urllib.request.Request(
        "https://resune-analiyes.jobs-4b5.workers.dev/api/applications",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        res = json.loads(resp.read().decode("utf-8"))
        if res.get("ok"):
            ok_count += 1

print(f"Uploaded {ok_count} rows to Cloudflare D1")
