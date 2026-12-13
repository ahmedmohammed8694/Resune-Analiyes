import {
  CANDIDATE_PROFILE, AVAILABLE_RESUMES, LIFECYCLE_STATUSES,
  classifyEmail, extractJobsFromEmail, evaluateEligibilityAndAts,
  buildApplicationDocuments, generateEmailReply, normalizeUrl, isNoReplyEmail, sanitizeUntrustedText
} from "./email_engine.js";
import {
  getSetting, setSetting, getGmailConfig, buildGmailAuthUrl,
  exchangeCodeForTokens, getAccessToken, fetchGmailMessages, sendGmailReply,
  fetchEmailsViaBridge, sendReplyViaBridge
} from "./gmail_api.js";

let EMAIL_TABLES_READY = false;

export async function ensureEmailTables(db) {
  if (EMAIL_TABLES_READY) return;
  const stmts = [
    `CREATE TABLE IF NOT EXISTS email_inbox (id INTEGER PRIMARY KEY AUTOINCREMENT, email_id TEXT UNIQUE NOT NULL, thread_id TEXT NOT NULL DEFAULT '', received_date TEXT NOT NULL DEFAULT '', received_time TEXT NOT NULL DEFAULT '', received_at TEXT NOT NULL DEFAULT '', sender_name TEXT DEFAULT '', sender_email TEXT DEFAULT '', subject TEXT DEFAULT '', email_category TEXT DEFAULT 'Other', is_job_related INTEGER DEFAULT 0, body_text TEXT DEFAULT '', body_html TEXT DEFAULT '', gmail_link TEXT DEFAULT '', processed INTEGER DEFAULT 0, error_details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, email_inbox_id INTEGER NOT NULL, email_id TEXT NOT NULL, thread_id TEXT DEFAULT '', job_hash TEXT UNIQUE NOT NULL, company_name TEXT DEFAULT '', job_role TEXT DEFAULT '', job_location TEXT DEFAULT '', work_mode TEXT DEFAULT '', experience_required TEXT DEFAULT '', salary_offered TEXT DEFAULT '', required_skills TEXT DEFAULT '', job_description TEXT DEFAULT '', job_source TEXT DEFAULT 'Email', job_portal_name TEXT DEFAULT 'Direct Email', job_portal_link TEXT DEFAULT '', direct_apply_link TEXT DEFAULT '', application_deadline TEXT DEFAULT '', hr_name TEXT DEFAULT '', hr_email TEXT DEFAULT '', hr_mobile TEXT DEFAULT '', eligibility_status TEXT DEFAULT 'Under Review', eligibility_reason TEXT DEFAULT '', ats_score REAL DEFAULT 0, matching_skills TEXT DEFAULT '', missing_skills TEXT DEFAULT '', recommended_resume TEXT DEFAULT 'Resume_Updated.pdf', duplicate_status TEXT DEFAULT 'Unique', linked_application_id INTEGER DEFAULT NULL, status TEXT DEFAULT 'Job Extracted', remarks TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_job_applications (id INTEGER PRIMARY KEY AUTOINCREMENT, email_job_id INTEGER UNIQUE NOT NULL, email_inbox_id INTEGER NOT NULL, opportunity_source TEXT DEFAULT 'Email', application_method TEXT DEFAULT 'Direct Email', application_status TEXT DEFAULT 'Pending Approval', application_date TEXT DEFAULT '', application_reference_id TEXT DEFAULT '', approval_status TEXT DEFAULT 'Pending Approval', recruiter_response TEXT DEFAULT '', interview_status TEXT DEFAULT '', interview_date TEXT DEFAULT '', direct_email_link TEXT DEFAULT '', direct_whatsapp_link TEXT DEFAULT '', error_details TEXT DEFAULT '', remarks TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_replies (id INTEGER PRIMARY KEY AUTOINCREMENT, email_job_id INTEGER NOT NULL, email_inbox_id INTEGER NOT NULL, thread_id TEXT DEFAULT '', recipient_name TEXT DEFAULT '', recipient_email TEXT DEFAULT '', subject TEXT DEFAULT '', reply_body TEXT DEFAULT '', reply_type TEXT DEFAULT 'Direct job opportunity', attachments_json TEXT DEFAULT '[]', reply_status TEXT DEFAULT 'Reply Drafted', sent_at TEXT DEFAULT '', gmail_sent_id TEXT DEFAULT '', error_details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_job_documents (id INTEGER PRIMARY KEY AUTOINCREMENT, email_job_id INTEGER UNIQUE NOT NULL, selected_resume TEXT DEFAULT 'Resume_Updated.pdf', customised_resume_name TEXT DEFAULT '', customised_resume_content TEXT DEFAULT '', cover_letter_content TEXT DEFAULT '', ats_report_json TEXT DEFAULT '{}', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_followups (id INTEGER PRIMARY KEY AUTOINCREMENT, email_job_id INTEGER NOT NULL, email_application_id INTEGER DEFAULT NULL, followup_number INTEGER DEFAULT 1, followup_date TEXT NOT NULL, followup_status TEXT DEFAULT 'Pending Approval', followup_subject TEXT DEFAULT '', followup_body TEXT DEFAULT '', stopped_reason TEXT DEFAULT '', approved_at TEXT DEFAULT '', sent_at TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_application_history (id INTEGER PRIMARY KEY AUTOINCREMENT, email_job_id INTEGER NOT NULL, email_application_id INTEGER DEFAULT NULL, old_status TEXT DEFAULT '', new_status TEXT NOT NULL, reason TEXT DEFAULT '', actor TEXT DEFAULT 'System', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_processing_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, run_type TEXT NOT NULL DEFAULT 'Manual Scan', status TEXT NOT NULL DEFAULT 'Success', emails_scanned INTEGER DEFAULT 0, job_emails_found INTEGER DEFAULT 0, jobs_extracted INTEGER DEFAULT 0, duplicates_skipped INTEGER DEFAULT 0, errors_count INTEGER DEFAULT 0, details TEXT DEFAULT '', started_at TEXT DEFAULT (datetime('now')), finished_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS email_settings (key TEXT PRIMARY KEY, value TEXT DEFAULT '', updated_at TEXT DEFAULT (datetime('now')))`
  ];
  await db.batch(stmts.map(s => db.prepare(s)));
  EMAIL_TABLES_READY = true;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
  });
}

async function getAllSettings(db) {
  const { results } = await db.prepare("SELECT key, value FROM email_settings").all();
  const map = {
    min_ats_score: "85",
    daily_limit: "25",
    followup_interval_days: "3",
    scan_interval_minutes: "30",
    daily_scan_time_ist: "08:00",
    auto_scan_enabled: "1",
    require_approval_before_send: "1",
    gmail_account_email: "mdahmed08061994@gmail.com"
  };
  for (const r of results || []) map[r.key] = r.value;
  return map;
}

async function recordHistory(db, emailJobId, appId, oldStatus, newStatus, reason, actor = "System") {
  await db.prepare(
    `INSERT INTO email_application_history (email_job_id, email_application_id, old_status, new_status, reason, actor)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(emailJobId, appId || null, oldStatus || "", newStatus, reason || "", actor).run();
}

async function stopFollowupsForJob(db, emailJobId, reason) {
  await db.prepare(
    `UPDATE email_followups SET followup_status = 'Stopped', stopped_reason = ?, updated_at = datetime('now')
     WHERE email_job_id = ? AND followup_status IN ('Scheduled', 'Pending Approval')`
  ).bind(reason, emailJobId).run();
}

async function checkCrossSourceDuplicate(db, job) {
  const normUrl = normalizeUrl(job.direct_apply_link || job.job_portal_link);
  const comp = (job.company_name || "").trim().toLowerCase();
  const role = (job.job_role || "").trim().toLowerCase();

  // 1. Check existing email_jobs
  const existingEmailJob = await db.prepare(
    `SELECT id, job_hash FROM email_jobs
     WHERE job_hash = ? OR (LOWER(company_name) = ? AND LOWER(job_role) = ? AND company_name != 'Unknown Company')`
  ).bind(job.job_hash, comp, role).first();
  if (existingEmailJob) {
    return { duplicateStatus: "Duplicate Email", linkedAppId: null, existingEmailJobId: existingEmailJob.id };
  }

  // 2. Check existing portal `applications` table (cross-source duplicate detection)
  const { results: portalApps } = await db.prepare(
    `SELECT id, job_id_hash, company_name, job_title, location, job_url FROM applications
     WHERE LOWER(company_name) = ? OR (job_url != '' AND LOWER(job_url) = ?)`
  ).bind(comp, normUrl || "__none__").all();

  for (const app of portalApps || []) {
    const appUrl = normalizeUrl(app.job_url);
    const sameUrl = normUrl && appUrl && normUrl === appUrl;
    const sameRole = (app.job_title || "").trim().toLowerCase() === role;
    if (sameUrl || ((app.company_name || "").trim().toLowerCase() === comp && sameRole)) {
      return { duplicateStatus: "Already Applied", linkedAppId: app.id, existingEmailJobId: null };
    }
  }

  return { duplicateStatus: "Unique", linkedAppId: null, existingEmailJobId: null };
}

export async function processEmailBatch(env, emails, runType = "Manual Scan") {
  const db = env.DB;
  const startedAt = new Date().toISOString();
  const settings = await getAllSettings(db);

  let emailsScanned = 0;
  let jobEmailsFound = 0;
  let jobsExtracted = 0;
  let duplicatesSkipped = 0;
  let errorsCount = 0;
  const errorMessages = [];

  for (const raw of emails) {
    emailsScanned++;
    try {
      const emailId = String(raw.email_id || raw.id || "").trim();
      if (!emailId) continue;

      const exists = await db.prepare("SELECT id, processed FROM email_inbox WHERE email_id = ?").bind(emailId).first();
      if (exists && exists.processed === 1) {
        duplicatesSkipped++;
        continue;
      }

      const cls = raw.email_category
        ? { isJobRelated: raw.is_job_related !== 0, category: raw.email_category, portalName: raw.portal_name || "Direct Email" }
        : classifyEmail({
            senderEmail: raw.sender_email,
            senderName: raw.sender_name,
            subject: raw.subject,
            bodyText: raw.body_text || raw.body_html
          });

      const cleanBody = sanitizeUntrustedText(raw.body_text || raw.body_html || "");
      let inboxId = exists?.id;

      if (!inboxId) {
        const ins = await db.prepare(
          `INSERT INTO email_inbox (
            email_id, thread_id, received_date, received_time, received_at,
            sender_name, sender_email, subject, email_category, is_job_related,
            body_text, body_html, gmail_link, processed
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
        ).bind(
          emailId,
          raw.thread_id || emailId,
          raw.received_date || new Date().toISOString().slice(0, 10),
          raw.received_time || new Date().toISOString().slice(11, 19),
          raw.received_at || new Date().toISOString(),
          raw.sender_name || "",
          raw.sender_email || "",
          raw.subject || "",
          cls.category,
          cls.isJobRelated ? 1 : 0,
          cleanBody.slice(0, 8000),
          String(raw.body_html || "").slice(0, 8000),
          raw.gmail_link || `https://mail.google.com/mail/u/2/#all/${raw.thread_id || emailId}`
        ).run();
        inboxId = ins.meta?.last_row_id;
      } else {
        await db.prepare("UPDATE email_inbox SET processed = 1, updated_at = datetime('now') WHERE id = ?").bind(inboxId).run();
      }

      if (!cls.isJobRelated) continue;
      jobEmailsFound++;

      // Check if incoming email is a thread reply / status update for an existing email_job
      const threadJob = await db.prepare(
        "SELECT id, status FROM email_jobs WHERE thread_id = ? AND thread_id != '' LIMIT 1"
      ).bind(raw.thread_id || "").first();

      if (threadJob && ["Rejection Email", "Interview Invitation", "Recruiter Follow-up", "Application Status Update", "Offer Letter"].includes(cls.category)) {
        const nextStatus = cls.category === "Rejection Email" ? "Rejected"
          : cls.category === "Interview Invitation" ? "Interview Scheduled"
          : cls.category === "Offer Letter" ? "Offer Received"
          : cls.category === "Application Status Update" ? "Application Confirmed"
          : "Recruiter Responded";
        await db.prepare("UPDATE email_jobs SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(nextStatus, threadJob.id).run();
        const appRow = await db.prepare("SELECT id FROM email_job_applications WHERE email_job_id = ?").bind(threadJob.id).first();
        if (appRow) {
          await db.prepare(
            `UPDATE email_job_applications SET application_status = ?, recruiter_response = ?,
             interview_status = CASE WHEN ? = 'Interview Scheduled' THEN 'Scheduled' ELSE interview_status END,
             updated_at = datetime('now') WHERE id = ?`
          ).bind(nextStatus, cleanBody.slice(0, 500), nextStatus, appRow.id).run();
        }
        await stopFollowupsForJob(db, threadJob.id, `Stopped automatically: ${nextStatus}`);
        await recordHistory(db, threadJob.id, appRow?.id, threadJob.status, nextStatus, `Incoming email (${cls.category}) in thread`, "Email Sync");
        continue;
      }

      const extractedJobs = extractJobsFromEmail({
        id: inboxId,
        email_id: emailId,
        thread_id: raw.thread_id || emailId,
        sender_name: raw.sender_name || "",
        sender_email: raw.sender_email || "",
        subject: raw.subject || "",
        email_category: cls.category,
        portal_name: cls.portalName,
        body_text: cleanBody
      });

      for (const job of extractedJobs) {
        const dup = await checkCrossSourceDuplicate(db, job);
        if (dup.duplicateStatus === "Duplicate Email") {
          duplicatesSkipped++;
          continue;
        }

        const ats = evaluateEligibilityAndAts(job, settings);
        let initialStatus = "Job Extracted";
        if (dup.duplicateStatus === "Already Applied") {
          initialStatus = "Already Applied";
        } else if (cls.category === "Rejection Email") {
          initialStatus = "Rejected";
        } else if (cls.category === "Offer Letter") {
          initialStatus = "Manual Action Required";
        } else if (ats.eligibility_status === "Not Eligible") {
          initialStatus = "Not Eligible";
        } else {
          initialStatus = "Pending Approval";
        }

        const jobRes = await db.prepare(
          `INSERT INTO email_jobs (
            email_inbox_id, email_id, thread_id, job_hash, company_name, job_role,
            job_location, work_mode, experience_required, salary_offered, required_skills,
            job_description, job_source, job_portal_name, job_portal_link, direct_apply_link,
            application_deadline, hr_name, hr_email, hr_mobile, eligibility_status,
            eligibility_reason, ats_score, matching_skills, missing_skills, recommended_resume,
            duplicate_status, linked_application_id, status, remarks
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          inboxId, job.email_id, job.thread_id, job.job_hash, job.company_name, job.job_role,
          job.job_location, job.work_mode, job.experience_required, job.salary_offered, job.required_skills,
          job.job_description, "Email", job.job_portal_name, job.job_portal_link, job.direct_apply_link,
          job.application_deadline, job.hr_name, job.hr_email, job.hr_mobile, ats.eligibility_status,
          ats.eligibility_reason, ats.ats_score, ats.matching_skills, ats.missing_skills, ats.recommended_resume,
          dup.duplicateStatus, dup.linkedAppId, initialStatus,
          dup.linkedAppId ? `Linked to portal application #${dup.linkedAppId}` : ""
        ).run();
        const emailJobId = jobRes.meta?.last_row_id;
        jobsExtracted++;

        const appMethod = job.hr_email && !isNoReplyEmail(job.hr_email) && !job.direct_apply_link
          ? "Direct Email"
          : (["LinkedIn", "Naukri", "Indeed", "Foundit"].includes(job.job_portal_name) ? job.job_portal_name : (job.direct_apply_link ? "Company Career Portal" : "Direct Email"));

        const directEmailLink = job.hr_email && !isNoReplyEmail(job.hr_email)
          ? `mailto:${job.hr_email}?subject=${encodeURIComponent(`Application for ${job.job_role} – ${CANDIDATE_PROFILE.name}`)}`
          : "";
        const waDigits = String(job.hr_mobile || "").replace(/\D/g, "");
        const directWaLink = waDigits.length >= 10
          ? `https://wa.me/${waDigits.length === 10 ? "91" + waDigits : waDigits}?text=${encodeURIComponent(`Hi ${job.hr_name || ""}, I saw the ${job.job_role} opportunity at ${job.company_name} and would love to connect. - ${CANDIDATE_PROFILE.name} (${CANDIDATE_PROFILE.phone})`)}`
          : "";

        const appRes = await db.prepare(
          `INSERT INTO email_job_applications (
            email_job_id, email_inbox_id, opportunity_source, application_method,
            application_status, approval_status, direct_email_link, direct_whatsapp_link,
            interview_status
          ) VALUES (?, ?, 'Email', ?, ?, ?, ?, ?, ?)`
        ).bind(
          emailJobId, inboxId, appMethod, initialStatus,
          initialStatus === "Pending Approval" ? "Pending Approval" : (initialStatus === "Already Applied" ? "Skipped" : initialStatus),
          directEmailLink, directWaLink,
          cls.category === "Interview Invitation" ? "Invited" : ""
        ).run();
        const appId = appRes.meta?.last_row_id;

        const docs = buildApplicationDocuments(job, ats);
        await db.prepare(
          `INSERT INTO email_job_documents (
            email_job_id, selected_resume, customised_resume_name, customised_resume_content,
            cover_letter_content, ats_report_json
          ) VALUES (?, ?, ?, ?, ?, ?)`
        ).bind(
          emailJobId, docs.selected_resume, docs.customised_resume_name,
          docs.customised_resume_content, docs.cover_letter_content, docs.ats_report_json
        ).run();

        const reply = generateEmailReply({
          email_category: cls.category,
          sender_name: raw.sender_name,
          sender_email: raw.sender_email,
          subject: raw.subject
        }, job, ats);

        await db.prepare(
          `INSERT INTO email_replies (
            email_job_id, email_inbox_id, thread_id, recipient_name, recipient_email,
            subject, reply_body, reply_type, attachments_json, reply_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          emailJobId, inboxId, job.thread_id, reply.recipient_name, reply.recipient_email,
          reply.subject, reply.reply_body, reply.reply_type,
          JSON.stringify([docs.selected_resume]), reply.reply_status
        ).run();

        await recordHistory(db, emailJobId, appId, "New Email", initialStatus, `Extracted from ${cls.category}; ATS ${ats.ats_score}% (${ats.recommended_resume})`, runType);
      }
    } catch (e) {
      errorsCount++;
      errorMessages.push(e.message);
    }
  }

  await setSetting(db, "last_email_sync_at", new Date().toISOString());
  await db.prepare(
    `INSERT INTO email_processing_logs (
      run_type, status, emails_scanned, job_emails_found, jobs_extracted,
      duplicates_skipped, errors_count, details, started_at, finished_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
  ).bind(
    runType, errorsCount > 0 ? "Partial" : "Success",
    emailsScanned, jobEmailsFound, jobsExtracted, duplicatesSkipped, errorsCount,
    errorMessages.slice(0, 5).join(" | "), startedAt
  ).run();

  return { ok: true, emailsScanned, jobEmailsFound, jobsExtracted, duplicatesSkipped, errorsCount };
}

export async function runScheduledEmailSync(env, runType = "Scheduled 30m") {
  try {
    await ensureEmailTables(env.DB);
    const cfg = await getGmailConfig(env);
    let msgs = [];
    if (cfg.clientId && cfg.clientSecret && cfg.refreshToken) {
      const { accessToken } = await getAccessToken(env);
      const lastSync = await getSetting(env.DB, "last_email_sync_at");
      const q = lastSync ? "newer_than:2d" : "newer_than:30d";
      msgs = await fetchGmailMessages(accessToken, { query: q, maxResults: 25 });
    } else if (cfg.bridgeUrl) {
      msgs = await fetchEmailsViaBridge(cfg.bridgeUrl, { mode: "incremental", maxResults: 25 });
    } else {
      throw new Error("Gmail connection not configured. Connect Gmail OAuth or set Gmail Apps Script Bridge URL in Settings.");
    }
    return await processEmailBatch(env, msgs, runType);
  } catch (e) {
    await env.DB.prepare(
      `INSERT INTO email_processing_logs (run_type, status, errors_count, details) VALUES (?, 'Failed', 1, ?)`
    ).bind(runType, e.message).run();
    return { ok: false, error: e.message };
  }
}

export async function handleEmailRoutes(request, env, url) {
  const path = url.pathname;
  const db = env.DB;
  await ensureEmailTables(db);

  if (path === "/api/email/gmail/auth" && request.method === "GET") {
    const cfg = await getGmailConfig(env);
    if (!cfg.clientId) return json({ ok: false, error: "GMAIL_CLIENT_ID is not configured in Worker secrets or Email Settings." }, 400);
    const redirectUri = `${url.origin}/api/email/gmail/callback`;
    return json({ ok: true, authUrl: buildGmailAuthUrl(cfg.clientId, redirectUri) });
  }

  if (path === "/api/email/gmail/callback" && request.method === "GET") {
    const code = url.searchParams.get("code");
    if (!code) return json({ ok: false, error: "Missing OAuth code" }, 400);
    const cfg = await getGmailConfig(env);
    const tokens = await exchangeCodeForTokens(code, `${url.origin}/api/email/gmail/callback`, cfg);
    if (tokens.refresh_token) await setSetting(db, "gmail_refresh_token", tokens.refresh_token);
    return new Response(`<html><body style="background:#0b1120;color:#f3f4f6;font-family:sans-serif;padding:40px;"><h2>Gmail Connected Successfully</h2><p>Refresh token stored securely in D1 settings. You may close this tab and click <b>Scan Emails Now</b>.</p><script>setTimeout(()=>location.href='/',1500)</script></body></html>`, {
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  }

  if (path === "/api/email/dashboard" && request.method === "GET") {
    const [inboxRow, jobRows, portalRow, logRows, followupRows] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN is_job_related=1 THEN 1 ELSE 0 END) AS job_rel FROM email_inbox").first(),
      db.prepare(`SELECT ej.status, ej.eligibility_status, ej.ats_score, ej.duplicate_status,
                         eja.approval_status, eja.interview_status, er.reply_status
                  FROM email_jobs ej
                  LEFT JOIN email_job_applications eja ON eja.email_job_id = ej.id
                  LEFT JOIN email_replies er ON er.email_job_id = ej.id`).all(),
      db.prepare("SELECT COUNT(*) AS portal_total FROM applications").first(),
      db.prepare("SELECT * FROM email_processing_logs ORDER BY id DESC LIMIT 10").all(),
      db.prepare("SELECT COUNT(*) AS pending_fu FROM email_followups WHERE followup_status IN ('Scheduled','Pending Approval')").first()
    ]);

    const rows = jobRows.results || [];
    const metrics = {
      totalEmailsScanned: Number(inboxRow?.total || 0),
      totalJobRelatedEmails: Number(inboxRow?.job_rel || 0),
      totalJobsExtracted: rows.length,
      eligibleJobs: rows.filter(r => r.eligibility_status === "Eligible").length,
      atsMatchedJobs: rows.filter(r => Number(r.ats_score || 0) >= 85).length,
      applicationsSubmitted: rows.filter(r => ["Applied", "Application Confirmed", "Email Sent", "Shortlisted", "Interview Scheduled", "Selected", "Offer Received"].includes(r.status)).length,
      applicationsPendingApproval: rows.filter(r => r.status === "Pending Approval" || r.approval_status === "Pending Approval").length,
      emailsReplied: rows.filter(r => r.reply_status === "Email Sent").length,
      repliesPending: rows.filter(r => ["Reply Drafted", "Pending Approval"].includes(r.reply_status)).length,
      interviewsScheduled: rows.filter(r => r.status === "Interview Scheduled" || r.interview_status === "Scheduled").length,
      followupsPending: Number(followupRows?.pending_fu || 0),
      rejectedApplications: rows.filter(r => r.status === "Rejected").length,
      duplicateJobs: rows.filter(r => r.duplicate_status !== "Unique" || r.status === "Already Applied").length,
      expiredJobs: rows.filter(r => r.status === "Expired").length,
      failedApplications: rows.filter(r => r.status === "Failed").length,
      manualActionRequired: rows.filter(r => r.status === "Manual Action Required").length,
      combinedTotalApplications: Number(portalRow?.portal_total || 0) + rows.filter(r => ["Applied", "Application Confirmed", "Email Sent"].includes(r.status)).length
    };

    const cfg = await getGmailConfig(env);
    const gmailMode = (cfg.clientId && cfg.clientSecret && cfg.refreshToken) ? "OAuth" : (cfg.bridgeUrl ? "Apps Script" : "");
    return json({
      ok: true,
      gmailConnected: Boolean(gmailMode),
      gmailMode,
      gmailAccount: cfg.accountEmail,
      metrics,
      recentLogs: logRows.results || []
    });
  }

  if (path === "/api/email/jobs" && request.method === "GET") {
    const sp = url.searchParams;
    const clauses = [];
    const params = [];
    const search = (sp.get("search") || "").trim();
    if (search) {
      clauses.push("(ej.company_name LIKE ? OR ej.job_role LIKE ? OR ej.job_location LIKE ? OR ei.subject LIKE ? OR ej.hr_name LIKE ? OR ej.hr_email LIKE ?)");
      const like = `%${search}%`;
      params.push(like, like, like, like, like, like);
    }
    const status = (sp.get("status") || "").trim();
    if (status) { clauses.push("ej.status = ?"); params.push(status); }
    const cat = (sp.get("category") || "").trim();
    if (cat) { clauses.push("ei.email_category = ?"); params.push(cat); }
    const company = (sp.get("company") || "").trim();
    if (company) { clauses.push("ej.company_name LIKE ?"); params.push(`%${company}%`); }
    const minAts = Number(sp.get("min_ats") || 0);
    if (minAts > 0) { clauses.push("ej.ats_score >= ?"); params.push(minAts); }
    const dateFrom = (sp.get("date_from") || "").trim();
    if (dateFrom) { clauses.push("ei.received_date >= ?"); params.push(dateFrom); }
    const dateTo = (sp.get("date_to") || "").trim();
    if (dateTo) { clauses.push("ei.received_date <= ?"); params.push(dateTo); }

    const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
    const sql = `
      SELECT
        ej.*,
        ei.received_date, ei.received_time, ei.subject AS email_subject,
        ei.sender_name, ei.sender_email, ei.email_category, ei.body_text AS original_email_body, ei.gmail_link,
        eja.id AS application_id, eja.opportunity_source, eja.application_method,
        eja.application_status, eja.application_date, eja.application_reference_id,
        eja.approval_status, eja.recruiter_response, eja.interview_status, eja.interview_date,
        eja.direct_email_link, eja.direct_whatsapp_link, eja.error_details,
        er.id AS reply_id, er.reply_body AS generated_reply_body, er.reply_status AS email_reply_status,
        er.sent_at AS email_sent_date, er.subject AS reply_subject, er.recipient_email,
        ejd.selected_resume, ejd.customised_resume_name, ejd.customised_resume_content,
        ejd.cover_letter_content, ejd.ats_report_json,
        (SELECT followup_date FROM email_followups ef WHERE ef.email_job_id = ej.id ORDER BY ef.id DESC LIMIT 1) AS followup_date,
        (SELECT followup_status FROM email_followups ef WHERE ef.email_job_id = ej.id ORDER BY ef.id DESC LIMIT 1) AS followup_status
      FROM email_jobs ej
      JOIN email_inbox ei ON ei.id = ej.email_inbox_id
      LEFT JOIN email_job_applications eja ON eja.email_job_id = ej.id
      LEFT JOIN email_replies er ON er.email_job_id = ej.id
      LEFT JOIN email_job_documents ejd ON ejd.email_job_id = ej.id
      ${where}
      ORDER BY ei.received_date DESC, ej.id DESC`;
    const { results } = await db.prepare(sql).bind(...params).all();
    return json({ ok: true, count: (results || []).length, data: results || [] });
  }

  if (path === "/api/email/inbox" && request.method === "GET") {
    const { results } = await db.prepare("SELECT * FROM email_inbox ORDER BY received_date DESC, id DESC LIMIT 200").all();
    return json({ ok: true, data: results || [] });
  }

  if (path === "/api/email/logs" && request.method === "GET") {
    const { results } = await db.prepare("SELECT * FROM email_processing_logs ORDER BY id DESC LIMIT 100").all();
    return json({ ok: true, data: results || [] });
  }

  if (path === "/api/email/history" && request.method === "GET") {
    const { results } = await db.prepare(
      `SELECT h.*, ej.company_name, ej.job_role
       FROM email_application_history h
       LEFT JOIN email_jobs ej ON ej.id = h.email_job_id
       ORDER BY h.id DESC LIMIT 200`
    ).all();
    return json({ ok: true, data: results || [] });
  }

  if (path === "/api/email/followups" && request.method === "GET") {
    const { results } = await db.prepare(
      `SELECT f.*, ej.company_name, ej.job_role, ej.hr_name, ej.hr_email
       FROM email_followups f
       LEFT JOIN email_jobs ej ON ej.id = f.email_job_id
       ORDER BY f.followup_date ASC, f.id DESC LIMIT 200`
    ).all();
    return json({ ok: true, data: results || [] });
  }

  if (path === "/api/email/settings" && request.method === "GET") {
    const settings = await getAllSettings(db);
    // Mask secret fields
    const safe = { ...settings };
    delete safe.gmail_client_secret;
    delete safe.gmail_refresh_token;
    const cfg = await getGmailConfig(env);
    return json({
      ok: true,
      settings: safe,
      gmailConfigured: Boolean((cfg.clientId && cfg.clientSecret && cfg.refreshToken) || cfg.bridgeUrl),
      hasClientId: Boolean(cfg.clientId),
      hasClientSecret: Boolean(cfg.clientSecret),
      hasRefreshToken: Boolean(cfg.refreshToken),
      hasBridgeUrl: Boolean(cfg.bridgeUrl),
      availableResumes: AVAILABLE_RESUMES,
      candidateProfile: CANDIDATE_PROFILE,
      lifecycleStatuses: LIFECYCLE_STATUSES
    });
  }

  if (path === "/api/email/settings" && request.method === "POST") {
    const body = await request.json();
    const allowed = [
      "min_ats_score", "daily_limit", "followup_interval_days", "scan_interval_minutes",
      "daily_scan_time_ist", "auto_scan_enabled", "require_approval_before_send",
      "gmail_account_email", "gmail_client_id", "gmail_client_secret", "gmail_refresh_token", "gmail_bridge_url"
    ];
    for (const k of allowed) {
      if (body[k] !== undefined && String(body[k]).trim() !== "") {
        await setSetting(db, k, body[k]);
      }
    }
    return json({ ok: true });
  }

  if (path === "/api/email/scan" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const mode = body.mode || "incremental";
    const maxResults = Number(body.maxResults || 25);
    const cfg = await getGmailConfig(env);

    let msgs = [];
    if (cfg.clientId && cfg.clientSecret && cfg.refreshToken) {
      const { accessToken } = await getAccessToken(env);
      const query = mode === "historical" ? "newer_than:90d" : "newer_than:3d";
      msgs = await fetchGmailMessages(accessToken, { query, maxResults });
    } else if (cfg.bridgeUrl) {
      msgs = await fetchEmailsViaBridge(cfg.bridgeUrl, { mode, maxResults });
    } else {
      return json({
        ok: false,
        needsSetup: true,
        error: "Gmail connection not configured yet. Add your Gmail Apps Script Bridge URL (recommended, 1-minute setup) or Google OAuth credentials in Settings."
      }, 400);
    }
    const summary = await processEmailBatch(env, msgs, mode === "historical" ? "Historical Scan" : "Manual Scan");
    return json(summary);
  }

  if (path === "/api/email/ingest" && request.method === "POST") {
    const body = await request.json();
    const list = Array.isArray(body.emails) ? body.emails : [body];
    const summary = await processEmailBatch(env, list, body.run_type || "Gmail Sync");
    return json(summary, 201);
  }

  // Per-job actions: /api/email/jobs/:id/<action>
  const jobMatch = path.match(/^\/api\/email\/jobs\/(\d+)(?:\/([a-z-]+))?$/);
  if (jobMatch) {
    const id = Number(jobMatch[1]);
    const action = jobMatch[2] || "";
    const job = await db.prepare("SELECT * FROM email_jobs WHERE id = ?").bind(id).first();
    if (!job) return json({ ok: false, error: "Email job not found" }, 404);

    if (request.method === "GET" && !action) {
      const [inbox, app, reply, docs, followups, history] = await Promise.all([
        db.prepare("SELECT * FROM email_inbox WHERE id = ?").bind(job.email_inbox_id).first(),
        db.prepare("SELECT * FROM email_job_applications WHERE email_job_id = ?").bind(id).first(),
        db.prepare("SELECT * FROM email_replies WHERE email_job_id = ?").bind(id).first(),
        db.prepare("SELECT * FROM email_job_documents WHERE email_job_id = ?").bind(id).first(),
        db.prepare("SELECT * FROM email_followups WHERE email_job_id = ? ORDER BY id DESC").bind(id).all(),
        db.prepare("SELECT * FROM email_application_history WHERE email_job_id = ? ORDER BY id DESC").bind(id).all()
      ]);
      return json({ ok: true, job, inbox, application: app, reply, documents: docs, followups: followups.results || [], history: history.results || [] });
    }

    if (request.method === "POST" && action === "analyze") {
      const settings = await getAllSettings(db);
      const ats = evaluateEligibilityAndAts(job, settings);
      const docs = buildApplicationDocuments(job, ats);
      await db.prepare(
        `UPDATE email_jobs SET ats_score = ?, matching_skills = ?, missing_skills = ?,
         recommended_resume = ?, eligibility_status = ?, eligibility_reason = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).bind(ats.ats_score, ats.matching_skills, ats.missing_skills, ats.recommended_resume, ats.eligibility_status, ats.eligibility_reason, id).run();
      await db.prepare(
        `UPDATE email_job_documents SET selected_resume = ?, customised_resume_name = ?,
         customised_resume_content = ?, cover_letter_content = ?, ats_report_json = ?, updated_at = datetime('now')
         WHERE email_job_id = ?`
      ).bind(docs.selected_resume, docs.customised_resume_name, docs.customised_resume_content, docs.cover_letter_content, docs.ats_report_json, id).run();
      await recordHistory(db, id, null, job.status, job.status, `Re-analyzed ATS: ${ats.ats_score}% (${ats.recommended_resume})`, "User");
      return json({ ok: true, ats, docs });
    }

    if (request.method === "POST" && action === "reply") {
      const body = await request.json().catch(() => ({}));
      const replyRow = await db.prepare("SELECT * FROM email_replies WHERE email_job_id = ?").bind(id).first();
      if (body.reply_body !== undefined) {
        await db.prepare(
          "UPDATE email_replies SET reply_body = ?, subject = COALESCE(?, subject), reply_status = 'Reply Drafted', updated_at = datetime('now') WHERE email_job_id = ?"
        ).bind(body.reply_body, body.subject || null, id).run();
      } else {
        const inbox = await db.prepare("SELECT * FROM email_inbox WHERE id = ?").bind(job.email_inbox_id).first();
        const ats = evaluateEligibilityAndAts(job);
        const gen = generateEmailReply(inbox || {}, job, ats);
        if (replyRow) {
          await db.prepare(
            "UPDATE email_replies SET reply_body = ?, subject = ?, reply_status = ?, updated_at = datetime('now') WHERE email_job_id = ?"
          ).bind(gen.reply_body, gen.subject, gen.reply_status, id).run();
        }
      }
      return json({ ok: true });
    }

    if (request.method === "POST" && action === "approve-send") {
      const body = await request.json().catch(() => ({}));
      const reply = await db.prepare("SELECT * FROM email_replies WHERE email_job_id = ?").bind(id).first();
      if (!reply) return json({ ok: false, error: "No reply draft found" }, 404);
      if (reply.reply_status === "Email Sent") return json({ ok: false, error: "Duplicate reply prevented: email already sent." }, 409);
      if (isNoReplyEmail(reply.recipient_email)) return json({ ok: false, error: "Cannot reply to automated no-reply address." }, 400);

      const finalBody = body.reply_body || reply.reply_body;
      const finalSubj = body.subject || reply.subject;
      const cfg = await getGmailConfig(env);
      let sent = {};
      if (cfg.clientId && cfg.clientSecret && cfg.refreshToken) {
        const { accessToken } = await getAccessToken(env);
        sent = await sendGmailReply(accessToken, {
          to: reply.recipient_email,
          subject: finalSubj,
          bodyText: finalBody,
          threadId: reply.thread_id
        });
      } else if (cfg.bridgeUrl) {
        sent = await sendReplyViaBridge(cfg.bridgeUrl, {
          to: reply.recipient_email,
          subject: finalSubj,
          bodyText: finalBody,
          threadId: reply.thread_id
        });
      } else {
        return json({ ok: false, needsSetup: true, error: "Configure Gmail OAuth or Gmail Apps Script Bridge URL in Settings to send replies." }, 400);
      }

      await db.prepare(
        `UPDATE email_replies SET reply_body = ?, subject = ?, reply_status = 'Email Sent',
         sent_at = datetime('now'), gmail_sent_id = ?, updated_at = datetime('now') WHERE id = ?`
      ).bind(finalBody, finalSubj, sent.id || "", reply.id).run();
      await db.prepare("UPDATE email_jobs SET status = 'Email Sent', updated_at = datetime('now') WHERE id = ?").bind(id).run();
      await db.prepare(
        `UPDATE email_job_applications SET application_status = 'Email Sent', approval_status = 'Approved',
         application_date = date('now'), application_reference_id = ?, updated_at = datetime('now') WHERE email_job_id = ?`
      ).bind(sent.id || "", id).run();
      await recordHistory(db, id, null, job.status, "Email Sent", `Approved & sent reply to ${reply.recipient_email}`, "User");
      return json({ ok: true, gmailSentId: sent.id });
    }

    if (request.method === "POST" && action === "approve-apply") {
      const body = await request.json().catch(() => ({}));
      const app = await db.prepare("SELECT * FROM email_job_applications WHERE email_job_id = ?").bind(id).first();
      const targetStatus = body.requires_manual ? "Manual Action Required" : "Applied";
      await db.prepare("UPDATE email_jobs SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(targetStatus, id).run();
      if (app) {
        await db.prepare(
          `UPDATE email_job_applications SET application_status = ?, approval_status = 'Approved',
           application_date = CASE WHEN ? = 'Applied' THEN date('now') ELSE application_date END,
           application_reference_id = COALESCE(?, application_reference_id),
           remarks = COALESCE(?, remarks), updated_at = datetime('now') WHERE id = ?`
        ).bind(targetStatus, targetStatus, body.reference_id || null, body.remarks || null, app.id).run();
      }
      await recordHistory(db, id, app?.id, job.status, targetStatus, body.remarks || "Approved application", "User");
      return json({ ok: true, status: targetStatus });
    }

    if (request.method === "POST" && action === "status") {
      const body = await request.json();
      const newStatus = body.status;
      if (!LIFECYCLE_STATUSES.includes(newStatus)) return json({ ok: false, error: "Invalid status" }, 400);
      await db.prepare("UPDATE email_jobs SET status = ?, remarks = COALESCE(?, remarks), updated_at = datetime('now') WHERE id = ?")
        .bind(newStatus, body.reason || null, id).run();
      const app = await db.prepare("SELECT id FROM email_job_applications WHERE email_job_id = ?").bind(id).first();
      if (app) {
        await db.prepare("UPDATE email_job_applications SET application_status = ?, updated_at = datetime('now') WHERE id = ?")
          .bind(newStatus, app.id).run();
      }
      if (["Recruiter Responded", "Rejected", "Expired", "Skipped"].includes(newStatus)) {
        await stopFollowupsForJob(db, id, `Stopped on status change to ${newStatus}`);
      }
      await recordHistory(db, id, app?.id, job.status, newStatus, body.reason || "Manual status update", "User");
      return json({ ok: true, status: newStatus });
    }

    if (request.method === "POST" && action === "followup") {
      const body = await request.json().catch(() => ({}));
      const settings = await getAllSettings(db);
      const intervalDays = Number(settings.followup_interval_days || 3);
      const recent = await db.prepare(
        `SELECT id, followup_date FROM email_followups WHERE email_job_id = ? AND followup_status != 'Stopped' ORDER BY id DESC LIMIT 1`
      ).bind(id).first();
      if (recent && !body.force) {
        const diffDays = Math.abs((Date.now() - new Date(recent.followup_date).getTime()) / 86400000);
        if (diffDays < intervalDays) {
          return json({ ok: false, error: `Follow-up interval (${intervalDays} days) not elapsed.` }, 409);
        }
      }
      const fuDate = body.followup_date || new Date(Date.now() + intervalDays * 86400000).toISOString().slice(0, 10);
      const fuSubj = `Following up: ${job.job_role} at ${job.company_name} – ${CANDIDATE_PROFILE.name}`;
      const fuBody = body.followup_body || `Dear ${job.hr_name || `${job.company_name} Hiring Team`},\n\nI wanted to gently follow up on my application for the ${job.job_role} position at ${job.company_name}. I remain very enthusiastic about the role and am available immediately for an interview.\n\nBest regards,\n${CANDIDATE_PROFILE.name}\n${CANDIDATE_PROFILE.phone}`;
      await db.prepare(
        `INSERT INTO email_followups (email_job_id, followup_number, followup_date, followup_status, followup_subject, followup_body)
         VALUES (?, COALESCE((SELECT MAX(followup_number)+1 FROM email_followups WHERE email_job_id = ?), 1), ?, 'Pending Approval', ?, ?)`
      ).bind(id, id, fuDate, fuSubj, fuBody).run();
      await recordHistory(db, id, null, job.status, job.status, `Follow-up scheduled for ${fuDate}`, "User");
      return json({ ok: true, followup_date: fuDate });
    }

    if (request.method === "POST" && action === "retry") {
      await db.prepare("UPDATE email_jobs SET status = 'Pending Approval', updated_at = datetime('now') WHERE id = ?").bind(id).run();
      await db.prepare("UPDATE email_job_applications SET application_status = 'Pending Approval', error_details = '', updated_at = datetime('now') WHERE email_job_id = ?").bind(id).run();
      await recordHistory(db, id, null, job.status, "Pending Approval", "Retried application", "User");
      return json({ ok: true });
    }
  }

  if (path === "/api/email/bulk-approve" && request.method === "POST") {
    const body = await request.json();
    const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter(Boolean) : [];
    for (const id of ids) {
      await db.prepare("UPDATE email_jobs SET status = 'Applied', updated_at = datetime('now') WHERE id = ?").bind(id).run();
      await db.prepare("UPDATE email_job_applications SET application_status = 'Applied', approval_status = 'Approved', application_date = date('now'), updated_at = datetime('now') WHERE email_job_id = ?").bind(id).run();
      await recordHistory(db, id, null, "Pending Approval", "Applied", "Bulk approved", "User");
    }
    return json({ ok: true, approvedCount: ids.length });
  }

  return null;
}
