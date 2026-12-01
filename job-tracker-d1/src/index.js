export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    try {
      if (path === "/api/applications" && request.method === "GET") {
        const { where, params } = buildFilters(url.searchParams);
        const sql = `SELECT * FROM applications ${where} ORDER BY application_date DESC, id DESC`;
        const { results } = await env.DB.prepare(sql).bind(...params).all();
        return json({ ok: true, count: results.length, data: results });
      }

      if (path === "/api/applications" && request.method === "POST") {
        const body = await request.json();
        const hash = body.job_id_hash || `manual_${Date.now()}`;
        const stmt = `INSERT INTO applications (
          job_id_hash, application_date, platform, job_title, company_name, location, job_url,
          full_jd_summary, initial_ats_score, final_ats_score, resume_version_used, application_method,
          status, form_questions_answers, recruiter_name, recruiter_email, email_sent_status,
          recruiter_phone, whatsapp_sent_status, notes, portal_category
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(job_id_hash) DO UPDATE SET
          application_date=excluded.application_date,
          platform=excluded.platform,
          job_title=excluded.job_title,
          company_name=excluded.company_name,
          location=excluded.location,
          job_url=excluded.job_url,
          full_jd_summary=excluded.full_jd_summary,
          initial_ats_score=excluded.initial_ats_score,
          final_ats_score=excluded.final_ats_score,
          resume_version_used=excluded.resume_version_used,
          application_method=excluded.application_method,
          status=excluded.status,
          form_questions_answers=excluded.form_questions_answers,
          recruiter_name=excluded.recruiter_name,
          recruiter_email=excluded.recruiter_email,
          email_sent_status=excluded.email_sent_status,
          recruiter_phone=excluded.recruiter_phone,
          whatsapp_sent_status=excluded.whatsapp_sent_status,
          notes=excluded.notes,
          portal_category=excluded.portal_category,
          updated_at=datetime('now')`;
        const res = await env.DB.prepare(stmt).bind(
          hash,
          body.application_date || new Date().toISOString().slice(0, 10),
          body.platform || "",
          body.job_title || "",
          body.company_name || "",
          body.location || "",
          body.job_url || "",
          body.full_jd_summary || "",
          Number(body.initial_ats_score || 0),
          Number(body.final_ats_score || 0),
          body.resume_version_used || "Resume_Updated.pdf",
          body.application_method || "Direct Apply",
          body.status || "Applied",
          body.form_questions_answers || "",
          body.recruiter_name || "",
          body.recruiter_email || "",
          body.email_sent_status || "",
          body.recruiter_phone || "",
          body.whatsapp_sent_status || "",
          body.notes || "",
          body.portal_category || "Indian Job"
        ).run();
        return json({ ok: true, id: res.meta?.last_row_id, job_id_hash: hash }, 201);
      }

      if (path.startsWith("/api/applications/") && request.method === "PUT") {
        const id = Number(path.split("/").pop());
        if (!id) return json({ ok: false, error: "Invalid ID" }, 400);
        const body = await request.json();
        const fields = [
          "application_date", "platform", "job_title", "company_name", "location", "job_url",
          "full_jd_summary", "initial_ats_score", "final_ats_score", "resume_version_used",
          "application_method", "status", "form_questions_answers", "recruiter_name",
          "recruiter_email", "email_sent_status", "recruiter_phone", "whatsapp_sent_status",
          "notes", "portal_category"
        ];
        const sets = [];
        const vals = [];
        for (const f of fields) {
          if (body[f] !== undefined) {
            sets.push(`${f} = ?`);
            vals.push(f.includes("ats_score") ? Number(body[f] || 0) : body[f]);
          }
        }
        if (!sets.length) return json({ ok: false, error: "No fields to update" }, 400);
        sets.push("updated_at = datetime('now')");
        vals.push(id);
        await env.DB.prepare(`UPDATE applications SET ${sets.join(", ")} WHERE id = ?`).bind(...vals).run();
        return json({ ok: true, id });
      }

      if (path.startsWith("/api/applications/") && request.method === "DELETE") {
        const id = Number(path.split("/").pop());
        if (!id) return json({ ok: false, error: "Invalid ID" }, 400);
        await env.DB.prepare("DELETE FROM applications WHERE id = ?").bind(id).run();
        return json({ ok: true, id });
      }

      if (path === "/api/analytics" && request.method === "GET") {
        const { where, params } = buildFilters(url.searchParams);
        const { results } = await env.DB.prepare(`SELECT * FROM applications ${where} ORDER BY application_date ASC`).bind(...params).all();
        const total = results.length;
        const indian = results.filter(r => r.portal_category === "Indian Job").length;
        const international = results.filter(r => r.portal_category === "International Job").length;
        const avgInit = total ? results.reduce((s, r) => s + Number(r.initial_ats_score || 0), 0) / total : 0;
        const avgFinal = total ? results.reduce((s, r) => s + Number(r.final_ats_score || 0), 0) / total : 0;

        const byPlatform = countBy(results, "platform");
        const byStatus = countBy(results, "status");
        const byMarket = countBy(results, "portal_category");
        const byDate = countBy(results, "application_date");
        const byLocation = countBy(results, "location");

        return json({
          ok: true,
          kpis: {
            total,
            indian,
            international,
            avgInitialAts: Number(avgInit.toFixed(1)),
            avgFinalAts: Number(avgFinal.toFixed(1)),
            atsLift: Number((avgFinal - avgInit).toFixed(1)),
            interviews: byStatus["Interview"] || 0,
            applied: byStatus["Applied"] || 0
          },
          byPlatform,
          byStatus,
          byMarket,
          byDate,
          byLocation
        });
      }

      if (path === "/" || path === "/index.html") {
        return new Response(HTML_APP, {
          headers: { "Content-Type": "text/html; charset=utf-8" }
        });
      }

      return json({ ok: false, error: "Not found" }, 404);
    } catch (err) {
      return json({ ok: false, error: err.message }, 500);
    }
  }
};

function buildFilters(sp) {
  const clauses = [];
  const params = [];
  const search = (sp.get("search") || "").trim();
  if (search) {
    clauses.push("(job_title LIKE ? OR company_name LIKE ? OR location LIKE ? OR notes LIKE ? OR full_jd_summary LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  const market = (sp.get("portal_category") || "").trim();
  if (market) { clauses.push("portal_category = ?"); params.push(market); }
  const platform = (sp.get("platform") || "").trim();
  if (platform) { clauses.push("platform = ?"); params.push(platform); }
  const status = (sp.get("status") || "").trim();
  if (status) { clauses.push("status = ?"); params.push(status); }
  const location = (sp.get("location") || "").trim();
  if (location) { clauses.push("location LIKE ?"); params.push(`%${location}%`); }
  const dateFrom = (sp.get("date_from") || "").trim();
  if (dateFrom) { clauses.push("application_date >= ?"); params.push(dateFrom); }
  const dateTo = (sp.get("date_to") || "").trim();
  if (dateTo) { clauses.push("application_date <= ?"); params.push(dateTo); }
  const minAts = Number(sp.get("min_ats") || 0);
  if (minAts > 0) { clauses.push("final_ats_score >= ?"); params.push(minAts); }

  return {
    where: clauses.length ? "WHERE " + clauses.join(" AND ") : "",
    params
  };
}

function countBy(rows, key) {
  const map = {};
  for (const r of rows) {
    const k = (r[key] || "Unknown").trim() || "Unknown";
    map[k] = (map[k] || 0) + 1;
  }
  return map;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

const HTML_APP = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Job Application Tracker & Analytics (Cloudflare D1)</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js"></script>
<style>
  :root {
    --bg: #0b1120; --card: #111827; --border: #1f2937; --text: #f3f4f6;
    --muted: #9ca3af; --accent: #38bdf8; --accent2: #818cf8; --ok: #34d399; --warn: #fbbf24; --danger: #f87171;
  }
  * { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, sans-serif; }
  body { margin: 0; background: var(--bg); color: var(--text); }
  header {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    padding: 16px 24px; border-bottom: 1px solid var(--border); background: #0f172a; gap: 12px;
  }
  header h1 { margin: 0; font-size: 18px; display: flex; align-items: center; gap: 10px; }
  .badge { font-size: 11px; padding: 3px 8px; border-radius: 999px; background: rgba(56,189,248,0.15); color: var(--accent); border: 1px solid rgba(56,189,248,0.3); }
  .nav-tabs { display: flex; gap: 8px; }
  .tab-btn {
    padding: 8px 16px; border-radius: 8px; border: 1px solid var(--border); background: var(--card);
    color: var(--muted); cursor: pointer; font-weight: 600; font-size: 13px;
  }
  .tab-btn.active { background: var(--accent); color: #082f49; border-color: var(--accent); }
  .container { max-width: 1440px; margin: 0 auto; padding: 20px 24px; }
  .filters {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px;
    background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px; margin-bottom: 18px;
  }
  .filters label { font-size: 11px; color: var(--muted); display: block; margin-bottom: 4px; }
  .filters input, .filters select {
    width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: #0b1120; color: var(--text); font-size: 13px;
  }
  .toolbar { display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; align-items: center; margin-bottom: 16px; }
  .btn {
    padding: 8px 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--card);
    color: var(--text); cursor: pointer; font-size: 13px; font-weight: 600;
  }
  .btn-primary { background: var(--accent); color: #082f49; border-color: var(--accent); }
  .btn-excel { background: #065f46; border-color: #10b981; color: #ecfdf5; }
  .btn-pdf { background: #7f1d1d; border-color: #ef4444; color: #fef2f2; }
  .btn-sm { padding: 4px 9px; font-size: 12px; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 20px; }
  .kpi { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }
  .kpi .lbl { font-size: 12px; color: var(--muted); }
  .kpi .val { font-size: 26px; font-weight: 700; margin-top: 4px; color: var(--accent); }
  .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 16px; margin-bottom: 20px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 16px; }
  .card h3 { margin: 0 0 12px; font-size: 14px; color: #e5e7eb; }
  .table-wrap { overflow-x: auto; background: var(--card); border: 1px solid var(--border); border-radius: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 10px 12px; border-bottom: 1px solid var(--border); text-align: left; white-space: nowrap; }
  th { background: #0f172a; color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; position: sticky; top: 0; }
  tr:hover td { background: rgba(56,189,248,0.05); }
  .pill { padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .pill-in { background: rgba(52,211,153,0.15); color: var(--ok); }
  .pill-intl { background: rgba(129,140,248,0.18); color: var(--accent2); }
  .pill-status { background: rgba(56,189,248,0.15); color: var(--accent); }
  .modal-bg {
    display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.7);
    align-items: center; justify-content: center; z-index: 50; padding: 16px;
  }
  .modal-bg.open { display: flex; }
  .modal {
    background: var(--card); border: 1px solid var(--border); border-radius: 14px;
    width: 100%; max-width: 780px; max-height: 90vh; overflow-y: auto; padding: 20px;
  }
  .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
  .form-grid label { font-size: 11px; color: var(--muted); display: block; margin-bottom: 4px; }
  .form-grid input, .form-grid select, .form-grid textarea {
    width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: #0b1120; color: var(--text); font-size: 13px;
  }
  .full { grid-column: 1 / -1; }
  .hidden { display: none; }
  a { color: var(--accent); text-decoration: none; }
</style>
</head>
<body>
<header>
  <h1>Job Application Tracker <span class="badge">Cloudflare D1</span></h1>
  <div class="nav-tabs">
    <button class="tab-btn active" onclick="switchTab('dashboard', this)">Analytics Dashboard</button>
    <button class="tab-btn" onclick="switchTab('data', this)">Data View &amp; Edit</button>
  </div>
</header>

<div class="container">
  <div class="filters">
    <div><label>Search (Company / Role / Notes)</label><input id="fSearch" placeholder="Search..." oninput="debouncedLoad()" /></div>
    <div><label>Job Market</label>
      <select id="fMarket" onchange="loadAll()">
        <option value="">All Markets</option>
        <option value="Indian Job">Indian Job</option>
        <option value="International Job">International Job</option>
      </select>
    </div>
    <div><label>Platform</label><select id="fPlatform" onchange="loadAll()"><option value="">All Platforms</option></select></div>
    <div><label>Status</label>
      <select id="fStatus" onchange="loadAll()">
        <option value="">All Statuses</option>
        <option value="Applied">Applied</option>
        <option value="External Portal Pending">External Portal Pending</option>
        <option value="Interview">Interview</option>
        <option value="Rejected">Rejected</option>
      </select>
    </div>
    <div><label>Location</label><input id="fLocation" placeholder="e.g. Hyderabad, Remote" oninput="debouncedLoad()" /></div>
    <div><label>Date From</label><input id="fFrom" type="date" onchange="loadAll()" /></div>
    <div><label>Date To</label><input id="fTo" type="date" onchange="loadAll()" /></div>
    <div><label>Min Final ATS %</label><input id="fMinAts" type="number" min="0" max="100" placeholder="0" oninput="debouncedLoad()" /></div>
  </div>

  <div class="toolbar">
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn" onclick="resetFilters()">Reset Filters</button>
      <button class="btn btn-primary" onclick="openModal()">+ Add Application</button>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-excel" onclick="exportExcel()">Download Excel (.xlsx)</button>
      <button class="btn btn-pdf" onclick="exportPDF()">Download PDF</button>
    </div>
  </div>

  <section id="secDashboard">
    <div class="kpis" id="kpiGrid"></div>
    <div class="charts">
      <div class="card"><h3>Applications by Platform</h3><canvas id="cPlatform"></canvas></div>
      <div class="card"><h3>Indian vs International Jobs</h3><canvas id="cMarket"></canvas></div>
      <div class="card"><h3>Application Status Breakdown</h3><canvas id="cStatus"></canvas></div>
      <div class="card"><h3>Daily Application Velocity</h3><canvas id="cDate"></canvas></div>
    </div>
    <div class="charts">
      <div class="card"><h3>Top Target Locations</h3><div id="locBreakdown" style="font-size:13px;line-height:1.8;"></div></div>
      <div class="card"><h3>Platform Summary Table</h3><div id="platSummary" style="font-size:13px;line-height:1.8;"></div></div>
    </div>
  </section>

  <section id="secData" class="hidden">
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Actions</th><th>Date</th><th>Market</th><th>Platform</th><th>Company</th>
            <th>Job Title</th><th>Location</th><th>Status</th><th>Init ATS</th><th>Final ATS</th><th>URL</th><th>Notes</th>
          </tr>
        </thead>
        <tbody id="dataRows"></tbody>
      </table>
    </div>
  </section>
</div>

<div class="modal-bg" id="editModal">
  <div class="modal">
    <h2 id="modalTitle" style="margin-top:0;font-size:17px;">Edit Application</h2>
    <input type="hidden" id="mId" />
    <div class="form-grid">
      <div><label>Date</label><input id="mDate" type="date" /></div>
      <div><label>Job Market</label><select id="mMarket"><option value="Indian Job">Indian Job</option><option value="International Job">International Job</option></select></div>
      <div><label>Platform</label><input id="mPlatform" /></div>
      <div><label>Status</label><select id="mStatus"><option>Applied</option><option>External Portal Pending</option><option>Interview</option><option>Rejected</option></select></div>
      <div><label>Company</label><input id="mCompany" /></div>
      <div><label>Job Title</label><input id="mTitle" /></div>
      <div><label>Location</label><input id="mLocation" /></div>
      <div><label>Apply Method</label><input id="mMethod" /></div>
      <div><label>Initial ATS %</label><input id="mInitAts" type="number" step="0.1" /></div>
      <div><label>Final ATS %</label><input id="mFinalAts" type="number" step="0.1" /></div>
      <div><label>Resume Version</label><input id="mResume" /></div>
      <div><label>Recruiter Name</label><input id="mRecName" /></div>
      <div><label>Recruiter Email</label><input id="mRecEmail" /></div>
      <div><label>Recruiter Phone</label><input id="mRecPhone" /></div>
      <div class="full"><label>Job URL</label><input id="mUrl" /></div>
      <div class="full"><label>JD Summary</label><textarea id="mSummary" rows="2"></textarea></div>
      <div class="full"><label>Notes</label><textarea id="mNotes" rows="2"></textarea></div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveModal()">Save to D1</button>
    </div>
  </div>
</div>

<script>
let ALL_ROWS = [];
let ANALYTICS = null;
let CHARTS = {};
let timer = null;

function debouncedLoad() {
  clearTimeout(timer);
  timer = setTimeout(loadAll, 250);
}

function switchTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('secDashboard').classList.toggle('hidden', tab !== 'dashboard');
  document.getElementById('secData').classList.toggle('hidden', tab !== 'data');
}

function getQuery() {
  const p = new URLSearchParams();
  const map = {
    search: 'fSearch', portal_category: 'fMarket', platform: 'fPlatform',
    status: 'fStatus', location: 'fLocation', date_from: 'fFrom', date_to: 'fTo', min_ats: 'fMinAts'
  };
  for (const [k, id] of Object.entries(map)) {
    const v = document.getElementById(id).value.trim();
    if (v) p.set(k, v);
  }
  return p.toString();
}

function resetFilters() {
  ['fSearch','fMarket','fPlatform','fStatus','fLocation','fFrom','fTo','fMinAts'].forEach(id => document.getElementById(id).value = '');
  loadAll();
}

async function loadAll() {
  const qs = getQuery();
  const [appsRes, anaRes] = await Promise.all([
    fetch('/api/applications?' + qs).then(r => r.json()),
    fetch('/api/analytics?' + qs).then(r => r.json())
  ]);
  ALL_ROWS = appsRes.data || [];
  ANALYTICS = anaRes;
  populatePlatforms();
  renderDashboard();
  renderTable();
}

function populatePlatforms() {
  const sel = document.getElementById('fPlatform');
  if (sel.options.length > 1) return;
  const plats = Object.keys(ANALYTICS.byPlatform || {}).sort();
  for (const p of plats) {
    const o = document.createElement('option');
    o.value = p; o.textContent = p;
    sel.appendChild(o);
  }
}

function renderDashboard() {
  const k = ANALYTICS.kpis;
  const cards = [
    ['Filtered Applications', k.total],
    ['Indian Jobs', k.indian],
    ['International Jobs', k.international],
    ['Avg Initial ATS', k.avgInitialAts + '%'],
    ['Avg Final ATS', k.avgFinalAts + '%'],
    ['ATS Lift', (k.atsLift >= 0 ? '+' : '') + k.atsLift + '%'],
    ['Interviews', k.interviews],
    ['Applied', k.applied]
  ];
  document.getElementById('kpiGrid').innerHTML = cards.map(([l, v]) =>
    \`<div class="kpi"><div class="lbl">\${l}</div><div class="val">\${v}</div></div>\`
  ).join('');

  drawChart('cPlatform', 'bar', ANALYTICS.byPlatform, '#38bdf8');
  drawChart('cMarket', 'doughnut', ANALYTICS.byMarket, ['#34d399', '#818cf8']);
  drawChart('cStatus', 'doughnut', ANALYTICS.byStatus, ['#38bdf8', '#fbbf24', '#34d399', '#f87171']);
  drawChart('cDate', 'line', ANALYTICS.byDate, '#818cf8');

  const topLocs = Object.entries(ANALYTICS.byLocation || {}).sort((a,b) => b[1]-a[1]).slice(0, 12);
  document.getElementById('locBreakdown').innerHTML = topLocs.map(([k,v]) => \`<div><strong>\${esc(k)}</strong>: \${v}</div>\`).join('');
  const plats = Object.entries(ANALYTICS.byPlatform || {}).sort((a,b) => b[1]-a[1]);
  document.getElementById('platSummary').innerHTML = plats.map(([k,v]) => \`<div><strong>\${esc(k)}</strong>: \${v}</div>\`).join('');
}

function drawChart(id, type, obj, colors) {
  if (CHARTS[id]) CHARTS[id].destroy();
  const labels = Object.keys(obj || {});
  const data = Object.values(obj || {});
  CHARTS[id] = new Chart(document.getElementById(id), {
    type,
    data: { labels, datasets: [{ label: 'Count', data, backgroundColor: colors, borderColor: Array.isArray(colors) ? '#111827' : colors, tension: 0.25 }] },
    options: {
      plugins: { legend: { labels: { color: '#e5e7eb' } } },
      scales: type === 'bar' || type === 'line' ? {
        x: { ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } },
        y: { ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } }
      } : {}
    }
  });
}

function renderTable() {
  document.getElementById('dataRows').innerHTML = ALL_ROWS.map(r => \`
    <tr>
      <td>
        <button class="btn btn-sm" onclick='openModal(\${r.id})'>Edit</button>
        <button class="btn btn-sm" style="color:#f87171" onclick='delRow(\${r.id})'>Del</button>
      </td>
      <td>\${esc(r.application_date)}</td>
      <td><span class="pill \${r.portal_category === 'International Job' ? 'pill-intl' : 'pill-in'}">\${esc(r.portal_category)}</span></td>
      <td>\${esc(r.platform)}</td>
      <td><strong>\${esc(r.company_name)}</strong></td>
      <td>\${esc(r.job_title)}</td>
      <td>\${esc(r.location)}</td>
      <td><span class="pill pill-status">\${esc(r.status)}</span></td>
      <td>\${r.initial_ats_score}%</td>
      <td>\${r.final_ats_score}%</td>
      <td>\${r.job_url ? \`<a href="\${esc(r.job_url)}" target="_blank">Open</a>\` : ''}</td>
      <td>\${esc((r.notes || '').slice(0, 40))}</td>
    </tr>
  \`).join('');
}

function openModal(id) {
  const r = id ? ALL_ROWS.find(x => x.id === id) : {};
  document.getElementById('modalTitle').textContent = id ? 'Edit Application #' + id : 'Add New Application';
  document.getElementById('mId').value = id || '';
  document.getElementById('mDate').value = r.application_date || new Date().toISOString().slice(0,10);
  document.getElementById('mMarket').value = r.portal_category || 'Indian Job';
  document.getElementById('mPlatform').value = r.platform || '';
  document.getElementById('mStatus').value = r.status || 'Applied';
  document.getElementById('mCompany').value = r.company_name || '';
  document.getElementById('mTitle').value = r.job_title || '';
  document.getElementById('mLocation').value = r.location || '';
  document.getElementById('mMethod').value = r.application_method || 'Direct Apply';
  document.getElementById('mInitAts').value = r.initial_ats_score || 0;
  document.getElementById('mFinalAts').value = r.final_ats_score || 0;
  document.getElementById('mResume').value = r.resume_version_used || 'Resume_Updated.pdf';
  document.getElementById('mRecName').value = r.recruiter_name || '';
  document.getElementById('mRecEmail').value = r.recruiter_email || '';
  document.getElementById('mRecPhone').value = r.recruiter_phone || '';
  document.getElementById('mUrl').value = r.job_url || '';
  document.getElementById('mSummary').value = r.full_jd_summary || '';
  document.getElementById('mNotes').value = r.notes || '';
  document.getElementById('editModal').classList.add('open');
}

function closeModal() { document.getElementById('editModal').classList.remove('open'); }

async function saveModal() {
  const id = document.getElementById('mId').value;
  const payload = {
    application_date: document.getElementById('mDate').value,
    portal_category: document.getElementById('mMarket').value,
    platform: document.getElementById('mPlatform').value,
    status: document.getElementById('mStatus').value,
    company_name: document.getElementById('mCompany').value,
    job_title: document.getElementById('mTitle').value,
    location: document.getElementById('mLocation').value,
    application_method: document.getElementById('mMethod').value,
    initial_ats_score: Number(document.getElementById('mInitAts').value || 0),
    final_ats_score: Number(document.getElementById('mFinalAts').value || 0),
    resume_version_used: document.getElementById('mResume').value,
    recruiter_name: document.getElementById('mRecName').value,
    recruiter_email: document.getElementById('mRecEmail').value,
    recruiter_phone: document.getElementById('mRecPhone').value,
    job_url: document.getElementById('mUrl').value,
    full_jd_summary: document.getElementById('mSummary').value,
    notes: document.getElementById('mNotes').value
  };
  const url = id ? '/api/applications/' + id : '/api/applications';
  const method = id ? 'PUT' : 'POST';
  await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  closeModal();
  loadAll();
}

async function delRow(id) {
  if (!confirm('Delete application #' + id + ' from D1?')) return;
  await fetch('/api/applications/' + id, { method: 'DELETE' });
  loadAll();
}

function exportExcel() {
  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.json_to_sheet(ALL_ROWS);
  XLSX.utils.book_append_sheet(wb, wsData, 'Applications');
  const k = ANALYTICS.kpis;
  const summaryRows = [
    { Metric: 'Total Applications', Value: k.total },
    { Metric: 'Indian Jobs', Value: k.indian },
    { Metric: 'International Jobs', Value: k.international },
    { Metric: 'Avg Initial ATS %', Value: k.avgInitialAts },
    { Metric: 'Avg Final ATS %', Value: k.avgFinalAts },
    { Metric: 'ATS Lift %', Value: k.atsLift }
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Dashboard_Summary');
  XLSX.writeFile(wb, 'job_applications_d1_export.xlsx');
}

function exportPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l', 'pt', 'a4');
  const k = ANALYTICS.kpis;
  doc.setFontSize(15);
  doc.text('Job Application Tracker & Analytics Report', 40, 36);
  doc.setFontSize(10);
  doc.text(\`Total: \${k.total} | Indian: \${k.indian} | International: \${k.international} | Avg Initial ATS: \${k.avgInitialAts}% | Avg Final ATS: \${k.avgFinalAts}%\`, 40, 56);
  doc.autoTable({
    startY: 72,
    head: [['Date', 'Market', 'Platform', 'Company', 'Job Title', 'Location', 'Status', 'Final ATS%']],
    body: ALL_ROWS.map(r => [r.application_date, r.portal_category, r.platform, r.company_name, r.job_title, r.location, r.status, r.final_ats_score + '%']),
    styles: { fontSize: 8 }
  });
  doc.save('job_applications_d1_report.pdf');
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

loadAll();
</script>
</body>
</html>`;
