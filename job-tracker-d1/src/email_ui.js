export const EMAIL_TAB_HTML = `
  <section id="secEmails" class="hidden">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
      <div>
        <h2 style="margin:0;font-size:18px;display:flex;align-items:center;gap:10px;">
          Emails Job data
          <span id="gmailStatusBadge" class="badge">Checking Gmail...</span>
        </h2>
        <div id="combinedStatsLine" style="font-size:12px;color:var(--muted);margin-top:4px;"></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button class="btn btn-primary" onclick="scanEmailsNow('incremental')">Scan Emails Now</button>
        <button class="btn" onclick="scanEmailsNow('historical')">Sync Gmail (Historical)</button>
        <button class="btn" onclick="connectGmailOAuth()">Connect Gmail OAuth</button>
        <button class="btn" onclick="bulkApproveSelected()">Bulk Approve Selected</button>
        <button class="btn btn-excel" onclick="exportEmailExcel()">Export Excel</button>
        <button class="btn" onclick="exportEmailCSV()">Export CSV</button>
        <button class="btn" onclick="loadEmailDashboard()">Refresh Database</button>
      </div>
    </div>

    <div class="bi-tier-label">Tier 1 — Gmail Executive KPIs &amp; Pipeline Health</div>
    <div class="kpis" id="emailKpiGrid"></div>

    <div id="emailChartsRow" class="charts" style="margin-bottom:14px;">
      <div class="card"><h3>Email Application Status Funnel <span class="status-pill">Live D1</span></h3><canvas id="cEmailStatus"></canvas></div>
      <div class="card"><h3>Email Sources &amp; Job Portals <span class="status-pill">ATS &amp; Volume</span></h3><canvas id="cEmailPortal"></canvas></div>
    </div>

    <div class="bi-tier-label">Tier 2 &amp; 3 — Operational Views &amp; Master Drilldown</div>
    <div id="emailSubTabs" class="nav-tabs" style="margin-bottom:14px;"></div>

    <div class="filters" id="emailFiltersBar">
      <div><label>Search (Company / Role / HR / Subject)</label><input id="efSearch" placeholder="Search..." oninput="debouncedEmailLoad()" /></div>
      <div><label>Company</label><input id="efCompany" placeholder="Company..." oninput="debouncedEmailLoad()" /></div>
      <div><label>Category</label>
        <select id="efCategory" onchange="loadEmailJobs()">
          <option value="">All Categories</option>
          <option>Recruiter Email</option>
          <option>Recruiter Invitation</option>
          <option>Job Alert</option>
          <option>Job Portal Email</option>
          <option>Company Career Opportunity</option>
          <option>Employee Referral</option>
          <option>Interview Invitation</option>
          <option>Application Status Update</option>
          <option>Recruiter Follow-up</option>
          <option>Rejection Email</option>
          <option>Offer Letter</option>
        </select>
      </div>
      <div><label>Status</label>
        <select id="efStatus" onchange="loadEmailJobs()">
          <option value="">All Statuses</option>
        </select>
      </div>
      <div><label>Min ATS %</label><input id="efMinAts" type="number" min="0" max="100" placeholder="0" oninput="debouncedEmailLoad()" /></div>
      <div><label>Date From</label><input id="efFrom" type="date" onchange="loadEmailJobs()" /></div>
      <div><label>Date To</label><input id="efTo" type="date" onchange="loadEmailJobs()" /></div>
      <div style="display:flex;align-items:flex-end;gap:6px;">
        <button class="btn" style="width:100%;" onclick="toggleColPicker()">Columns (50)</button>
      </div>
    </div>

    <div id="colPickerBox" class="card hidden" style="margin-bottom:14px;">
      <h3>Column Visibility (Master Email Job Data Table) <button class="btn btn-sm" onclick="toggleColPicker()">Close</button></h3>
      <div id="colPickerList" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px;font-size:12px;"></div>
    </div>

    <div id="emailSubContent"></div>
  </section>

  <div class="modal-bg" id="emailDetailModal">
    <div class="modal" style="max-width:920px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h2 id="edModalTitle" style="margin:0;font-size:17px;">Email Job Details</h2>
        <button class="btn btn-sm" onclick="closeEmailModal()">Close</button>
      </div>
      <div id="edModalBody"></div>
    </div>
  </div>
`;

export const EMAIL_TAB_SCRIPT = `
let EMAIL_DASH = null;
let EMAIL_JOBS = [];
let EMAIL_INBOX = [];
let EMAIL_LOGS = [];
let EMAIL_HISTORY = [];
let EMAIL_FOLLOWUPS = [];
let EMAIL_SETTINGS = null;
let EMAIL_SUBTAB = 'Overview';
let EMAIL_SELECTED = new Set();
let EMAIL_PAGE = 1;
let EMAIL_PAGE_SIZE = 15;
let EMAIL_TIMER = null;

const EMAIL_SUBTABS = [
  'Overview', 'All Job Emails', 'Extracted Jobs', 'ATS Matched Jobs',
  'Pending Approval', 'Applied Jobs', 'Email Replies', 'Resume & Cover Letters',
  'Recruiter Details', 'Interviews', 'Follow-ups', 'Rejected Jobs',
  'Duplicate Jobs', 'Failed Applications', 'Application History',
  'Automation Logs', 'Settings'
];

const MASTER_COLUMNS = [
  ['id', 'Record ID', true],
  ['received_date', 'Email Received Date', true],
  ['received_time', 'Email Received Time', false],
  ['email_subject', 'Email Subject', true],
  ['sender_name', 'Sender Name', false],
  ['sender_email', 'Sender Email', false],
  ['email_category', 'Email Category', true],
  ['company_name', 'Company Name', true],
  ['job_role', 'Job Role', true],
  ['job_location', 'Job Location', true],
  ['work_mode', 'Work Mode', false],
  ['experience_required', 'Experience Required', false],
  ['salary_offered', 'Salary Offered', false],
  ['required_skills', 'Required Skills', false],
  ['job_description', 'Job Description', false],
  ['job_source', 'Job Source', false],
  ['job_portal_name', 'Job Portal Name', true],
  ['job_portal_link', 'Job Portal Link', false],
  ['direct_apply_link', 'Direct Apply Link', true],
  ['hr_name', 'HR Name', true],
  ['hr_email', 'HR Email', true],
  ['hr_mobile', 'HR Mobile Number', true],
  ['ats_score', 'ATS Score', true],
  ['matching_skills', 'Matching Skills', false],
  ['missing_skills', 'Missing Skills', false],
  ['selected_resume', 'Selected Resume', true],
  ['customised_resume_name', 'Customised Resume', false],
  ['cover_letter_content', 'Cover Letter', false],
  ['original_email_body', 'Original Email Body', false],
  ['generated_reply_body', 'Generated Reply Body', false],
  ['email_reply_status', 'Email Reply Status', true],
  ['email_sent_date', 'Email Sent Date', false],
  ['application_method', 'Application Method', true],
  ['application_status', 'Application Status', true],
  ['application_date', 'Application Date', false],
  ['application_reference_id', 'Application Reference ID', false],
  ['recruiter_response', 'Recruiter Response', false],
  ['interview_status', 'Interview Status', false],
  ['interview_date', 'Interview Date', false],
  ['followup_date', 'Follow-up Date', true],
  ['followup_status', 'Follow-up Status', false],
  ['approval_status', 'Approval Status', true],
  ['duplicate_status', 'Duplicate Status', true],
  ['error_details', 'Error Details', false],
  ['gmail_link', 'Original Gmail Link', false],
  ['direct_email_link', 'Direct Email Link', false],
  ['direct_whatsapp_link', 'Direct WhatsApp Link', false],
  ['updated_at', 'Last Updated', false],
  ['remarks', 'Remarks', false]
];

let VISIBLE_COLS = new Set(MASTER_COLUMNS.filter(c => c[2]).map(c => c[0]));

function debouncedEmailLoad() {
  clearTimeout(EMAIL_TIMER);
  EMAIL_TIMER = setTimeout(() => { EMAIL_PAGE = 1; loadEmailJobs(); }, 250);
}

function renderEmailSubTabs() {
  document.getElementById('emailSubTabs').innerHTML = EMAIL_SUBTABS.map(st =>
    '<button class="tab-btn ' + (EMAIL_SUBTAB === st ? 'active' : '') + '" onclick="switchEmailSubTab(\\'' + st + '\\')">' + esc(st) + '</button>'
  ).join('');
}

function switchEmailSubTab(st) {
  EMAIL_SUBTAB = st;
  EMAIL_PAGE = 1;
  renderEmailSubTabs();
  renderEmailSubView();
}

function toggleColPicker() {
  const box = document.getElementById('colPickerBox');
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden')) {
    document.getElementById('colPickerList').innerHTML = MASTER_COLUMNS.map(([k, lbl]) =>
      '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" ' + (VISIBLE_COLS.has(k) ? 'checked' : '') + ' onchange="toggleCol(\\'' + k + '\\', this.checked)" /> ' + esc(lbl) + '</label>'
    ).join('');
  }
}

function toggleCol(k, checked) {
  if (checked) VISIBLE_COLS.add(k); else VISIBLE_COLS.delete(k);
  try { localStorage.setItem('email_visible_cols_v1', JSON.stringify([...VISIBLE_COLS])); } catch {}
  renderEmailSubView();
}
try {
  const savedCols = JSON.parse(localStorage.getItem('email_visible_cols_v1') || 'null');
  if (Array.isArray(savedCols) && savedCols.length) VISIBLE_COLS = new Set(savedCols);
} catch {}

async function loadEmailDashboard() {
  renderEmailSubTabs();
  const [dashRes, settingsRes] = await Promise.all([
    fetch('/api/email/dashboard').then(r => r.json()),
    fetch('/api/email/settings').then(r => r.json())
  ]);
  EMAIL_DASH = dashRes;
  EMAIL_SETTINGS = settingsRes;

  const badge = document.getElementById('gmailStatusBadge');
  badge.textContent = dashRes.gmailConnected ? ('Gmail Connected (' + (dashRes.gmailMode || 'OAuth') + '): ' + dashRes.gmailAccount) : 'Gmail Setup Required (See Settings)';
  badge.style.color = dashRes.gmailConnected ? '#34d399' : '#fbbf24';

  const m = dashRes.metrics || {};
  document.getElementById('combinedStatsLine').textContent =
    'Combined Applications (Portal + Email): ' + (m.combinedTotalApplications || 0) + ' | Email-Sourced Jobs: ' + (m.totalJobsExtracted || 0);

  const sel = document.getElementById('efStatus');
  if (sel.options.length <= 1 && settingsRes.lifecycleStatuses) {
    for (const s of settingsRes.lifecycleStatuses) {
      const o = document.createElement('option');
      o.value = s; o.textContent = s;
      sel.appendChild(o);
    }
  }

  const cards = [
    ['Total Emails Scanned', m.totalEmailsScanned || 0],
    ['Total Job-Related Emails', m.totalJobRelatedEmails || 0],
    ['Total Jobs Extracted', m.totalJobsExtracted || 0],
    ['Eligible Jobs', m.eligibleJobs || 0],
    ['ATS Matched Jobs', m.atsMatchedJobs || 0],
    ['Applications Submitted', m.applicationsSubmitted || 0],
    ['Applications Pending Approval', m.applicationsPendingApproval || 0],
    ['Emails Replied', m.emailsReplied || 0],
    ['Replies Pending', m.repliesPending || 0],
    ['Interviews Scheduled', m.interviewsScheduled || 0],
    ['Follow-ups Pending', m.followupsPending || 0],
    ['Rejected Applications', m.rejectedApplications || 0],
    ['Duplicate Jobs', m.duplicateJobs || 0],
    ['Expired Jobs', m.expiredJobs || 0],
    ['Failed Applications', m.failedApplications || 0],
    ['Manual Action Required', m.manualActionRequired || 0]
  ];
  document.getElementById('emailKpiGrid').innerHTML = cards.map(([l, v]) =>
    '<div class="kpi"><div class="lbl">' + esc(l) + '</div><div class="val">' + esc(String(v ?? 0)) + '</div></div>'
  ).join('');

  await Promise.all([loadEmailJobs(), loadEmailAuxData()]);
}

async function loadEmailAuxData() {
  const [inb, logs, hist, fu] = await Promise.all([
    fetch('/api/email/inbox').then(r => r.json()),
    fetch('/api/email/logs').then(r => r.json()),
    fetch('/api/email/history').then(r => r.json()),
    fetch('/api/email/followups').then(r => r.json())
  ]);
  EMAIL_INBOX = inb.data || [];
  EMAIL_LOGS = logs.data || [];
  EMAIL_HISTORY = hist.data || [];
  EMAIL_FOLLOWUPS = fu.data || [];
  renderEmailSubView();
}

async function loadEmailJobs() {
  const p = new URLSearchParams();
  const map = { search: 'efSearch', company: 'efCompany', category: 'efCategory', status: 'efStatus', min_ats: 'efMinAts', date_from: 'efFrom', date_to: 'efTo' };
  for (const [k, id] of Object.entries(map)) {
    const v = document.getElementById(id)?.value?.trim();
    if (v) p.set(k, v);
  }
  const res = await fetch('/api/email/jobs?' + p.toString()).then(r => r.json());
  EMAIL_JOBS = res.data || [];
  drawEmailBiCharts();
  renderEmailSubView();
}

function drawEmailBiCharts() {
  if (typeof drawChart !== 'function') return;
  const bySt = {};
  const byPortal = {};
  for (const j of EMAIL_JOBS) {
    const st = j.status || 'Unknown';
    bySt[st] = (bySt[st] || 0) + 1;
    const pt = j.job_portal_name || j.job_source || 'Direct Email';
    byPortal[pt] = (byPortal[pt] || 0) + 1;
  }
  drawChart('cEmailStatus', 'doughnut', bySt, ['#34d399', '#38bdf8', '#fbbf24', '#f87171', '#818cf8', '#a78bfa']);
  drawChart('cEmailPortal', 'bar', byPortal, '#818cf8');
}

function getFilteredJobsForSubTab() {
  switch (EMAIL_SUBTAB) {
    case 'ATS Matched Jobs': return EMAIL_JOBS.filter(j => Number(j.ats_score || 0) >= 85);
    case 'Pending Approval': return EMAIL_JOBS.filter(j => j.status === 'Pending Approval' || j.approval_status === 'Pending Approval');
    case 'Applied Jobs': return EMAIL_JOBS.filter(j => ['Applied', 'Application Confirmed', 'Email Sent', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Offer Received'].includes(j.status));
    case 'Email Replies': return EMAIL_JOBS.filter(j => j.reply_id);
    case 'Resume & Cover Letters': return EMAIL_JOBS.filter(j => j.selected_resume || j.cover_letter_content);
    case 'Recruiter Details': return EMAIL_JOBS.filter(j => j.hr_name || j.hr_email || j.hr_mobile);
    case 'Interviews': return EMAIL_JOBS.filter(j => j.status === 'Interview Scheduled' || j.interview_status);
    case 'Rejected Jobs': return EMAIL_JOBS.filter(j => j.status === 'Rejected');
    case 'Duplicate Jobs': return EMAIL_JOBS.filter(j => j.duplicate_status !== 'Unique' || j.status === 'Already Applied');
    case 'Failed Applications': return EMAIL_JOBS.filter(j => j.status === 'Failed' || j.status === 'Manual Action Required');
    default: return EMAIL_JOBS;
  }
}

function renderEmailSubView() {
  const container = document.getElementById('emailSubContent');
  if (!container) return;

  if (EMAIL_SUBTAB === 'Overview') {
    const logsHtml = makeSummaryTable(
      ['Run Type', 'Status', 'Scanned', 'Job Emails', 'Extracted', 'Duplicates', 'Errors', 'Time'],
      (EMAIL_LOGS || []).slice(0, 8).map(l => [l.run_type, l.status, l.emails_scanned, l.job_emails_found, l.jobs_extracted, l.duplicates_skipped, l.errors_count, l.started_at])
    );
    container.innerHTML =
      '<div class="charts">' +
      '<div class="card"><h3>Recent Automation Runs</h3><div class="mini-table-wrap">' + logsHtml + '</div></div>' +
      '<div class="card"><h3>Latest Extracted Email Opportunities</h3>' + renderMasterJobsTable(EMAIL_JOBS.slice(0, 10), true) + '</div>' +
      '</div>';
    return;
  }

  if (EMAIL_SUBTAB === 'All Job Emails') {
    container.innerHTML = '<div class="table-wrap">' + makeSummaryTable(
      ['ID', 'Date', 'Time', 'Sender', 'Email', 'Subject', 'Category', 'Job Related', 'Gmail'],
      EMAIL_INBOX.map(e => [e.id, e.received_date, e.received_time, e.sender_name, e.sender_email, e.subject, e.email_category, e.is_job_related ? 'Yes' : 'No', e.gmail_link ? 'Open' : ''])
    ) + '</div>';
    return;
  }

  if (EMAIL_SUBTAB === 'Follow-ups') {
    container.innerHTML = '<div class="table-wrap">' + makeSummaryTable(
      ['ID', 'Company', 'Role', 'HR', 'HR Email', 'Follow-up #', 'Date', 'Status', 'Stopped Reason'],
      EMAIL_FOLLOWUPS.map(f => [f.id, f.company_name, f.job_role, f.hr_name, f.hr_email, f.followup_number, f.followup_date, f.followup_status, f.stopped_reason])
    ) + '</div>';
    return;
  }

  if (EMAIL_SUBTAB === 'Application History') {
    container.innerHTML = '<div class="table-wrap">' + makeSummaryTable(
      ['ID', 'Company', 'Role', 'Old Status', 'New Status', 'Reason', 'Actor', 'Timestamp'],
      EMAIL_HISTORY.map(h => [h.id, h.company_name, h.job_role, h.old_status, h.new_status, h.reason, h.actor, h.created_at])
    ) + '</div>';
    return;
  }

  if (EMAIL_SUBTAB === 'Automation Logs') {
    container.innerHTML = '<div class="table-wrap">' + makeSummaryTable(
      ['ID', 'Run Type', 'Status', 'Scanned', 'Job Emails', 'Extracted', 'Duplicates', 'Errors', 'Details', 'Started'],
      EMAIL_LOGS.map(l => [l.id, l.run_type, l.status, l.emails_scanned, l.job_emails_found, l.jobs_extracted, l.duplicates_skipped, l.errors_count, l.details, l.started_at])
    ) + '</div>';
    return;
  }

  if (EMAIL_SUBTAB === 'Settings') {
    const s = EMAIL_SETTINGS?.settings || {};
    container.innerHTML =
      '<div class="card"><h3>Email Automation &amp; Gmail Connection Settings</h3>' +
      '<div style="background:#0b1120;border:1px solid #1f2937;border-radius:8px;padding:12px;margin-bottom:14px;font-size:12.5px;line-height:1.5;">' +
      '<strong>Quickest Way to Connect Gmail (No Google Cloud Console Needed):</strong><br/>' +
      '1. Open <a href="https://script.google.com" target="_blank">script.google.com</a> signed in as <code>mdahmed08061994@gmail.com</code> → New Project.<br/>' +
      '2. Click <b>Copy Apps Script Code</b> below, paste it into the editor, and click <b>Deploy → New deployment → Web app</b> (Execute as: <b>Me</b>, Who has access: <b>Anyone</b>).<br/>' +
      '3. Paste the Web App URL into <b>Gmail Apps Script Bridge URL</b> below and click <b>Save Settings</b>.' +
      '</div>' +
      '<div class="form-grid">' +
      '<div><label>Gmail Account</label><input id="esAccount" value="' + esc(s.gmail_account_email || 'mdahmed08061994@gmail.com') + '" /></div>' +
      '<div class="full"><label>Gmail Apps Script Bridge URL (Recommended)</label><input id="esBridgeUrl" value="' + esc(s.gmail_bridge_url || '') + '" placeholder="https://script.google.com/macros/s/.../exec" /></div>' +
      '<div><label>Min ATS Score (%)</label><input id="esMinAts" type="number" value="' + esc(s.min_ats_score || 85) + '" /></div>' +
      '<div><label>Daily Application Limit</label><input id="esDailyLimit" type="number" value="' + esc(s.daily_limit || 25) + '" /></div>' +
      '<div><label>Follow-up Interval (Days)</label><input id="esFuDays" type="number" value="' + esc(s.followup_interval_days || 3) + '" /></div>' +
      '<div><label>Monitoring Interval (Minutes)</label><input id="esScanMin" type="number" value="' + esc(s.scan_interval_minutes || 30) + '" /></div>' +
      '<div><label>Daily Processing Time (IST)</label><input id="esDailyTime" value="' + esc(s.daily_scan_time_ist || '08:00') + '" /></div>' +
      '<div><label>Gmail OAuth Client ID (Optional)</label><input id="esClientId" placeholder="' + (EMAIL_SETTINGS?.hasClientId ? 'Configured' : 'Enter Google OAuth Client ID') + '" /></div>' +
      '<div><label>Gmail OAuth Client Secret (Optional)</label><input id="esClientSecret" type="password" placeholder="' + (EMAIL_SETTINGS?.hasClientSecret ? 'Configured (hidden)' : 'Enter Client Secret') + '" /></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary" onclick="saveEmailSettings()">Save Settings</button>' +
      '<button class="btn" onclick="copyAppsScriptCode()">Copy Apps Script Code</button>' +
      '<button class="btn" onclick="connectGmailOAuth()">Authorize Gmail OAuth</button>' +
      '</div></div>';
    return;
  }

  const list = getFilteredJobsForSubTab();
  container.innerHTML = renderMasterJobsTable(list, false);
}

function renderMasterJobsTable(rows, compact) {
  const cols = compact
    ? MASTER_COLUMNS.filter(c => ['id', 'received_date', 'company_name', 'job_role', 'hr_name', 'ats_score', 'selected_resume', 'email_reply_status', 'application_status', 'followup_date'].includes(c[0]))
    : MASTER_COLUMNS.filter(c => VISIBLE_COLS.has(c[0]));

  const start = compact ? 0 : (EMAIL_PAGE - 1) * EMAIL_PAGE_SIZE;
  const pageRows = compact ? rows : rows.slice(start, start + EMAIL_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(rows.length / EMAIL_PAGE_SIZE));

  let pagHtml = '';
  if (!compact) {
    pagHtml = '<div class="pagination-bar"><span>Showing ' + pageRows.length + ' of ' + rows.length + ' email jobs (Page ' + EMAIL_PAGE + '/' + totalPages + ')</span>' +
      '<div class="page-btns"><button class="page-btn" onclick="EMAIL_PAGE=Math.max(1,EMAIL_PAGE-1);renderEmailSubView()">Prev</button>' +
      '<button class="page-btn" onclick="EMAIL_PAGE=Math.min(' + totalPages + ',EMAIL_PAGE+1);renderEmailSubView()">Next</button></div></div>';
  }

  const headHtml = '<th><input type="checkbox" onchange="toggleSelectAllEmail(this.checked)" /></th><th>Actions</th>' +
    cols.map(([, lbl]) => '<th>' + esc(lbl) + '</th>').join('');

  const bodyHtml = pageRows.map(r => {
    const actions =
      '<button class="btn btn-sm" onclick="viewEmailJob(' + r.id + ')">View</button> ' +
      '<button class="btn btn-sm btn-primary" onclick="approveAndSend(' + r.id + ')">Approve &amp; Send</button> ' +
      '<button class="btn btn-sm" onclick="approveAndApply(' + r.id + ')">Approve &amp; Apply</button> ' +
      '<button class="btn btn-sm" onclick="scheduleFollowup(' + r.id + ')">Follow-up</button> ' +
      '<button class="btn btn-sm" onclick="updateEmailStatusPrompt(' + r.id + ')">Status</button>';

    const cells = cols.map(([k]) => {
      const v = r[k];
      if (k === 'ats_score') return '<td><strong>' + esc(v || 0) + '%</strong></td>';
      if (k === 'direct_apply_link' || k === 'job_portal_link' || k === 'gmail_link' || k === 'direct_email_link' || k === 'direct_whatsapp_link') {
        return v ? '<td><a href="' + esc(v) + '" target="_blank">Open</a></td>' : '<td></td>';
      }
      if (k === 'application_status' || k === 'email_reply_status' || k === 'duplicate_status') {
        return '<td><span class="pill pill-status">' + esc(v || '') + '</span></td>';
      }
      const str = String(v ?? '');
      return '<td class="' + (str.length > 45 ? 'wrap-cell' : '') + '">' + esc(str.slice(0, 140)) + '</td>';
    }).join('');

    return '<tr><td><input type="checkbox" ' + (EMAIL_SELECTED.has(r.id) ? 'checked' : '') + ' onchange="toggleEmailSelect(' + r.id + ', this.checked)" /></td><td style="white-space:nowrap;">' + actions + '</td>' + cells + '</tr>';
  }).join('');

  return pagHtml + '<div class="table-wrap"><table><thead><tr>' + headHtml + '</tr></thead><tbody>' + bodyHtml + '</tbody></table></div>';
}

function toggleEmailSelect(id, checked) {
  if (checked) EMAIL_SELECTED.add(id); else EMAIL_SELECTED.delete(id);
}

function toggleSelectAllEmail(checked) {
  EMAIL_SELECTED.clear();
  if (checked) getFilteredJobsForSubTab().forEach(r => EMAIL_SELECTED.add(r.id));
  renderEmailSubView();
}

async function scanEmailsNow(mode) {
  const res = await fetch('/api/email/scan', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode })
  }).then(r => r.json());
  if (!res.ok) {
    if (res.needsSetup) {
      switchEmailSubTab('Settings');
    }
    alert('Gmail Setup Required: ' + (res.error || 'Unknown error'));
    return;
  }
  alert('Scan complete! Scanned: ' + res.emailsScanned + ', Job Emails: ' + res.jobEmailsFound + ', Extracted: ' + res.jobsExtracted + ', Duplicates skipped: ' + res.duplicatesSkipped);
  loadEmailDashboard();
}

function copyAppsScriptCode() {
  const code = [
    'function doGet(e) {',
    '  var mode = (e && e.parameter && e.parameter.mode) || "incremental";',
    '  var max = Number((e && e.parameter && e.parameter.max) || 25);',
    '  var q = mode === "historical" ? "newer_than:90d" : "newer_than:3d";',
    '  var threads = GmailApp.search(q, 0, max);',
    '  var emails = [];',
    '  threads.forEach(function(t) {',
    '    var msgs = t.getMessages();',
    '    var m = msgs[msgs.length - 1];',
    '    var dt = m.getDate();',
    '    var from = m.getFrom();',
    '    var em = (from.match(/<([^>]+)>/) || [])[1] || from;',
    '    emails.push({',
    '      email_id: m.getId(),',
    '      thread_id: t.getId(),',
    '      received_date: Utilities.formatDate(dt, "Asia/Kolkata", "yyyy-MM-dd"),',
    '      received_time: Utilities.formatDate(dt, "Asia/Kolkata", "HH:mm:ss"),',
    '      received_at: dt.toISOString(),',
    '      sender_name: from.replace(/<[^>]+>/, "").replace(/"/g, "").trim(),',
    '      sender_email: em.trim(),',
    '      subject: m.getSubject(),',
    '      body_text: m.getPlainBody().slice(0, 6000)',
    '    });',
    '  });',
    '  return ContentService.createTextOutput(JSON.stringify({ ok: true, emails: emails })).setMimeType(ContentService.MimeType.JSON);',
    '}',
    'function doPost(e) {',
    '  var d = JSON.parse(e.postData.contents || "{}");',
    '  if (d.action === "send" && d.to && d.bodyText) {',
    '    if (d.threadId) { GmailApp.getThreadById(d.threadId).reply(d.bodyText); }',
    '    else { GmailApp.sendEmail(d.to, d.subject || "Application", d.bodyText); }',
    '    return ContentService.createTextOutput(JSON.stringify({ ok: true, id: "gas_" + Date.now() })).setMimeType(ContentService.MimeType.JSON);',
    '  }',
    '  return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Invalid action" })).setMimeType(ContentService.MimeType.JSON);',
    '}'
  ].join('\\n');
  navigator.clipboard.writeText(code);
  alert('Apps Script code copied! Paste it in script.google.com, deploy as Web App (Anyone), and paste the URL in Settings.');
}

async function connectGmailOAuth() {
  const res = await fetch('/api/email/gmail/auth').then(r => r.json());
  if (!res.ok) { alert(res.error || 'Configure Gmail OAuth Client ID & Secret in Settings first.'); return; }
  window.open(res.authUrl, '_blank');
}

async function saveEmailSettings() {
  const payload = {
    gmail_account_email: document.getElementById('esAccount').value,
    gmail_bridge_url: document.getElementById('esBridgeUrl').value,
    min_ats_score: document.getElementById('esMinAts').value,
    daily_limit: document.getElementById('esDailyLimit').value,
    followup_interval_days: document.getElementById('esFuDays').value,
    scan_interval_minutes: document.getElementById('esScanMin').value,
    daily_scan_time_ist: document.getElementById('esDailyTime').value,
    gmail_client_id: document.getElementById('esClientId').value,
    gmail_client_secret: document.getElementById('esClientSecret').value
  };
  await fetch('/api/email/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  alert('Settings saved.');
  loadEmailDashboard();
}

async function approveAndSend(id) {
  const res = await fetch('/api/email/jobs/' + id + '/approve-send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json());
  if (!res.ok) { alert('Send failed: ' + res.error); return; }
  loadEmailDashboard();
}

async function approveAndApply(id) {
  const res = await fetch('/api/email/jobs/' + id + '/approve-apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json());
  if (!res.ok) { alert('Apply failed: ' + res.error); return; }
  loadEmailDashboard();
}

async function bulkApproveSelected() {
  const ids = Array.from(EMAIL_SELECTED);
  if (!ids.length) { alert('Select at least one row.'); return; }
  await fetch('/api/email/bulk-approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) });
  EMAIL_SELECTED.clear();
  loadEmailDashboard();
}

async function scheduleFollowup(id) {
  const res = await fetch('/api/email/jobs/' + id + '/followup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json());
  if (!res.ok) { alert(res.error); return; }
  alert('Follow-up scheduled for ' + res.followup_date + ' (Pending Approval)');
  loadEmailDashboard();
}

async function updateEmailStatusPrompt(id) {
  const st = prompt('Enter new status (e.g. Shortlisted, Interview Scheduled, Recruiter Responded, Rejected, Skipped, Manual Action Required):');
  if (!st) return;
  const reason = prompt('Reason for status update:') || '';
  const res = await fetch('/api/email/jobs/' + id + '/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: st.trim(), reason }) }).then(r => r.json());
  if (!res.ok) { alert(res.error); return; }
  loadEmailDashboard();
}

async function viewEmailJob(id) {
  const d = await fetch('/api/email/jobs/' + id).then(r => r.json());
  if (!d.ok) return;
  const j = d.job;
  document.getElementById('edModalTitle').textContent = j.company_name + ' — ' + j.job_role + ' (ATS ' + j.ats_score + '%)';
  document.getElementById('edModalBody').innerHTML =
    '<div style="display:grid;gap:12px;font-size:13px;">' +
    '<div><strong>HR:</strong> ' + esc(j.hr_name) + ' | ' + esc(j.hr_email) + ' | ' + esc(j.hr_mobile) + '</div>' +
    '<div><strong>Resume:</strong> ' + esc(d.documents?.selected_resume) + ' | <strong>Status:</strong> ' + esc(j.status) + ' | <strong>Duplicate:</strong> ' + esc(j.duplicate_status) + '</div>' +
    '<div><strong>Original Email Subject:</strong> ' + esc(d.inbox?.subject) + '<pre style="white-space:pre-wrap;background:#0b1120;padding:10px;border-radius:8px;max-height:160px;overflow:auto;">' + esc(d.inbox?.body_text) + '</pre></div>' +
    '<div><strong>Cover Letter:</strong><pre style="white-space:pre-wrap;background:#0b1120;padding:10px;border-radius:8px;max-height:160px;overflow:auto;">' + esc(d.documents?.cover_letter_content) + '</pre></div>' +
    '<div><strong>Reply Draft (' + esc(d.reply?.reply_status) + '):</strong><textarea id="edReplyBox" rows="5" style="width:100%;background:#0b1120;color:#f3f4f6;border:1px solid #1f2937;border-radius:8px;padding:8px;">' + esc(d.reply?.reply_body) + '</textarea></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
    '<button class="btn btn-primary" onclick="saveAndSendReply(' + j.id + ')">Approve &amp; Send Reply</button>' +
    '<button class="btn" onclick="saveReplyDraft(' + j.id + ')">Save Reply Draft</button>' +
    '<button class="btn" onclick="reanalyzeEmailJob(' + j.id + ')">Re-Analyze ATS</button>' +
    '</div></div>';
  document.getElementById('emailDetailModal').classList.add('open');
}

function closeEmailModal() { document.getElementById('emailDetailModal').classList.remove('open'); }

async function saveReplyDraft(id) {
  const reply_body = document.getElementById('edReplyBox').value;
  await fetch('/api/email/jobs/' + id + '/reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reply_body }) });
  alert('Draft saved.');
  loadEmailDashboard();
}

async function saveAndSendReply(id) {
  const reply_body = document.getElementById('edReplyBox').value;
  const res = await fetch('/api/email/jobs/' + id + '/approve-send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reply_body }) }).then(r => r.json());
  if (!res.ok) { alert(res.error); return; }
  closeEmailModal();
  loadEmailDashboard();
}

async function reanalyzeEmailJob(id) {
  await fetch('/api/email/jobs/' + id + '/analyze', { method: 'POST' });
  viewEmailJob(id);
  loadEmailDashboard();
}

function exportEmailExcel() {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(EMAIL_JOBS), 'Emails_Job_Data');
  XLSX.writeFile(wb, 'emails_job_data_export.xlsx');
}

function exportEmailCSV() {
  const ws = XLSX.utils.json_to_sheet(EMAIL_JOBS);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'emails_job_data_export.csv';
  a.click();
}
`;
