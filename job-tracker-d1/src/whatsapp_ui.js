export const WHATSAPP_TAB_HTML = `
<section id="secWhatsapp" class="hidden">
  <div class="email-header-bar">
    <div>
      <h2 style="font-size:18px;font-weight:700;display:flex;align-items:center;gap:10px;">
        WhatsApp Jobs Apply
        <span id="waModeBadge" class="status-pill" style="background:rgba(16,185,129,.15);color:#34d399;">On-Demand Only (Auto Daily Disabled)</span>
      </h2>
      <div id="waSyncSummary" style="font-size:12px;color:var(--muted);margin-top:4px;">Ready — Run "Apply WhatsApp Jobs" with a date range (IST)</div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <input id="waCmdInput" placeholder="Command e.g. Apply WhatsApp Jobs 10 Dec to 14 Dec 2026" style="min-width:300px;background:var(--panel);border:1px solid var(--border);color:var(--text);padding:7px 10px;border-radius:8px;font-size:12px;" />
      <button class="btn primary" onclick="runWaCommand()">Run Command</button>
      <button class="btn" onclick="switchWaSubtab('scan', document.querySelector('#waSubtabs .subtab-btn:nth-child(2)'))">Scan WhatsApp</button>
      <button class="btn success" onclick="exportWaExcel()">Export Excel</button>
      <button class="btn" onclick="exportWaCsv()">Export CSV</button>
      <button class="btn" onclick="loadWaDashboard()">Refresh DB</button>
    </div>
  </div>

  <div id="waCmdBanner" class="hidden" style="background:rgba(59,130,246,.12);border:1px solid rgba(59,130,246,.35);padding:10px 14px;border-radius:8px;margin-bottom:12px;font-size:13px;"></div>

  <div class="bi-tier-label">Tier 1 — WhatsApp Executive KPIs &amp; Outreach Health</div>
  <div id="waKpis" class="kpis"></div>

  <div id="waChartsRow" class="charts" style="margin-bottom:14px;">
    <div class="card"><h3>WhatsApp Job Status &amp; Outreach Funnel <span class="status-pill">Live D1</span></h3><canvas id="cWaStatus"></canvas></div>
    <div class="card"><h3>WhatsApp Group &amp; ATS Distribution <span class="status-pill">Eligibility &gt;=85%</span></h3><canvas id="cWaAts"></canvas></div>
  </div>

  <div class="bi-tier-label">Tier 2 &amp; 3 — Operational Sub-Tabs &amp; 70-Column Master Drilldown</div>
  <div class="email-subtabs" id="waSubtabs">
    <button class="subtab-btn active" onclick="switchWaSubtab('overview', this)">Overview</button>
    <button class="subtab-btn" onclick="switchWaSubtab('scan', this)">Scan WhatsApp</button>
    <button class="subtab-btn" onclick="switchWaSubtab('messages', this)">All Job Messages</button>
    <button class="subtab-btn" onclick="switchWaSubtab('ocr', this)">Image &amp; OCR Data</button>
    <button class="subtab-btn" onclick="switchWaSubtab('extracted', this)">Extracted Jobs</button>
    <button class="subtab-btn" onclick="switchWaSubtab('references', this)">Job References</button>
    <button class="subtab-btn" onclick="switchWaSubtab('ats', this)">ATS Matched Jobs</button>
    <button class="subtab-btn" onclick="switchWaSubtab('emails', this)">Generated Emails</button>
    <button class="subtab-btn" onclick="switchWaSubtab('wamsgs', this)">Generated WhatsApp Messages</button>
    <button class="subtab-btn" onclick="switchWaSubtab('pending', this)">Pending Approval</button>
    <button class="subtab-btn" onclick="switchWaSubtab('applied', this)">Applied Jobs</button>
    <button class="subtab-btn" onclick="switchWaSubtab('emailapps', this)">Email Applications</button>
    <button class="subtab-btn" onclick="switchWaSubtab('waapps', this)">WhatsApp Applications</button>
    <button class="subtab-btn" onclick="switchWaSubtab('portalapps', this)">Portal Applications</button>
    <button class="subtab-btn" onclick="switchWaSubtab('recruiters', this)">Recruiter Details</button>
    <button class="subtab-btn" onclick="switchWaSubtab('docs', this)">Resume &amp; Cover Letters</button>
    <button class="subtab-btn" onclick="switchWaSubtab('walkins', this)">Walk-in Interviews</button>
    <button class="subtab-btn" onclick="switchWaSubtab('followups', this)">Follow-ups</button>
    <button class="subtab-btn" onclick="switchWaSubtab('duplicates', this)">Duplicate Jobs</button>
    <button class="subtab-btn" onclick="switchWaSubtab('failed', this)">Failed Applications</button>
    <button class="subtab-btn" onclick="switchWaSubtab('scanhistory', this)">Scan History</button>
    <button class="subtab-btn" onclick="switchWaSubtab('logs', this)">Automation Logs</button>
    <button class="subtab-btn" onclick="switchWaSubtab('settings', this)">Settings</button>
  </div>

  <!-- Scan WhatsApp & OCR Panel -->
  <div id="waScanPanel" class="card hidden" style="margin-bottom:14px;">
    <h3 style="margin-bottom:10px;">Scan Authorised WhatsApp Groups &amp; OCR Attachment Processor</h3>
    <div class="filters" style="margin-bottom:10px;">
      <div><label>Authorised Group Name</label><input id="waScanGroup" value="Hyderabad Tech &amp; CS Jobs" /></div>
      <div><label>Date From (IST)</label><input id="waScanFrom" type="date" /></div>
      <div><label>Date To (IST)</label><input id="waScanTo" type="date" /></div>
      <div><label>Message Type</label>
        <select id="waScanType">
          <option value="Text">Text / Forwarded Message</option>
          <option value="Poster">Hiring Poster (Image + OCR)</option>
          <option value="Screenshot">Job Screenshot (Image + OCR)</option>
          <option value="PDF">Recruitment PDF / Document</option>
        </select>
      </div>
      <div style="display:flex;align-items:flex-end;gap:8px;">
        <label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer;"><input type="checkbox" id="waScanOnly" /> Scan Only (Do Not Apply)</label>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:10px;">
      <div>
        <label style="font-size:12px;color:var(--muted);">1. Paste WhatsApp Recruitment Message(s) or Upload Chat Export (.txt)</label>
        <input type="file" id="waExportFile" accept=".txt" onchange="loadWaExportFile(this)" style="margin:6px 0;font-size:12px;" />
        <textarea id="waRawMsg" rows="6" placeholder="Paste WhatsApp job message, forwarded ad, or chat export text here..." style="width:100%;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:8px;font-size:12px;"></textarea>
      </div>
      <div>
        <label style="font-size:12px;color:var(--muted);">2. Recruitment Poster / Screenshot OCR (JPG, PNG, WEBP via Tesseract.js)</label>
        <input type="file" id="waOcrFile" accept="image/*" onchange="runClientOcr(this)" style="margin:6px 0;font-size:12px;" />
        <div id="waOcrStatus" style="font-size:12px;color:#34d399;margin-bottom:4px;">OCR Idle — Upload an image/poster to extract text automatically</div>
        <textarea id="waOcrText" rows="5" placeholder="OCR-extracted text will appear here (or paste caption/text)..." style="width:100%;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:8px;font-size:12px;"></textarea>
      </div>
    </div>
    <div style="display:flex;gap:8px;align-items:center;">
      <button class="btn primary" onclick="submitWaIngest()">Extract, Score ATS &amp; Generate Communications</button>
      <span id="waIngestResult" style="font-size:12px;color:var(--muted);"></span>
    </div>
  </div>

  <!-- Settings Panel -->
  <div id="waSettingsPanel" class="card hidden" style="margin-bottom:14px;">
    <h3 style="margin-bottom:10px;">WhatsApp Jobs Apply Settings</h3>
    <div class="filters">
      <div><label>Minimum ATS Score (%)</label><input id="waSetMinAts" type="number" value="85" /></div>
      <div><label>WhatsApp Account</label><input id="waSetAccount" value="+91-9014008694" /></div>
      <div><label>OCR Enabled</label><select id="waSetOcr"><option value="1">Enabled</option><option value="0">Disabled</option></select></div>
      <div><label>Approval Required</label><select id="waSetApproval"><option value="1">Mandatory</option><option value="0">Auto</option></select></div>
      <div style="display:flex;align-items:flex-end;"><button class="btn primary" onclick="saveWaSettings()">Save Settings</button></div>
    </div>
    <div style="margin-top:12px;">
      <label style="font-size:12px;color:var(--muted);">Add Authorised WhatsApp Group</label>
      <div style="display:flex;gap:8px;margin-top:4px;">
        <input id="waNewGroup" placeholder="e.g. Hyderabad Customer Success Jobs" style="min-width:260px;background:var(--bg);border:1px solid var(--border);color:var(--text);padding:6px 10px;border-radius:8px;font-size:12px;" />
        <button class="btn" onclick="addWaGroup()">Add Authorised Group</button>
      </div>
      <div id="waGroupsList" style="margin-top:8px;font-size:12px;color:var(--muted);"></div>
    </div>
  </div>

  <!-- Scan History / Logs Panel -->
  <div id="waLogsPanel" class="card hidden" style="margin-bottom:14px;">
    <h3 id="waLogsTitle" style="margin-bottom:10px;">Automation Logs &amp; Scan History</h3>
    <div class="table-wrap"><table id="waLogsTable"><thead></thead><tbody></tbody></table></div>
  </div>

  <!-- Master WhatsApp Jobs Filters & 70-Column Table -->
  <div id="waTableSection">
    <div class="filters">
      <div><label>Search (Company / Role / HR / Group)</label><input id="wfSearch" placeholder="Search..." oninput="debouncedWaLoad()" /></div>
      <div><label>Group</label><select id="wfGroup" onchange="loadWaJobs()"><option value="">All Groups</option></select></div>
      <div><label>Status</label>
        <select id="wfStatus" onchange="loadWaJobs()">
          <option value="">All Statuses</option>
          <option value="Pending Approval">Pending Approval</option>
          <option value="Applied">Applied</option>
          <option value="Already Applied">Already Applied</option>
          <option value="Not Eligible">Not Eligible</option>
          <option value="Expired">Expired</option>
          <option value="Failed">Failed</option>
          <option value="Suspicious - Flagged">Suspicious - Flagged</option>
          <option value="Rejected">Rejected</option>
          <option value="Skipped">Skipped</option>
        </select>
      </div>
      <div><label>Min ATS %</label><input id="wfMinAts" type="number" placeholder="85" onchange="loadWaJobs()" /></div>
      <div style="display:flex;align-items:flex-end;gap:6px;">
        <button class="btn" onclick="toggleWaCols()">Columns (70)</button>
      </div>
    </div>
    <div id="waColPicker" class="card hidden" style="margin-bottom:10px;max-height:180px;overflow:auto;"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;color:var(--muted);">
      <span id="waCountInfo">Showing 0 jobs</span>
      <div style="display:flex;gap:6px;">
        <button class="btn" onclick="changeWaPage(-1)">Prev</button>
        <button class="btn" onclick="changeWaPage(1)">Next</button>
      </div>
    </div>
    <div class="table-wrap"><table id="waMasterTable"><thead></thead><tbody></tbody></table></div>
  </div>
</section>

<!-- WhatsApp Application Preview & Approval Modal (Sections A-E) -->
<div id="waPreviewModal" class="modal-bg">
  <div class="modal" style="max-width:960px;max-height:90vh;overflow:auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <h3 id="waPrevTitle">WhatsApp Job Preview &amp; Approval</h3>
      <button class="btn" onclick="document.getElementById('waPreviewModal').classList.remove('open')">Close</button>
    </div>
    <div id="waPrevBody" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:12px;"></div>
  </div>
</div>
`;

export const WHATSAPP_TAB_SCRIPT = `
let WA_SUBTAB = 'overview';
let WA_PAGE = 1;
let WA_ROWS = [];
let WA_DASH = null;
let WA_OCR_CONFIDENCE = 0;
let WA_OCR_FILE_NAME = '';

const WA_ALL_COLS = [
  ['id','Record ID'],['created_at','Scan Date'],['message_date','Message Date'],['message_time','Message Time'],
  ['group_name','Group Name'],['sender_name','Sender Name'],['sender_number','Sender Number'],['message_type','Message Type'],
  ['original_message','Original Message'],['original_attachment','Original Attachment'],['original_caption','Original Caption'],
  ['ocr_extracted_text','OCR Extracted Text'],['ocr_confidence','OCR Confidence'],['job_reference_id','Job Reference ID'],
  ['advertisement_reference','Advertisement Reference'],['company_name','Company Name'],['consultancy_name','Consultancy Name'],
  ['job_role','Job Role'],['job_location','Job Location'],['work_mode','Work Mode'],['experience_required','Experience'],
  ['salary_offered','Salary'],['qualification','Qualification'],['required_skills','Required Skills'],['job_description','Job Description'],
  ['recruiter_instructions','Recruiter Instructions'],['required_email_subject','Required Email Subject'],
  ['hr_name','HR Name'],['hr_email','HR Email'],['hr_mobile','HR Mobile Number'],['whatsapp_number','WhatsApp Number'],
  ['application_link','Application Link'],['application_deadline','Application Deadline'],['eligibility_status','Eligibility Status'],
  ['ats_score','ATS Score'],['matching_skills','Matching Skills'],['missing_skills','Missing Skills'],
  ['selected_resume','Selected Resume'],['customised_resume_name','Customised Resume'],['cover_letter_content','Cover Letter'],
  ['email_subject','Email Subject'],['generated_email_body','Generated Email Body'],['generated_whatsapp_message','Generated WhatsApp Message'],
  ['email_reference_text','Email Reference Text'],['whatsapp_reference_text','WhatsApp Reference Text'],
  ['email_sent_status','Email Sent Status'],['whatsapp_sent_status','WhatsApp Sent Status'],['resume_attachment_status','Resume Attachment Status'],
  ['application_method','Application Method'],['application_status','Application Status'],['application_date','Application Date'],
  ['application_reference_id','Application Reference ID'],['recruiter_response','Recruiter Response'],['interview_status','Interview Status'],
  ['interview_date','Interview Date'],['interview_venue','Interview Venue'],['approval_status','Approval Status'],
  ['duplicate_status','Duplicate Status'],['duplicate_reason','Duplicate Reason'],['original_application_id','Original Application ID'],
  ['direct_email_link','Direct Email Link'],['direct_whatsapp_link','Direct WhatsApp Link'],['submission_confirmation','Submission Confirmation'],
  ['error_details','Error Details'],['updated_at','Last Updated'],['remarks','Remarks']
];
let WA_VISIBLE_COLS = new Set(['id','message_date','group_name','company_name','job_role','job_location','ats_score','selected_resume','application_method','application_status','approval_status','email_sent_status','whatsapp_sent_status']);

let waTimer = null;
function debouncedWaLoad() { clearTimeout(waTimer); waTimer = setTimeout(() => { WA_PAGE = 1; loadWaJobs(); }, 250); }
function changeWaPage(d) { WA_PAGE = Math.max(1, WA_PAGE + d); loadWaJobs(); }

async function loadWaDashboard() {
  const res = await fetch('/api/whatsapp/dashboard').then(r => r.json());
  if (!res.ok) return;
  WA_DASH = res;
  const m = res.metrics || {};
  const kpis = [
    ['Groups Scanned', m.totalGroupsScanned], ['Messages Read', m.totalMessagesRead],
    ['Job Messages Found', m.jobMessagesFound], ['Images Processed', m.imagesProcessed],
    ['OCR Successful', m.ocrSuccessful], ['Jobs Extracted', m.jobsExtracted],
    ['Eligible Jobs', m.eligibleJobs], ['ATS Matched (>=85%)', m.atsMatchedJobs],
    ['Pending Approvals', m.pendingApprovals], ['Emails Generated', m.emailsGenerated],
    ['WhatsApp Generated', m.whatsappMessagesGenerated], ['Emails Sent', m.emailsSent],
    ['WhatsApp Sent', m.whatsappMessagesSent], ['Unique Jobs Applied', m.uniqueJobsApplied],
    ['Duplicates Skipped', m.duplicateJobsSkipped], ['Suspicious Flagged', m.suspiciousJobs]
  ];
  document.getElementById('waKpis').innerHTML = kpis.map(([l, v]) =>
    '<div class="kpi"><div class="label">' + l + '</div><div class="val">' + (v ?? 0) + '</div></div>'
  ).join('');

  const grpSel = document.getElementById('wfGroup');
  const curGrp = grpSel.value;
  grpSel.innerHTML = '<option value="">All Groups</option>' + (res.groups || []).map(g => '<option value="' + esc(g.group_name) + '">' + esc(g.group_name) + '</option>').join('');
  grpSel.value = curGrp;

  document.getElementById('waGroupsList').innerHTML = (res.groups || []).map(g => '<span class="status-pill" style="margin-right:6px;">' + esc(g.group_name) + '</span>').join('') || 'No authorised groups yet.';
  if (res.settings) {
    document.getElementById('waSetMinAts').value = res.settings.min_ats_score || '85';
    document.getElementById('waSetAccount').value = res.settings.whatsapp_account || '+91-9014008694';
    document.getElementById('waSetOcr').value = res.settings.ocr_enabled || '1';
    document.getElementById('waSetApproval').value = res.settings.require_approval || '1';
  }
  loadWaJobs();
}

function switchWaSubtab(tab, btn) {
  WA_SUBTAB = tab;
  WA_PAGE = 1;
  document.querySelectorAll('#waSubtabs .subtab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('waScanPanel').classList.toggle('hidden', tab !== 'scan');
  document.getElementById('waSettingsPanel').classList.toggle('hidden', tab !== 'settings');
  document.getElementById('waLogsPanel').classList.toggle('hidden', tab !== 'logs' && tab !== 'scanhistory');
  document.getElementById('waTableSection').classList.toggle('hidden', tab === 'settings' || tab === 'logs' || tab === 'scanhistory');

  if (tab === 'logs' || tab === 'scanhistory') renderWaLogs(tab);
  else loadWaJobs();
}

function renderWaLogs(tab) {
  if (!WA_DASH) return;
  const rows = tab === 'scanhistory' ? (WA_DASH.scanHistory || []) : (WA_DASH.recentLogs || []);
  const tbl = document.getElementById('waLogsTable');
  if (!rows.length) {
    tbl.querySelector('thead').innerHTML = '';
    tbl.querySelector('tbody').innerHTML = '<tr><td style="padding:12px;color:var(--muted);">No records yet.</td></tr>';
    return;
  }
  const cols = Object.keys(rows[0]);
  tbl.querySelector('thead').innerHTML = '<tr>' + cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr>';
  tbl.querySelector('tbody').innerHTML = rows.map(r => '<tr>' + cols.map(c => '<td>' + esc(String(r[c] ?? '')) + '</td>').join('') + '</tr>').join('');
}

async function loadWaJobs() {
  const p = new URLSearchParams({
    subtab: WA_SUBTAB,
    search: document.getElementById('wfSearch').value.trim(),
    group: document.getElementById('wfGroup').value,
    status: document.getElementById('wfStatus').value,
    min_ats: document.getElementById('wfMinAts').value,
    page: WA_PAGE,
    limit: 20
  });
  const res = await fetch('/api/whatsapp/jobs?' + p.toString()).then(r => r.json());
  WA_ROWS = res.data || [];
  drawWaBiCharts();
  document.getElementById('waCountInfo').textContent = 'Showing ' + WA_ROWS.length + ' of ' + (res.total || 0) + ' WhatsApp jobs (Page ' + WA_PAGE + ')';

  const cols = WA_ALL_COLS.filter(([k]) => WA_VISIBLE_COLS.has(k));
  const tbl = document.getElementById('waMasterTable');
  tbl.querySelector('thead').innerHTML = '<tr><th>Actions</th>' + cols.map(([,label]) => '<th>' + esc(label) + '</th>').join('') + '</tr>';
  tbl.querySelector('tbody').innerHTML = WA_ROWS.map(r => {
    const actions = '<button class="btn" style="padding:3px 8px;font-size:11px;" onclick="openWaPreview(' + r.id + ')">Preview / Approve</button>';
    return '<tr><td>' + actions + '</td>' + cols.map(([k]) => '<td>' + esc(String(r[k] ?? '').slice(0, 80)) + '</td>').join('') + '</tr>';
  }).join('') || '<tr><td colspan="' + (cols.length + 1) + '" style="padding:14px;color:var(--muted);">No WhatsApp jobs extracted yet. Use "Scan WhatsApp" or "Run Command" to process messages.</td></tr>';
}

function toggleWaCols() {
  const box = document.getElementById('waColPicker');
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden')) {
    box.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + WA_ALL_COLS.map(([k, l]) =>
      '<label style="font-size:11px;display:flex;align-items:center;gap:4px;"><input type="checkbox" ' + (WA_VISIBLE_COLS.has(k) ? 'checked' : '') + ' onchange="toggleWaColKey(\\'' + k + '\\', this.checked)" />' + esc(l) + '</label>'
    ).join('') + '</div>';
  }
}
function toggleWaColKey(k, checked) {
  if (checked) WA_VISIBLE_COLS.add(k); else WA_VISIBLE_COLS.delete(k);
  try { localStorage.setItem('wa_visible_cols_v1', JSON.stringify([...WA_VISIBLE_COLS])); } catch {}
  loadWaJobs();
}
try {
  const savedWaCols = JSON.parse(localStorage.getItem('wa_visible_cols_v1') || 'null');
  if (Array.isArray(savedWaCols) && savedWaCols.length) WA_VISIBLE_COLS = new Set(savedWaCols);
} catch {}

function drawWaBiCharts() {
  if (typeof drawChart !== 'function') return;
  const bySt = {};
  const byAts = { 'Eligible (>=85%)': 0, 'Below 85%': 0 };
  for (const r of WA_ROWS) {
    const st = r.application_status || 'Unknown';
    bySt[st] = (bySt[st] || 0) + 1;
    if (Number(r.ats_score || 0) >= 85) byAts['Eligible (>=85%)']++;
    else byAts['Below 85%']++;
  }
  drawChart('cWaStatus', 'doughnut', bySt, ['#34d399', '#38bdf8', '#fbbf24', '#f87171', '#818cf8']);
  drawChart('cWaAts', 'bar', byAts, ['#34d399', '#f87171']);
}

async function runWaCommand() {
  const cmd = document.getElementById('waCmdInput').value.trim() || 'Apply WhatsApp Jobs';
  const res = await fetch('/api/whatsapp/command', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ command: cmd })
  }).then(r => r.json());
  const p = res.parsed || {};
  const banner = document.getElementById('waCmdBanner');
  banner.classList.remove('hidden');
  banner.textContent = p.message || 'Command processed.';
  if (p.dateFrom) document.getElementById('waScanFrom').value = p.dateFrom;
  if (p.dateTo) document.getElementById('waScanTo').value = p.dateTo;
  if (p.groupFilter) document.getElementById('waScanGroup').value = p.groupFilter;
  if (p.action === 'scan') switchWaSubtab('scan', document.querySelector('#waSubtabs .subtab-btn:nth-child(2)'));
  if (p.action === 'show_pending') switchWaSubtab('pending', document.querySelector('#waSubtabs .subtab-btn:nth-child(10)'));
}

function loadWaExportFile(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => { document.getElementById('waRawMsg').value = r.result || ''; };
  r.readAsText(f);
}

async function runClientOcr(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  WA_OCR_FILE_NAME = f.name;
  const st = document.getElementById('waOcrStatus');
  st.textContent = 'Loading Tesseract OCR engine & scanning ' + f.name + '...';
  try {
    if (!window.Tesseract) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        s.onload = resolve; s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    const { data } = await window.Tesseract.recognize(f, 'eng');
    WA_OCR_CONFIDENCE = Math.round(data.confidence || 0);
    document.getElementById('waOcrText').value = (data.text || '').trim();
    st.textContent = 'OCR Complete (' + WA_OCR_CONFIDENCE + '% confidence) — Ready to extract!';
  } catch (e) {
    st.textContent = 'OCR failed: ' + e.message + ' — You can paste text manually.';
  }
}

async function submitWaIngest() {
  const groupName = document.getElementById('waScanGroup').value.trim() || 'Authorised Job Group';
  const dateFrom = document.getElementById('waScanFrom').value;
  const dateTo = document.getElementById('waScanTo').value;
  const msgType = document.getElementById('waScanType').value;
  const rawMsg = document.getElementById('waRawMsg').value.trim();
  const ocrText = document.getElementById('waOcrText').value.trim();
  const scanOnly = document.getElementById('waScanOnly').checked;
  if (!rawMsg && !ocrText) return alert('Please paste a WhatsApp message, upload a chat export, or run OCR on a poster.');

  const isChatExport = /^\\[?\\d{1,2}\\/\\d{1,2}\\/\\d{2,4},/m.test(rawMsg);
  const payload = isChatExport
    ? { chatExportText: rawMsg, groupName, dateFrom, dateTo, scanOnly, commandText: document.getElementById('waCmdInput').value }
    : {
        groupName, dateFrom, dateTo, scanOnly, commandText: document.getElementById('waCmdInput').value,
        messages: [{
          message_date: dateTo || dateFrom || new Date().toISOString().slice(0, 10),
          message_time: new Date().toTimeString().slice(0, 5),
          message_type: msgType,
          original_message: rawMsg,
          ocr_text: ocrText,
          ocr_confidence: WA_OCR_CONFIDENCE,
          attachment_name: WA_OCR_FILE_NAME
        }]
      };

  const res = await fetch('/api/whatsapp/ingest', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload)
  }).then(r => r.json());
  if (res.ok) {
    const s = res.summary;
    document.getElementById('waIngestResult').textContent = 'Done: ' + s.messagesRead + ' msgs read, ' + s.jobsExtracted + ' jobs extracted, ' + s.duplicatesSkipped + ' duplicates skipped.';
    loadWaDashboard();
  } else {
    alert(res.message || res.error || 'Ingest failed');
  }
}

async function openWaPreview(id) {
  const d = await fetch('/api/whatsapp/jobs/' + id).then(r => r.json());
  if (!d.ok) return;
  const j = d.job, em = d.generatedEmail || {}, wa = d.generatedMessage || {}, doc = d.documents || {}, app = d.application || {};
  document.getElementById('waPrevTitle').textContent = '#' + j.id + ' — ' + j.job_role + ' @ ' + j.company_name;
  document.getElementById('waPrevBody').innerHTML =
    '<div class="card"><h4>Section A — Original Recruitment Info</h4>' +
      '<p><b>Group:</b> ' + esc(j.group_name) + ' | <b>Date:</b> ' + esc(j.message_date) + '</p>' +
      '<p><b>Reference:</b> ' + esc(j.advertisement_reference) + '</p>' +
      '<p><b>HR:</b> ' + esc(j.hr_name) + ' | ' + esc(j.hr_email) + ' | ' + esc(j.whatsapp_number) + '</p>' +
      '<pre style="white-space:pre-wrap;background:var(--bg);padding:8px;border-radius:6px;max-height:140px;overflow:auto;">' + esc(j.original_message) + '</pre>' +
      (j.ocr_extracted_text ? '<b>OCR Text (' + j.ocr_confidence + '%):</b><pre style="white-space:pre-wrap;background:var(--bg);padding:8px;border-radius:6px;max-height:110px;overflow:auto;">' + esc(j.ocr_extracted_text) + '</pre>' : '') +
    '</div>' +
    '<div class="card"><h4>Section B — ATS Match &amp; Resume</h4>' +
      '<p><b>ATS Score:</b> ' + j.ats_score + '% | <b>Eligibility:</b> ' + esc(j.eligibility_status) + '</p>' +
      '<p><b>Matching Skills:</b> ' + esc(j.matching_skills) + '</p>' +
      '<p><b>Missing Skills:</b> ' + esc(j.missing_skills) + '</p>' +
      '<p><b>Selected Resume:</b> ' + esc(j.selected_resume) + ' (' + esc(doc.customised_resume_name || '') + ')</p>' +
      '<pre style="white-space:pre-wrap;background:var(--bg);padding:8px;border-radius:6px;max-height:140px;overflow:auto;">' + esc(doc.cover_letter_content || '') + '</pre>' +
    '</div>' +
    '<div class="card"><h4>Section C — Generated Email</h4>' +
      '<p><b>To:</b> ' + esc(em.recipient_email || 'N/A') + ' | <b>Status:</b> ' + esc(em.email_sent_status || '') + '</p>' +
      '<input id="waEditSubj" value="' + esc(em.subject || '') + '" style="width:100%;margin:4px 0;padding:6px;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:6px;" />' +
      '<textarea id="waEditEmail" rows="7" style="width:100%;padding:6px;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:6px;">' + esc(em.email_body || '') + '</textarea>' +
      '<div style="display:flex;gap:6px;margin-top:6px;"><button class="btn" onclick="saveWaEdit(' + j.id + ')">Save Edits</button><button class="btn" onclick="regenWa(' + j.id + ')">Regenerate</button></div>' +
    '</div>' +
    '<div class="card"><h4>Section D &amp; E — WhatsApp Message &amp; Approval</h4>' +
      '<p><b>To:</b> ' + esc(wa.recipient_number || 'N/A') + ' | <b>Status:</b> ' + esc(wa.whatsapp_sent_status || '') + '</p>' +
      '<textarea id="waEditMsg" rows="7" style="width:100%;padding:6px;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:6px;">' + esc(wa.message_body || '') + '</textarea>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">' +
        '<button class="btn primary" onclick="approveWa(' + j.id + ',\\'approve_both\\')">Approve Both</button>' +
        '<button class="btn success" onclick="approveWa(' + j.id + ',\\'mark_sent\\')">Mark Sent</button>' +
        '<button class="btn" onclick="approveWa(' + j.id + ',\\'approve_email\\')">Approve Email Only</button>' +
        '<button class="btn" onclick="approveWa(' + j.id + ',\\'approve_whatsapp\\')">Approve WhatsApp Only</button>' +
        (app.direct_whatsapp_link ? '<a class="btn success" target="_blank" href="' + esc(app.direct_whatsapp_link) + '">Open WhatsApp</a>' : '') +
        '<button class="btn danger" onclick="approveWa(' + j.id + ',\\'reject\\')">Reject</button>' +
        '<button class="btn" onclick="approveWa(' + j.id + ',\\'skip\\')">Skip</button>' +
      '</div>' +
    '</div>';
  document.getElementById('waPreviewModal').classList.add('open');
}

async function saveWaEdit(id) {
  await fetch('/api/whatsapp/jobs/' + id + '/edit', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({
      subject: document.getElementById('waEditSubj').value,
      email_body: document.getElementById('waEditEmail').value,
      message_body: document.getElementById('waEditMsg').value
    })
  });
  alert('Saved. Renewed approval required before sending.');
  loadWaDashboard();
}

async function regenWa(id) {
  await fetch('/api/whatsapp/jobs/' + id + '/regenerate', { method: 'POST' });
  openWaPreview(id);
}

async function approveWa(id, action) {
  const res = await fetch('/api/whatsapp/jobs/' + id + '/approve', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ action })
  }).then(r => r.json());
  if (res.ok) {
    document.getElementById('waPreviewModal').classList.remove('open');
    loadWaDashboard();
  } else {
    alert(res.error || 'Action failed');
  }
}

async function addWaGroup() {
  const group_name = document.getElementById('waNewGroup').value.trim();
  if (!group_name) return;
  await fetch('/api/whatsapp/groups', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ group_name }) });
  document.getElementById('waNewGroup').value = '';
  loadWaDashboard();
}

async function saveWaSettings() {
  await fetch('/api/whatsapp/settings', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({
      min_ats_score: document.getElementById('waSetMinAts').value,
      whatsapp_account: document.getElementById('waSetAccount').value,
      ocr_enabled: document.getElementById('waSetOcr').value,
      require_approval: document.getElementById('waSetApproval').value
    })
  });
  alert('WhatsApp settings saved.');
}

function exportWaExcel() {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(WA_ROWS), 'WhatsApp_Jobs');
  XLSX.writeFile(wb, 'whatsapp_jobs_export.xlsx');
}

function exportWaCsv() {
  const cols = WA_ALL_COLS.map(([k]) => k);
  const lines = [cols.join(',')].concat(WA_ROWS.map(r => cols.map(c => '"' + String(r[c] ?? '').replace(/"/g, '""') + '"').join(',')));
  const blob = new Blob([lines.join('\\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'whatsapp_jobs_export.csv';
  a.click();
}
`;
