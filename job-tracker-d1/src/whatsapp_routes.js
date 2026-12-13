import {
  CANDIDATE_PROFILE, AVAILABLE_RESUMES,
  parseWhatsAppCommand, classifyWhatsAppMessage, extractWhatsAppJobs,
  generateDynamicEmailAndWhatsApp, validateCommunicationQuality, parseWhatsAppChatExport,
  evaluateEligibilityAndAts, normalizeUrl, simpleHash
} from "./whatsapp_engine.js";
import { buildApplicationDocuments } from "./email_engine.js";
import { sendGmailReply, sendReplyViaBridge } from "./gmail_api.js";

let WA_TABLES_READY = false;

export async function ensureWhatsAppTables(db) {
  if (WA_TABLES_READY || !db) return;
  const stmts = [
    `CREATE TABLE IF NOT EXISTS whatsapp_groups (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT UNIQUE NOT NULL, group_name TEXT NOT NULL, is_authorised INTEGER DEFAULT 1, notes TEXT DEFAULT '', last_scanned_at TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_job_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, message_id TEXT UNIQUE NOT NULL, group_id TEXT DEFAULT '', group_name TEXT DEFAULT '', sender_name TEXT DEFAULT '', sender_number TEXT DEFAULT '', message_date TEXT NOT NULL DEFAULT '', message_time TEXT NOT NULL DEFAULT '', message_timestamp TEXT NOT NULL DEFAULT '', message_type TEXT DEFAULT 'Text', original_message TEXT DEFAULT '', original_caption TEXT DEFAULT '', is_forwarded INTEGER DEFAULT 0, message_category TEXT DEFAULT 'Other', is_job_related INTEGER DEFAULT 0, processed INTEGER DEFAULT 0, error_details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_job_attachments (id INTEGER PRIMARY KEY AUTOINCREMENT, message_id TEXT NOT NULL, file_name TEXT DEFAULT '', file_type TEXT DEFAULT 'image', mime_type TEXT DEFAULT '', file_size INTEGER DEFAULT 0, image_hash TEXT DEFAULT '', storage_ref TEXT DEFAULT '', ocr_status TEXT DEFAULT 'Pending', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_ocr_results (id INTEGER PRIMARY KEY AUTOINCREMENT, attachment_id INTEGER DEFAULT NULL, message_id TEXT NOT NULL, ocr_text TEXT DEFAULT '', ocr_confidence REAL DEFAULT 0, extracted_emails_json TEXT DEFAULT '[]', extracted_phones_json TEXT DEFAULT '[]', extracted_urls_json TEXT DEFAULT '[]', extracted_qr_urls_json TEXT DEFAULT '[]', needs_manual_verification INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, message_id TEXT NOT NULL, job_hash TEXT UNIQUE NOT NULL, group_id TEXT DEFAULT '', group_name TEXT DEFAULT '', message_date TEXT DEFAULT '', message_time TEXT DEFAULT '', sender_name TEXT DEFAULT '', sender_number TEXT DEFAULT '', message_type TEXT DEFAULT 'Text', original_message TEXT DEFAULT '', original_attachment TEXT DEFAULT '', original_caption TEXT DEFAULT '', ocr_extracted_text TEXT DEFAULT '', ocr_confidence REAL DEFAULT 0, job_reference_id TEXT DEFAULT '', advertisement_reference TEXT DEFAULT '', company_name TEXT DEFAULT '', consultancy_name TEXT DEFAULT '', job_role TEXT DEFAULT '', department TEXT DEFAULT '', job_location TEXT DEFAULT '', work_mode TEXT DEFAULT 'On-site', employment_type TEXT DEFAULT 'Full-time', experience_required TEXT DEFAULT '', salary_offered TEXT DEFAULT '', qualification TEXT DEFAULT '', required_skills TEXT DEFAULT '', job_description TEXT DEFAULT '', shift_details TEXT DEFAULT '', working_days TEXT DEFAULT '', notice_period TEXT DEFAULT '', hr_name TEXT DEFAULT '', hr_email TEXT DEFAULT '', hr_mobile TEXT DEFAULT '', whatsapp_number TEXT DEFAULT '', application_link TEXT DEFAULT '', application_deadline TEXT DEFAULT '', referral_name TEXT DEFAULT '', referral_code TEXT DEFAULT '', interview_venue TEXT DEFAULT '', interview_date TEXT DEFAULT '', interview_time TEXT DEFAULT '', eligibility_status TEXT DEFAULT 'Under Review', eligibility_reason TEXT DEFAULT '', ats_score REAL DEFAULT 0, matching_skills TEXT DEFAULT '', missing_skills TEXT DEFAULT '', selected_resume TEXT DEFAULT 'Resume_Updated.pdf', customised_resume TEXT DEFAULT '', cover_letter TEXT DEFAULT '', application_method TEXT DEFAULT 'WhatsApp', application_status TEXT DEFAULT 'Job Extracted', approval_status TEXT DEFAULT 'Pending Approval', duplicate_status TEXT DEFAULT 'Unique', duplicate_reason TEXT DEFAULT '', original_application_id INTEGER DEFAULT NULL, is_suspicious INTEGER DEFAULT 0, error_details TEXT DEFAULT '', remarks TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_recruiters (id INTEGER PRIMARY KEY AUTOINCREMENT, hr_name TEXT DEFAULT '', hr_email TEXT DEFAULT '', hr_mobile TEXT DEFAULT '', whatsapp_number TEXT DEFAULT '', company_name TEXT DEFAULT '', consultancy_name TEXT DEFAULT '', is_verified INTEGER DEFAULT 1, is_suspicious INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_job_references (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER NOT NULL, message_id TEXT NOT NULL, job_reference_id TEXT DEFAULT '', advertisement_reference TEXT DEFAULT '', group_name TEXT DEFAULT '', advertisement_date TEXT DEFAULT '', recruitment_campaign TEXT DEFAULT '', referral_code TEXT DEFAULT '', walkin_date TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_recruiter_instructions (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER UNIQUE NOT NULL, instructions_text TEXT DEFAULT '', requested_details_json TEXT DEFAULT '[]', required_email_subject TEXT DEFAULT '', required_message_format TEXT DEFAULT '', preferred_channel TEXT DEFAULT 'Auto', do_not_call INTEGER DEFAULT 0, attach_cover_letter INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_ats_analysis (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER UNIQUE NOT NULL, ats_score REAL DEFAULT 0, recommended_resume TEXT DEFAULT 'Resume_Updated.pdf', matching_skills TEXT DEFAULT '', missing_skills TEXT DEFAULT '', ats_report_json TEXT DEFAULT '{}', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_applications (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER UNIQUE NOT NULL, application_method TEXT DEFAULT 'WhatsApp', application_status TEXT DEFAULT 'Pending Approval', application_date TEXT DEFAULT '', application_reference_id TEXT DEFAULT '', approval_status TEXT DEFAULT 'Pending Approval', email_sent_status TEXT DEFAULT 'Not Sent', whatsapp_sent_status TEXT DEFAULT 'Not Sent', resume_attachment_status TEXT DEFAULT 'Pending', recruiter_response TEXT DEFAULT '', interview_status TEXT DEFAULT '', interview_date TEXT DEFAULT '', interview_venue TEXT DEFAULT '', submission_confirmation TEXT DEFAULT '', direct_email_link TEXT DEFAULT '', direct_whatsapp_link TEXT DEFAULT '', error_details TEXT DEFAULT '', remarks TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_generated_emails (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER UNIQUE NOT NULL, recipient_name TEXT DEFAULT '', recipient_email TEXT DEFAULT '', subject TEXT DEFAULT '', email_body TEXT DEFAULT '', email_reference_text TEXT DEFAULT '', attachment_name TEXT DEFAULT '', validation_status TEXT DEFAULT 'Valid', validation_errors TEXT DEFAULT '', email_sent_status TEXT DEFAULT 'Drafted', sent_at TEXT DEFAULT '', gmail_sent_id TEXT DEFAULT '', error_details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_generated_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER UNIQUE NOT NULL, recipient_name TEXT DEFAULT '', recipient_number TEXT DEFAULT '', message_body TEXT DEFAULT '', whatsapp_reference_text TEXT DEFAULT '', attachment_name TEXT DEFAULT '', validation_status TEXT DEFAULT 'Valid', validation_errors TEXT DEFAULT '', whatsapp_sent_status TEXT DEFAULT 'Drafted', sent_at TEXT DEFAULT '', error_details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_email_applications (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER NOT NULL, generated_email_id INTEGER DEFAULT NULL, recipient_email TEXT DEFAULT '', subject TEXT DEFAULT '', status TEXT DEFAULT 'Sent', gmail_message_id TEXT DEFAULT '', sent_at TEXT DEFAULT (datetime('now')), error_details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_sent_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER NOT NULL, generated_message_id INTEGER DEFAULT NULL, recipient_number TEXT DEFAULT '', message_body TEXT DEFAULT '', status TEXT DEFAULT 'Sent', sent_at TEXT DEFAULT (datetime('now')), error_details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_job_documents (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER UNIQUE NOT NULL, selected_resume TEXT DEFAULT 'Resume_Updated.pdf', customised_resume_name TEXT DEFAULT '', customised_resume_content TEXT DEFAULT '', cover_letter_content TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_followups (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER NOT NULL, followup_number INTEGER DEFAULT 1, followup_date TEXT NOT NULL, followup_status TEXT DEFAULT 'Pending Approval', followup_subject TEXT DEFAULT '', followup_body TEXT DEFAULT '', stopped_reason TEXT DEFAULT '', sent_at TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_duplicates (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER NOT NULL, job_hash TEXT DEFAULT '', duplicate_source TEXT DEFAULT '', original_application_id INTEGER DEFAULT NULL, duplicate_reason TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_application_history (id INTEGER PRIMARY KEY AUTOINCREMENT, whatsapp_job_id INTEGER NOT NULL, old_status TEXT DEFAULT '', new_status TEXT NOT NULL, reason TEXT DEFAULT '', actor TEXT DEFAULT 'System', created_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_execution_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, run_type TEXT NOT NULL DEFAULT 'On-Demand', command_text TEXT DEFAULT '', date_from TEXT DEFAULT '', date_to TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'Success', groups_scanned INTEGER DEFAULT 0, messages_read INTEGER DEFAULT 0, job_messages_found INTEGER DEFAULT 0, images_processed INTEGER DEFAULT 0, ocr_successful INTEGER DEFAULT 0, ocr_failed INTEGER DEFAULT 0, jobs_extracted INTEGER DEFAULT 0, duplicates_skipped INTEGER DEFAULT 0, errors_count INTEGER DEFAULT 0, details TEXT DEFAULT '', started_at TEXT DEFAULT (datetime('now')), finished_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_scan_history (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT DEFAULT '', group_name TEXT DEFAULT '', date_from TEXT DEFAULT '', date_to TEXT DEFAULT '', messages_count INTEGER DEFAULT 0, jobs_found INTEGER DEFAULT 0, status TEXT DEFAULT 'Completed', scanned_at TEXT DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS whatsapp_settings (key TEXT PRIMARY KEY, value TEXT DEFAULT '', updated_at TEXT DEFAULT (datetime('now')))`
  ];
  await db.batch(stmts.map(s => db.prepare(s)));
  WA_TABLES_READY = true;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
  });
}

async function getWaSettings(db) {
  const { results } = await db.prepare("SELECT key, value FROM whatsapp_settings").all();
  const map = {
    min_ats_score: "85",
    ocr_enabled: "1",
    require_approval: "1",
    auto_daily_enabled: "0",
    whatsapp_account: CANDIDATE_PROFILE.phone,
    execution_paused: "0"
  };
  for (const r of results || []) map[r.key] = r.value;
  return map;
}

async function recordWaHistory(db, jobId, oldStatus, newStatus, reason, actor = "System") {
  await db.prepare(
    `INSERT INTO whatsapp_application_history (whatsapp_job_id, old_status, new_status, reason, actor) VALUES (?, ?, ?, ?, ?)`
  ).bind(jobId, oldStatus || "", newStatus, reason || "", actor).run();
}

async function checkCrossSourceDuplicate(db, job, imageHash = "") {
  const comp = (job.company_name || "").trim().toLowerCase();
  const role = (job.job_role || "").trim().toLowerCase();
  const normUrl = normalizeUrl(job.application_link);

  // 1. WhatsApp existing jobs
  const existingWa = await db.prepare(
    `SELECT id, job_hash FROM whatsapp_jobs
     WHERE job_hash = ?
        OR (? != '' AND job_reference_id = ?)
        OR (LOWER(company_name) = ? AND LOWER(job_role) = ? AND company_name != 'Hiring Organisation')`
  ).bind(job.job_hash, job.job_reference_id || "", job.job_reference_id || "", comp, role).first();
  if (existingWa) {
    return { isDuplicate: true, source: "WhatsApp Jobs Apply", originalId: existingWa.id, reason: `Duplicate of WhatsApp Job #${existingWa.id}` };
  }

  // 2. Image hash check
  if (imageHash) {
    const existingImg = await db.prepare(
      `SELECT a.id, j.id as job_id FROM whatsapp_job_attachments a LEFT JOIN whatsapp_jobs j ON j.message_id = a.message_id WHERE a.image_hash = ? LIMIT 1`
    ).bind(imageHash).first();
    if (existingImg && existingImg.job_id) {
      return { isDuplicate: true, source: "WhatsApp Image Hash", originalId: existingImg.job_id, reason: `Duplicate recruitment image (hash ${imageHash})` };
    }
  }

  // 3. Email Jobs table
  try {
    const existingEmail = await db.prepare(
      `SELECT id FROM email_jobs WHERE (LOWER(company_name) = ? AND LOWER(job_role) = ? AND company_name != 'Hiring Organisation') LIMIT 1`
    ).bind(comp, role).first();
    if (existingEmail) {
      return { isDuplicate: true, source: "Emails Job data", originalId: existingEmail.id, reason: `Already tracked in Emails Job data (#${existingEmail.id})` };
    }
  } catch { /* email tables may not exist in isolated unit test */ }

  // 4. Main Job Portal applications table
  try {
    const { results: portalApps } = await db.prepare(
      `SELECT id, company_name, job_title, job_url FROM applications WHERE LOWER(company_name) = ? LIMIT 25`
    ).bind(comp).all();
    for (const app of portalApps || []) {
      const sameUrl = normUrl && normalizeUrl(app.job_url) === normUrl;
      const sameRole = (app.job_title || "").trim().toLowerCase() === role;
      if (sameUrl || sameRole) {
        return { isDuplicate: true, source: "Job Portal Applications", originalId: app.id, reason: `Already applied in Job Portal (#${app.id})` };
      }
    }
  } catch { /* ignore if table absent */ }

  return { isDuplicate: false, source: "", originalId: null, reason: "" };
}

export async function ingestWhatsAppMessages(db, payload = {}) {
  await ensureWhatsAppTables(db);
  const startedAt = new Date().toISOString();
  const settings = await getWaSettings(db);
  if (settings.execution_paused === "1") {
    return { ok: false, paused: true, message: "Execution is currently paused (Stop WhatsApp Jobs). Run 'Resume WhatsApp Jobs' first." };
  }

  const groupName = payload.groupName || "Authorised Job Group";
  const groupId = payload.groupId || `grp_${simpleHash(groupName.toLowerCase())}`;
  const dateFrom = payload.dateFrom || "";
  const dateTo = payload.dateTo || "";
  const scanOnly = Boolean(payload.scanOnly);

  // Ensure group is registered
  await db.prepare(
    `INSERT OR IGNORE INTO whatsapp_groups (group_id, group_name, is_authorised) VALUES (?, ?, 1)`
  ).bind(groupId, groupName).run();

  let messages = Array.isArray(payload.messages) ? payload.messages : [];
  if (payload.chatExportText) {
    messages = messages.concat(parseWhatsAppChatExport(payload.chatExportText, groupName));
  }

  let messagesRead = 0, jobMessagesFound = 0, imagesProcessed = 0, ocrSuccessful = 0, ocrFailed = 0, jobsExtracted = 0, duplicatesSkipped = 0, errorsCount = 0;
  const createdJobIds = [];
  const skippedList = [];

  for (const rawMsg of messages) {
    const msgDate = rawMsg.message_date || new Date().toISOString().slice(0, 10);
    // Strict date-range enforcement (Section 2)
    if (dateFrom && msgDate < dateFrom) continue;
    if (dateTo && msgDate > dateTo) continue;

    messagesRead++;
    const msgId = rawMsg.message_id || `wa_msg_${simpleHash(`${groupId}_${msgDate}_${rawMsg.message_time || ""}_${(rawMsg.original_message || "").slice(0, 50)}`)}`;
    const msgObj = {
      ...rawMsg,
      message_id: msgId,
      group_id: rawMsg.group_id || groupId,
      group_name: rawMsg.group_name || groupName,
      message_date: msgDate
    };

    const ocrData = rawMsg.ocrData || {
      file_name: rawMsg.attachment_name || "",
      file_type: rawMsg.attachment_type || (rawMsg.message_type === "PDF" ? "pdf" : "image"),
      image_hash: rawMsg.image_hash || (rawMsg.ocr_text ? simpleHash(rawMsg.ocr_text) : ""),
      ocr_text: rawMsg.ocr_text || "",
      ocr_confidence: Number(rawMsg.ocr_confidence || (rawMsg.ocr_text ? 92 : 0)),
      extracted_emails: rawMsg.extracted_emails || [],
      extracted_phones: rawMsg.extracted_phones || [],
      extracted_urls: rawMsg.extracted_urls || [],
      extracted_qr_urls: rawMsg.extracted_qr_urls || []
    };

    if (ocrData.file_name || ocrData.ocr_text || ["Image", "Poster", "Screenshot", "PDF", "Document"].includes(msgObj.message_type)) {
      imagesProcessed++;
      if (ocrData.ocr_text) ocrSuccessful++;
      else ocrFailed++;

      const attRes = await db.prepare(
        `INSERT INTO whatsapp_job_attachments (message_id, file_name, file_type, mime_type, image_hash, ocr_status) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(msgId, ocrData.file_name || "attachment", ocrData.file_type || "image", rawMsg.mime_type || "", ocrData.image_hash || "", ocrData.ocr_text ? "Success" : "Failed").run();

      await db.prepare(
        `INSERT INTO whatsapp_ocr_results (attachment_id, message_id, ocr_text, ocr_confidence, extracted_emails_json, extracted_phones_json, extracted_urls_json, extracted_qr_urls_json, needs_manual_verification)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        attRes.meta?.last_row_id || null, msgId, ocrData.ocr_text || "", ocrData.ocr_confidence || 0,
        JSON.stringify(ocrData.extracted_emails || []), JSON.stringify(ocrData.extracted_phones || []),
        JSON.stringify(ocrData.extracted_urls || []), JSON.stringify(ocrData.extracted_qr_urls || []),
        ocrData.ocr_confidence > 0 && ocrData.ocr_confidence < 70 ? 1 : 0
      ).run();
    }

    const { classification, jobs } = extractWhatsAppJobs(msgObj, ocrData);

    await db.prepare(
      `INSERT OR IGNORE INTO whatsapp_job_messages (message_id, group_id, group_name, sender_name, sender_number, message_date, message_time, message_timestamp, message_type, original_message, original_caption, is_forwarded, message_category, is_job_related, processed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).bind(
      msgId, msgObj.group_id, msgObj.group_name, msgObj.sender_name || "", msgObj.sender_number || "",
      msgDate, msgObj.message_time || "", `${msgDate} ${msgObj.message_time || "00:00"}`,
      msgObj.message_type || "Text", msgObj.original_message || "", msgObj.original_caption || "",
      msgObj.is_forwarded ? 1 : 0, classification.category, classification.isJobRelated ? 1 : 0
    ).run();

    if (!classification.isJobRelated) continue;
    jobMessagesFound++;

    for (const job of jobs) {
      try {
        const dup = await checkCrossSourceDuplicate(db, job, ocrData.image_hash);
        const ats = evaluateEligibilityAndAts(job, settings);
        const docs = buildApplicationDocuments(job, ats);

        let appStatus = "Pending Approval";
        let approvalStatus = "Pending Approval";
        if (job.is_suspicious) {
          appStatus = "Suspicious - Flagged";
          approvalStatus = "Flagged";
        } else if (classification.category === "Expired Opportunity") {
          appStatus = "Expired";
          approvalStatus = "Skipped";
        } else if (dup.isDuplicate) {
          appStatus = "Already Applied";
          approvalStatus = "Skipped";
          duplicatesSkipped++;
          skippedList.push({ company: job.company_name, role: job.job_role, reason: dup.reason });
        } else if (ats.eligibility_status !== "Eligible") {
          appStatus = "Not Eligible";
          approvalStatus = "Skipped";
          skippedList.push({ company: job.company_name, role: job.job_role, reason: ats.eligibility_reason });
        } else if (scanOnly) {
          appStatus = "Job Extracted";
          approvalStatus = "Pending Approval";
        }

        const ins = await db.prepare(
          `INSERT INTO whatsapp_jobs (
            message_id, job_hash, group_id, group_name, message_date, message_time, sender_name, sender_number,
            message_type, original_message, original_attachment, original_caption, ocr_extracted_text, ocr_confidence,
            job_reference_id, advertisement_reference, company_name, consultancy_name, job_role, department, job_location,
            work_mode, employment_type, experience_required, salary_offered, qualification, required_skills, job_description,
            shift_details, working_days, notice_period, hr_name, hr_email, hr_mobile, whatsapp_number, application_link,
            application_deadline, referral_name, referral_code, interview_venue, interview_date, interview_time,
            eligibility_status, eligibility_reason, ats_score, matching_skills, missing_skills, selected_resume,
            customised_resume, cover_letter, application_method, application_status, approval_status, duplicate_status,
            duplicate_reason, original_application_id, is_suspicious
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          job.message_id, job.job_hash, job.group_id, job.group_name, job.message_date, job.message_time,
          job.sender_name, job.sender_number, job.message_type, job.original_message, job.original_attachment,
          job.original_caption, job.ocr_extracted_text, job.ocr_confidence, job.job_reference_id,
          job.advertisement_reference, job.company_name, job.consultancy_name, job.job_role, job.department,
          job.job_location, job.work_mode, job.employment_type, job.experience_required, job.salary_offered,
          job.qualification, ats.matching_skills, job.job_description, job.shift_details, job.working_days,
          job.notice_period, job.hr_name, job.hr_email, job.hr_mobile, job.whatsapp_number, job.application_link,
          job.application_deadline, job.referral_name, job.referral_code, job.interview_venue, job.interview_date,
          job.interview_time, ats.eligibility_status, ats.eligibility_reason, ats.ats_score, ats.matching_skills,
          ats.missing_skills, ats.recommended_resume, docs.customised_resume_name, docs.cover_letter_content,
          job.application_method, appStatus, approvalStatus, dup.isDuplicate ? "Duplicate" : "Unique",
          dup.reason, dup.originalId, job.is_suspicious
        ).run();

        const jobId = ins.meta?.last_row_id;
        jobsExtracted++;
        createdJobIds.push(jobId);

        if (dup.isDuplicate) {
          await db.prepare(
            `INSERT INTO whatsapp_duplicates (whatsapp_job_id, job_hash, duplicate_source, original_application_id, duplicate_reason) VALUES (?, ?, ?, ?, ?)`
          ).bind(jobId, job.job_hash, dup.source, dup.originalId, dup.reason).run();
        }

        await db.prepare(
          `INSERT INTO whatsapp_job_references (whatsapp_job_id, message_id, job_reference_id, advertisement_reference, group_name, advertisement_date, recruitment_campaign, referral_code, walkin_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(jobId, job.message_id, job.job_reference_id, job.advertisement_reference, job.group_name, job.message_date, classification.category, job.referral_code, job.interview_date).run();

        await db.prepare(
          `INSERT OR IGNORE INTO whatsapp_recruiter_instructions (whatsapp_job_id, instructions_text, requested_details_json, required_email_subject, required_message_format, preferred_channel, do_not_call, attach_cover_letter)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(jobId, job.instructions.instructions_text, JSON.stringify(job.instructions.requested_details), job.instructions.required_email_subject, job.instructions.required_message_format, job.instructions.preferred_channel, job.instructions.do_not_call, job.instructions.attach_cover_letter).run();

        await db.prepare(
          `INSERT OR IGNORE INTO whatsapp_ats_analysis (whatsapp_job_id, ats_score, recommended_resume, matching_skills, missing_skills, ats_report_json) VALUES (?, ?, ?, ?, ?, ?)`
        ).bind(jobId, ats.ats_score, ats.recommended_resume, ats.matching_skills, ats.missing_skills, docs.ats_report_json).run();

        await db.prepare(
          `INSERT OR IGNORE INTO whatsapp_job_documents (whatsapp_job_id, selected_resume, customised_resume_name, customised_resume_content, cover_letter_content) VALUES (?, ?, ?, ?, ?)`
        ).bind(jobId, ats.recommended_resume, docs.customised_resume_name, docs.customised_resume_content, docs.cover_letter_content).run();

        if (job.hr_email || job.hr_mobile || job.whatsapp_number) {
          await db.prepare(
            `INSERT INTO whatsapp_recruiters (hr_name, hr_email, hr_mobile, whatsapp_number, company_name, consultancy_name, is_suspicious) VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).bind(job.hr_name, job.hr_email, job.hr_mobile, job.whatsapp_number, job.company_name, job.consultancy_name, job.is_suspicious).run();
        }

        const comms = generateDynamicEmailAndWhatsApp(job, ats, job.instructions, false);
        const qCheck = validateCommunicationQuality(job, comms, comms, dup.isDuplicate);

        const waNumClean = (job.whatsapp_number || "").replace(/\D/g, "");
        const directWaLink = waNumClean ? `https://wa.me/${waNumClean.length === 10 ? "91" + waNumClean : waNumClean}?text=${encodeURIComponent(comms.whatsappBody)}` : "";
        const directEmailLink = job.hr_email ? `mailto:${job.hr_email}?subject=${encodeURIComponent(comms.subject)}&body=${encodeURIComponent(comms.emailBody)}` : "";

        await db.prepare(
          `INSERT OR IGNORE INTO whatsapp_applications (whatsapp_job_id, application_method, application_status, approval_status, direct_email_link, direct_whatsapp_link)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).bind(jobId, job.application_method, appStatus, approvalStatus, directEmailLink, directWaLink).run();

        await db.prepare(
          `INSERT OR IGNORE INTO whatsapp_generated_emails (whatsapp_job_id, recipient_name, recipient_email, subject, email_body, email_reference_text, attachment_name, validation_status, validation_errors, email_sent_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(jobId, job.hr_name, job.hr_email, comms.subject, comms.emailBody, comms.emailReferenceText, comms.resumeName, qCheck.validation_status, qCheck.validation_errors, job.hr_email ? "Drafted" : "Not Applicable").run();

        await db.prepare(
          `INSERT OR IGNORE INTO whatsapp_generated_messages (whatsapp_job_id, recipient_name, recipient_number, message_body, whatsapp_reference_text, attachment_name, validation_status, validation_errors, whatsapp_sent_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(jobId, job.hr_name, job.whatsapp_number, comms.whatsappBody, comms.whatsappReferenceText, comms.resumeName, qCheck.validation_status, qCheck.validation_errors, job.whatsapp_number ? "Drafted" : "Not Applicable").run();

        await recordWaHistory(db, jobId, "", appStatus, dup.isDuplicate ? dup.reason : `Extracted from ${groupName} (${msgDate})`);
      } catch (err) {
        errorsCount++;
      }
    }
  }

  await db.prepare(
    `UPDATE whatsapp_groups SET last_scanned_at = datetime('now'), updated_at = datetime('now') WHERE group_id = ?`
  ).bind(groupId).run();

  await db.prepare(
    `INSERT INTO whatsapp_scan_history (group_id, group_name, date_from, date_to, messages_count, jobs_found, status) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(groupId, groupName, dateFrom, dateTo, messagesRead, jobsExtracted, "Completed").run();

  await db.prepare(
    `INSERT INTO whatsapp_execution_logs (run_type, command_text, date_from, date_to, status, groups_scanned, messages_read, job_messages_found, images_processed, ocr_successful, ocr_failed, jobs_extracted, duplicates_skipped, errors_count, details, started_at, finished_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
  ).bind("On-Demand", payload.commandText || "Manual Scan", dateFrom, dateTo, errorsCount ? "Partial" : "Success", messagesRead, jobMessagesFound, imagesProcessed, ocrSuccessful, ocrFailed, jobsExtracted, duplicatesSkipped, errorsCount, `Created ${createdJobIds.length} jobs`, startedAt).run();

  return {
    ok: true,
    summary: {
      dateFrom, dateTo, groupName, messagesRead, jobMessagesFound,
      imagesProcessed, ocrSuccessful, ocrFailed, jobsExtracted,
      duplicatesSkipped, errorsCount, createdJobIds, skippedList
    }
  };
}

export async function handleWhatsAppRoutes(request, env, url) {
  const path = url.pathname;
  if (!path.startsWith("/api/whatsapp")) return null;
  const db = env.DB;
  await ensureWhatsAppTables(db);
  const method = request.method;

  if (path === "/api/whatsapp/dashboard" && method === "GET") {
    const [
      groupsCnt, msgsCnt, jobMsgsCnt, attCnt, ocrOk, ocrFail, jobsCnt, eligCnt, atsCnt,
      pendingCnt, emailsGen, waGen, emailsSent, waSent, portalCnt, appliedCnt, dupCnt,
      expCnt, failCnt, suspCnt, followCnt, intCnt, recCnt, recEmailCnt, recWaCnt, linkCnt,
      groups, scanHist, logs, settings
    ] = await Promise.all([
      db.prepare("SELECT COUNT(*) c FROM whatsapp_groups").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_job_messages").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_job_messages WHERE is_job_related = 1").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_job_attachments").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_job_attachments WHERE ocr_status = 'Success'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_job_attachments WHERE ocr_status = 'Failed'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE eligibility_status = 'Eligible'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE ats_score >= 85").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE approval_status = 'Pending Approval' AND application_status NOT IN ('Not Eligible','Already Applied','Expired','Applied')").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_generated_emails WHERE recipient_email != ''").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_generated_messages WHERE recipient_number != ''").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_email_applications WHERE status = 'Sent'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_sent_messages WHERE status = 'Sent'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_applications WHERE application_method = 'Portal' AND application_status = 'Applied'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE application_status IN ('Applied','Email Sent','WhatsApp Sent')").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE duplicate_status = 'Duplicate'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE application_status = 'Expired'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE application_status = 'Failed'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE is_suspicious = 1").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_followups WHERE followup_status = 'Pending Approval'").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE interview_date != ''").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_recruiters").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE hr_email != ''").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE whatsapp_number != ''").first(),
      db.prepare("SELECT COUNT(*) c FROM whatsapp_jobs WHERE application_link != ''").first(),
      db.prepare("SELECT * FROM whatsapp_groups ORDER BY id DESC").all(),
      db.prepare("SELECT * FROM whatsapp_scan_history ORDER BY id DESC LIMIT 25").all(),
      db.prepare("SELECT * FROM whatsapp_execution_logs ORDER BY id DESC LIMIT 25").all(),
      getWaSettings(db)
    ]);

    return json({
      ok: true,
      metrics: {
        totalGroupsScanned: groupsCnt?.c || 0,
        totalMessagesRead: msgsCnt?.c || 0,
        jobMessagesFound: jobMsgsCnt?.c || 0,
        imagesProcessed: attCnt?.c || 0,
        ocrSuccessful: ocrOk?.c || 0,
        ocrFailed: ocrFail?.c || 0,
        jobsExtracted: jobsCnt?.c || 0,
        recruitersIdentified: recCnt?.c || 0,
        emailAddressesFound: recEmailCnt?.c || 0,
        whatsappNumbersFound: recWaCnt?.c || 0,
        applicationLinksFound: linkCnt?.c || 0,
        eligibleJobs: eligCnt?.c || 0,
        atsMatchedJobs: atsCnt?.c || 0,
        pendingApprovals: pendingCnt?.c || 0,
        emailsGenerated: emailsGen?.c || 0,
        whatsappMessagesGenerated: waGen?.c || 0,
        emailsSent: emailsSent?.c || 0,
        whatsappMessagesSent: waSent?.c || 0,
        portalApplications: portalCnt?.c || 0,
        uniqueJobsApplied: appliedCnt?.c || 0,
        duplicateJobsSkipped: dupCnt?.c || 0,
        expiredJobs: expCnt?.c || 0,
        failedApplications: failCnt?.c || 0,
        suspiciousJobs: suspCnt?.c || 0,
        followupsPending: followCnt?.c || 0,
        interviewsScheduled: intCnt?.c || 0
      },
      groups: groups.results || [],
      scanHistory: scanHist.results || [],
      recentLogs: logs.results || [],
      settings
    });
  }

  if (path === "/api/whatsapp/jobs" && method === "GET") {
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();
    const status = url.searchParams.get("status") || "";
    const group = url.searchParams.get("group") || "";
    const minAts = Number(url.searchParams.get("min_ats") || 0);
    const subtab = url.searchParams.get("subtab") || "";
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(10, Number(url.searchParams.get("limit") || 20)));
    const offset = (page - 1) * limit;

    const where = ["1=1"];
    const params = [];
    if (search) {
      where.push("(LOWER(j.company_name) LIKE ? OR LOWER(j.job_role) LIKE ? OR LOWER(j.hr_name) LIKE ? OR LOWER(j.group_name) LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) { where.push("j.application_status = ?"); params.push(status); }
    if (group) { where.push("j.group_name = ?"); params.push(group); }
    if (minAts > 0) { where.push("j.ats_score >= ?"); params.push(minAts); }

    if (subtab === "ats") where.push("j.ats_score >= 85");
    else if (subtab === "pending") where.push("j.approval_status = 'Pending Approval' AND j.application_status NOT IN ('Not Eligible','Already Applied','Expired','Applied')");
    else if (subtab === "applied") where.push("j.application_status IN ('Applied','Email Sent','WhatsApp Sent')");
    else if (subtab === "duplicates") where.push("j.duplicate_status = 'Duplicate'");
    else if (subtab === "failed") where.push("j.application_status = 'Failed'");
    else if (subtab === "walkins") where.push("(j.interview_date != '' OR j.interview_venue != '')");

    const whereSql = where.join(" AND ");
    const totalRow = await db.prepare(`SELECT COUNT(*) c FROM whatsapp_jobs j WHERE ${whereSql}`).bind(...params).first();
    const { results } = await db.prepare(
      `SELECT j.*, a.application_date, a.application_reference_id, a.email_sent_status, a.whatsapp_sent_status,
              a.resume_attachment_status, a.recruiter_response, a.interview_status, a.submission_confirmation,
              a.direct_email_link, a.direct_whatsapp_link,
              e.subject as email_subject, e.email_body as generated_email_body, e.email_reference_text,
              m.message_body as generated_whatsapp_message, m.whatsapp_reference_text,
              i.instructions_text as recruiter_instructions, i.required_email_subject,
              d.customised_resume_name, d.cover_letter_content
       FROM whatsapp_jobs j
       LEFT JOIN whatsapp_applications a ON a.whatsapp_job_id = j.id
       LEFT JOIN whatsapp_generated_emails e ON e.whatsapp_job_id = j.id
       LEFT JOIN whatsapp_generated_messages m ON m.whatsapp_job_id = j.id
       LEFT JOIN whatsapp_recruiter_instructions i ON i.whatsapp_job_id = j.id
       LEFT JOIN whatsapp_job_documents d ON d.whatsapp_job_id = j.id
       WHERE ${whereSql}
       ORDER BY j.id DESC LIMIT ? OFFSET ?`
    ).bind(...params, limit, offset).all();

    return json({ ok: true, total: totalRow?.c || 0, page, limit, data: results || [] });
  }

  const jobMatch = path.match(/^\/api\/whatsapp\/jobs\/(\d+)$/);
  if (jobMatch && method === "GET") {
    const id = Number(jobMatch[1]);
    const job = await db.prepare("SELECT * FROM whatsapp_jobs WHERE id = ?").bind(id).first();
    if (!job) return json({ error: "Not found" }, 404);
    const [app, email, waMsg, docs, instr, refs, history] = await Promise.all([
      db.prepare("SELECT * FROM whatsapp_applications WHERE whatsapp_job_id = ?").bind(id).first(),
      db.prepare("SELECT * FROM whatsapp_generated_emails WHERE whatsapp_job_id = ?").bind(id).first(),
      db.prepare("SELECT * FROM whatsapp_generated_messages WHERE whatsapp_job_id = ?").bind(id).first(),
      db.prepare("SELECT * FROM whatsapp_job_documents WHERE whatsapp_job_id = ?").bind(id).first(),
      db.prepare("SELECT * FROM whatsapp_recruiter_instructions WHERE whatsapp_job_id = ?").bind(id).first(),
      db.prepare("SELECT * FROM whatsapp_job_references WHERE whatsapp_job_id = ?").bind(id).first(),
      db.prepare("SELECT * FROM whatsapp_application_history WHERE whatsapp_job_id = ? ORDER BY id DESC").bind(id).all()
    ]);
    return json({ ok: true, job, application: app, generatedEmail: email, generatedMessage: waMsg, documents: docs, instructions: instr, reference: refs, history: history.results || [] });
  }

  if (path === "/api/whatsapp/command" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    const parsed = parseWhatsAppCommand(body.command || "");
    if (parsed.action === "stop") {
      await db.prepare("INSERT OR REPLACE INTO whatsapp_settings (key, value, updated_at) VALUES ('execution_paused', '1', datetime('now'))").run();
    } else if (parsed.action === "resume") {
      await db.prepare("INSERT OR REPLACE INTO whatsapp_settings (key, value, updated_at) VALUES ('execution_paused', '0', datetime('now'))").run();
    }
    return json({ ok: true, parsed });
  }

  if (path === "/api/whatsapp/ingest" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    const res = await ingestWhatsAppMessages(db, body);
    return json(res, res.ok ? 200 : 400);
  }

  if (path === "/api/whatsapp/groups" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    const name = String(body.group_name || "").trim();
    if (!name) return json({ error: "group_name required" }, 400);
    const gid = body.group_id || `grp_${simpleHash(name.toLowerCase())}`;
    await db.prepare(
      `INSERT OR REPLACE INTO whatsapp_groups (group_id, group_name, is_authorised, notes, updated_at) VALUES (?, ?, 1, ?, datetime('now'))`
    ).bind(gid, name, body.notes || "").run();
    return json({ ok: true, group_id: gid, group_name: name }, 201);
  }

  const editMatch = path.match(/^\/api\/whatsapp\/jobs\/(\d+)\/edit$/);
  if (editMatch && method === "POST") {
    const id = Number(editMatch[1]);
    const body = await request.json().catch(() => ({}));
    if (body.subject !== undefined || body.email_body !== undefined) {
      await db.prepare(
        `UPDATE whatsapp_generated_emails SET subject = COALESCE(?, subject), email_body = COALESCE(?, email_body), updated_at = datetime('now') WHERE whatsapp_job_id = ?`
      ).bind(body.subject ?? null, body.email_body ?? null, id).run();
    }
    if (body.message_body !== undefined) {
      await db.prepare(
        `UPDATE whatsapp_generated_messages SET message_body = ?, updated_at = datetime('now') WHERE whatsapp_job_id = ?`
      ).bind(body.message_body, id).run();
    }
    if (body.selected_resume !== undefined) {
      await db.prepare(`UPDATE whatsapp_jobs SET selected_resume = ?, updated_at = datetime('now') WHERE id = ?`).bind(body.selected_resume, id).run();
      await db.prepare(`UPDATE whatsapp_job_documents SET selected_resume = ?, updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(body.selected_resume, id).run();
    }
    // Material changes require renewed approval (Section 20)
    await db.prepare(`UPDATE whatsapp_jobs SET approval_status = 'Pending Approval', updated_at = datetime('now') WHERE id = ?`).bind(id).run();
    await db.prepare(`UPDATE whatsapp_applications SET approval_status = 'Pending Approval', updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(id).run();
    await recordWaHistory(db, id, "", "Pending Approval", "Material edit made — renewed approval required", "User");
    return json({ ok: true });
  }

  const regenMatch = path.match(/^\/api\/whatsapp\/jobs\/(\d+)\/regenerate$/);
  if (regenMatch && method === "POST") {
    const id = Number(regenMatch[1]);
    const job = await db.prepare("SELECT * FROM whatsapp_jobs WHERE id = ?").bind(id).first();
    if (!job) return json({ error: "Not found" }, 404);
    const instr = await db.prepare("SELECT * FROM whatsapp_recruiter_instructions WHERE whatsapp_job_id = ?").bind(id).first();
    const ats = await db.prepare("SELECT * FROM whatsapp_ats_analysis WHERE whatsapp_job_id = ?").bind(id).first();
    const comms = generateDynamicEmailAndWhatsApp(job, ats || { recommended_resume: job.selected_resume }, instr || {}, false);
    await db.prepare(`UPDATE whatsapp_generated_emails SET subject = ?, email_body = ?, updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(comms.subject, comms.emailBody, id).run();
    await db.prepare(`UPDATE whatsapp_generated_messages SET message_body = ?, updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(comms.whatsappBody, id).run();
    await db.prepare(`UPDATE whatsapp_jobs SET approval_status = 'Pending Approval', updated_at = datetime('now') WHERE id = ?`).bind(id).run();
    return json({ ok: true, comms });
  }

  const approveMatch = path.match(/^\/api\/whatsapp\/jobs\/(\d+)\/approve$/);
  if (approveMatch && method === "POST") {
    const id = Number(approveMatch[1]);
    const body = await request.json().catch(() => ({}));
    const action = body.action || "approve_both"; // approve_email | approve_whatsapp | approve_both | approve_portal | reject | skip
    const job = await db.prepare("SELECT * FROM whatsapp_jobs WHERE id = ?").bind(id).first();
    if (!job) return json({ error: "Not found" }, 404);

    if (action === "reject" || action === "skip") {
      const st = action === "reject" ? "Rejected" : "Skipped";
      await db.prepare(`UPDATE whatsapp_jobs SET application_status = ?, approval_status = ?, updated_at = datetime('now') WHERE id = ?`).bind(st, st, id).run();
      await db.prepare(`UPDATE whatsapp_applications SET application_status = ?, approval_status = ?, updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(st, st, id).run();
      await recordWaHistory(db, id, job.application_status, st, `User selected ${action}`, "User");
      return json({ ok: true, status: st });
    }

    if (action === "mark_sent") {
      const emailDraft = await db.prepare("SELECT * FROM whatsapp_generated_emails WHERE whatsapp_job_id = ?").bind(id).first();
      const waDraft = await db.prepare("SELECT * FROM whatsapp_generated_messages WHERE whatsapp_job_id = ?").bind(id).first();
      const today = new Date().toISOString().slice(0, 10);
      if (body.emailSent !== false && emailDraft?.recipient_email) {
        await db.prepare(`UPDATE whatsapp_generated_emails SET email_sent_status = 'Sent', error_details = '', sent_at = datetime('now'), updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(id).run();
        await db.prepare(`INSERT INTO whatsapp_email_applications (whatsapp_job_id, generated_email_id, recipient_email, subject, status) VALUES (?, ?, ?, ?, 'Sent')`).bind(id, emailDraft.id, emailDraft.recipient_email, emailDraft.subject).run();
      }
      if (body.waSent !== false && waDraft?.recipient_number) {
        await db.prepare(`UPDATE whatsapp_generated_messages SET whatsapp_sent_status = 'Sent', error_details = '', sent_at = datetime('now'), updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(id).run();
        await db.prepare(`UPDATE whatsapp_sent_messages SET status = 'Sent', sent_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(id).run();
      }
      await db.prepare(`UPDATE whatsapp_jobs SET company_name = COALESCE(?, company_name), application_status = 'Applied', approval_status = 'Approved', updated_at = datetime('now') WHERE id = ?`).bind(body.company_name ?? null, id).run();
      await db.prepare(`UPDATE whatsapp_applications SET application_status = 'Applied', approval_status = 'Approved', application_date = ?, email_sent_status = 'Sent', whatsapp_sent_status = 'Sent', resume_attachment_status = 'Attached', updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(today, id).run();
      await recordWaHistory(db, id, job.application_status, "Applied", "Marked Email & WhatsApp as Sent", "User");
      return json({ ok: true, status: "Applied", emailStatus: "Sent", waStatus: "Sent" });
    }

    const emailDraft = await db.prepare("SELECT * FROM whatsapp_generated_emails WHERE whatsapp_job_id = ?").bind(id).first();
    const waDraft = await db.prepare("SELECT * FROM whatsapp_generated_messages WHERE whatsapp_job_id = ?").bind(id).first();
    let emailStatus = emailDraft?.email_sent_status || "Not Applicable";
    let waStatus = waDraft?.whatsapp_sent_status || "Not Applicable";
    let appStatus = "Applied";
    let emailError = "";

    if ((action === "approve_email" || action === "approve_both") && emailDraft?.recipient_email) {
      try {
        // Attempt Gmail send via OAuth or Apps Script bridge if configured
        let sentRes = null;
        try {
          sentRes = await sendReplyViaBridge(db, { to: emailDraft.recipient_email, subject: emailDraft.subject, bodyText: emailDraft.email_body });
        } catch {
          try {
            sentRes = await sendGmailReply(db, env, { to: emailDraft.recipient_email, subject: emailDraft.subject, bodyText: emailDraft.email_body });
          } catch (e2) {
            emailError = e2.message;
          }
        }
        if (sentRes && sentRes.ok !== false) {
          emailStatus = "Sent";
          await db.prepare(`INSERT INTO whatsapp_email_applications (whatsapp_job_id, generated_email_id, recipient_email, subject, status, gmail_message_id) VALUES (?, ?, ?, ?, 'Sent', ?)`).bind(id, emailDraft.id, emailDraft.recipient_email, emailDraft.subject, sentRes.id || "").run();
        } else {
          emailStatus = "Approved (Ready to Send)";
        }
      } catch (e) {
        emailStatus = "Failed";
        emailError = e.message;
      }
      await db.prepare(`UPDATE whatsapp_generated_emails SET email_sent_status = ?, error_details = ?, updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(emailStatus, emailError, id).run();
    }

    if ((action === "approve_whatsapp" || action === "approve_both") && waDraft?.recipient_number) {
      waStatus = "Approved (Ready on WhatsApp)";
      await db.prepare(`INSERT INTO whatsapp_sent_messages (whatsapp_job_id, generated_message_id, recipient_number, message_body, status) VALUES (?, ?, ?, ?, ?)`).bind(id, waDraft.id, waDraft.recipient_number, waDraft.message_body, waStatus).run();
      await db.prepare(`UPDATE whatsapp_generated_messages SET whatsapp_sent_status = ?, updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(waStatus, id).run();
    }

    const today = new Date().toISOString().slice(0, 10);
    await db.prepare(`UPDATE whatsapp_jobs SET application_status = ?, approval_status = 'Approved', updated_at = datetime('now') WHERE id = ?`).bind(appStatus, id).run();
    await db.prepare(`UPDATE whatsapp_applications SET application_status = ?, approval_status = 'Approved', application_date = ?, email_sent_status = ?, whatsapp_sent_status = ?, resume_attachment_status = 'Attached', updated_at = datetime('now') WHERE whatsapp_job_id = ?`).bind(appStatus, today, emailStatus, waStatus, id).run();
    await recordWaHistory(db, id, job.application_status, appStatus, `Approved via ${action}`, "User");

    return json({ ok: true, status: appStatus, emailStatus, waStatus, emailError });
  }

  if (path === "/api/whatsapp/settings" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    for (const [k, v] of Object.entries(body)) {
      await db.prepare(`INSERT OR REPLACE INTO whatsapp_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))`).bind(k, String(v)).run();
    }
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}
