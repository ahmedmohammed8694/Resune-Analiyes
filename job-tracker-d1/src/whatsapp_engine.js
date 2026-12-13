import {
  CANDIDATE_PROFILE, AVAILABLE_RESUMES, evaluateEligibilityAndAts,
  normalizeUrl, isNoReplyEmail, sanitizeUntrustedText, simpleHash
} from "./email_engine.js";

function toIstDateStr(d = new Date()) {
  const istMs = d.getTime() + 5.5 * 3600 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function addDaysIst(dateStr, delta) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function parseMonthDayYear(raw) {
  const months = {
    jan: "01", january: "01", feb: "02", february: "02", mar: "03", march: "03",
    apr: "04", april: "04", may: "05", jun: "06", june: "06", jul: "07", july: "07",
    aug: "08", august: "08", sep: "09", sept: "09", september: "09",
    oct: "10", october: "10", nov: "11", november: "11", dec: "12", december: "12"
  };
  const m = String(raw || "").trim().match(/^(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{4}))?$/);
  if (!m) return null;
  const mon = months[m[2].toLowerCase()];
  if (!mon) return null;
  const year = m[3] || toIstDateStr().slice(0, 4);
  return `${year}-${mon}-${m[1].padStart(2, "0")}`;
}

export function parseWhatsAppCommand(commandText = "", now = new Date()) {
  const raw = String(commandText || "").trim();
  const lower = raw.toLowerCase();
  const today = toIstDateStr(now);

  // Extract optional "from XYZ Group"
  let groupFilter = "";
  const grpMatch = raw.match(/\bfrom\s+([A-Za-z0-9 &._-]{2,60}?)(?:\s+(?:today|yesterday|last|this|\d{1,2}\s+[a-z]+)|$)/i);
  if (grpMatch) groupFilter = grpMatch[1].trim();

  if (/^stop\s+whatsapp\s+jobs/i.test(lower)) {
    return { action: "stop", needsDateRange: false, dateFrom: "", dateTo: "", groupFilter, scanOnly: false, message: "Execution stopped." };
  }
  if (/^resume\s+whatsapp\s+jobs/i.test(lower)) {
    return { action: "resume", needsDateRange: false, dateFrom: "", dateTo: "", groupFilter, scanOnly: false, message: "Resuming interrupted execution." };
  }
  if (/^show\s+pending\s+whatsapp\s+jobs/i.test(lower)) {
    return { action: "show_pending", needsDateRange: false, dateFrom: "", dateTo: "", groupFilter, scanOnly: false, message: "Showing pending WhatsApp applications." };
  }
  if (/^retry\s+failed\s+whatsapp\s+applications/i.test(lower)) {
    return { action: "retry_failed", needsDateRange: false, dateFrom: "", dateTo: "", groupFilter, scanOnly: false, message: "Retrying verified failed WhatsApp applications." };
  }
  if (/^check\s+whatsapp\s+job\s+responses/i.test(lower)) {
    return { action: "check_responses", needsDateRange: false, dateFrom: "", dateTo: "", groupFilter, scanOnly: false, message: "Checking recruiter responses." };
  }

  const scanOnly = /^scan\s+whatsapp\s+jobs\s+only/i.test(lower);

  if (/\btoday\b/i.test(lower)) {
    return { action: "scan", needsDateRange: false, dateFrom: today, dateTo: today, groupFilter, scanOnly, message: `Processing today's messages (${today} IST).` };
  }
  if (/\byesterday\b/i.test(lower)) {
    const yest = addDaysIst(today, -1);
    return { action: "scan", needsDateRange: false, dateFrom: yest, dateTo: yest, groupFilter, scanOnly, message: `Processing yesterday's messages (${yest} IST).` };
  }
  const lastDays = lower.match(/\blast\s+(\d+)\s+days?\b/);
  if (lastDays) {
    const n = Math.max(1, Math.min(90, Number(lastDays[1])));
    const from = addDaysIst(today, -(n - 1));
    return { action: "scan", needsDateRange: false, dateFrom: from, dateTo: today, groupFilter, scanOnly, message: `Processing last ${n} days (${from} to ${today} IST).` };
  }
  if (/\bthis\s+month\b/i.test(lower)) {
    const from = `${today.slice(0, 7)}-01`;
    return { action: "scan", needsDateRange: false, dateFrom: from, dateTo: today, groupFilter, scanOnly, message: `Processing this month (${from} to ${today} IST).` };
  }
  const rangeMatch = raw.match(/(\d{1,2}\s+[A-Za-z]+(?:\s+\d{4})?)\s+to\s+(\d{1,2}\s+[A-Za-z]+(?:\s+\d{4})?)/i);
  if (rangeMatch) {
    const d1 = parseMonthDayYear(rangeMatch[1]);
    const d2 = parseMonthDayYear(rangeMatch[2]);
    if (d1 && d2) {
      return { action: "scan", needsDateRange: false, dateFrom: d1, dateTo: d2, groupFilter, scanOnly, message: `Processing ${d1} to ${d2} IST.` };
    }
  }
  const isoRange = raw.match(/(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2})/i);
  if (isoRange) {
    return { action: "scan", needsDateRange: false, dateFrom: isoRange[1], dateTo: isoRange[2], groupFilter, scanOnly, message: `Processing ${isoRange[1]} to ${isoRange[2]} IST.` };
  }

  return {
    action: "ask_date_range",
    needsDateRange: true,
    dateFrom: "",
    dateTo: "",
    groupFilter,
    scanOnly,
    message: "Please specify the date range to process (e.g., Today, Yesterday, Last 3 Days, Last 7 Days, Last 30 Days, This Month, or 10 Dec to 14 Dec 2026)."
  };
}

export function classifyWhatsAppMessage({ text = "", caption = "", ocrText = "", messageType = "Text" }) {
  const combined = sanitizeUntrustedText(`${text}\n${caption}\n${ocrText}`).toLowerCase();

  // Multilingual & informal recruitment signals (English, Hindi, Roman Hindi, Telugu, abbreviations)
  const jobSignals = /(hiring|vacancy|vacancies|opening|openings|job|position|role|recruitment|walk-?in|referral|resume|cv|ctc|lpa|exp\b|experience|sal\b|salary|wfh|work from home|imm(?:ediate)?\s*join|customer success|account manager|relationship manager|program manager|project manager|operations|support|naukri|bharti|turant|vetan|pad\b|kaam|udyoga|udhogam|kavali|avakasham|नौकरी|भर्ती|उद्योग|ఉద్యోగం|రిక్రూట్|hr@|careers@|apply)/i;

  if (!jobSignals.test(combined)) {
    return { isJobRelated: false, category: "Unrelated Conversation", isSuspicious: false };
  }

  const scamSignals = /(registration fee|pay\s*(?:rs\.?|₹|inr)?\s*\d+|security deposit|processing fee|refundable deposit|send\s+otp|share\s+bank|upi\s+payment|pay\s+before\s+interview)/i;
  if (scamSignals.test(combined)) {
    return { isJobRelated: true, category: "Suspicious Recruitment", isSuspicious: true };
  }

  if (/\b(position filled|closed|expired|no longer accepting|hiring closed)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Expired Opportunity", isSuspicious: false };
  }
  if (/\b(interview scheduled|shortlisted|invited for interview|zoom link|google meet)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Interview Invitation", isSuspicious: false };
  }
  if (/\b(walk-?in|walkin|interview venue|drive on)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Walk-in Interview", isSuspicious: false };
  }
  if (/\b(referral|refer|referral code|employee ref)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Employee Referral", isSuspicious: false };
  }
  if (/\b(urgent hiring|immediate hiring|urgently hiring|immediate requirement|turant)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Urgent Hiring", isSuspicious: false };
  }
  if (messageType === "Image" || messageType === "Poster" || messageType === "Screenshot") {
    return { isJobRelated: true, category: messageType === "Screenshot" ? "Job Screenshot" : "Hiring Poster", isSuspicious: false };
  }
  if (messageType === "PDF" || messageType === "Document") {
    return { isJobRelated: true, category: "Recruitment PDF", isSuspicious: false };
  }
  if (/\b(wfh|work from home|remote)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Work From Home Opportunity", isSuspicious: false };
  }
  return { isJobRelated: true, category: "Direct Hiring", isSuspicious: false };
}

function splitMultipleVacancies(combinedText) {
  // Split numbered vacancies like "1) Customer Success Manager..." or "Role 1:" if multiple distinct roles appear
  const numberedBlocks = combinedText.split(/\n(?=\s*(?:\d+[\.\)]\s*|Role\s*\d+\s*[:\-]|Position\s*\d+\s*[:\-]))/i).filter(b => b.trim().length > 25);
  if (numberedBlocks.length > 1 && numberedBlocks.length <= 10) {
    const roleCount = numberedBlocks.filter(b => /(manager|lead|coordinator|executive|analyst|specialist|engineer|support|operations)/i.test(b)).length;
    if (roleCount > 1) return numberedBlocks;
  }
  return [combinedText];
}

export function extractWhatsAppJobs(msg, ocrData = {}) {
  const cleanMsg = sanitizeUntrustedText(msg.original_message || "");
  const cleanCaption = sanitizeUntrustedText(msg.original_caption || "");
  const cleanOcr = sanitizeUntrustedText(ocrData.ocr_text || msg.ocr_extracted_text || "");
  const combined = [cleanMsg, cleanCaption, cleanOcr].filter(Boolean).join("\n").trim();

  const classification = classifyWhatsAppMessage({
    text: cleanMsg,
    caption: cleanCaption,
    ocrText: cleanOcr,
    messageType: msg.message_type || "Text"
  });

  if (!classification.isJobRelated) {
    return { classification, jobs: [] };
  }

  // Extract global contacts & links across message + OCR
  const allEmails = [...new Set([
    ...(combined.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []),
    ...(ocrData.extracted_emails || [])
  ])].filter(e => !isNoReplyEmail(e) && !e.toLowerCase().includes("mdahmed") && !e.toLowerCase().includes("coolahm"));

  const allPhones = [...new Set([
    ...(combined.match(/(?:\+91[-\s]?|0)?[6-9]\d{9}/g) || []),
    ...(ocrData.extracted_phones || [])
  ])].filter(p => !p.includes("9014008694"));

  const allUrls = [...new Set([
    ...(combined.match(/https?:\/\/[^\s<>"')]+/gi) || []),
    ...(ocrData.extracted_urls || []),
    ...(ocrData.extracted_qr_urls || [])
  ])].filter(u => !/(wa\.me|chat\.whatsapp\.com\/invite)/i.test(u));

  // Do NOT treat forwarder as hiring recruiter unless verified in message
  const hrNameMatch = combined.match(/(?:contact|hr|recruiter|reach out to|attn)\s*[:\-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
  const hrName = hrNameMatch ? hrNameMatch[1].trim() : (!msg.is_forwarded && allEmails[0] ? allEmails[0].split("@")[0].replace(/[._]/g, " ") : "");
  const hrEmail = allEmails[0] || "";
  const hrMobile = allPhones[0] || "";
  const waMatch = combined.match(/(?:whatsapp|wa|ping)\s*(?:on|at|to)?\s*[:\-]?\s*((?:\+91[-\s]?|0)?[6-9]\d{9})/i);
  const whatsappNumber = waMatch ? waMatch[1].replace(/\s+/g, "") : hrMobile;

  const blocks = splitMultipleVacancies(combined);
  const jobs = blocks.map((block, idx) => {
    const full = `${block}\n${cleanCaption}`;
    const roleMatch = full.match(/(?:hiring(?:\s+for)?|opening(?:\s+for)?|vacancy(?:\s+for)?|position|role|job title|pad)\s*[:\-]?\s*([A-Za-z0-9 &/(),–-]{3,70})/i)
      || full.match(/^\s*(?:\d+[\.\)]\s*)?([A-Za-z][A-Za-z0-9 &/(),–-]{3,65})(?:\s*[-–|@]\s*|\n)/);
    const compMatch = full.match(/(?:company|organisation|organization|at|@)\s*[:\-]?\s*([A-Z][A-Za-z0-9 .&'-]{2,45})/);
    const consultMatch = full.match(/(?:consultancy|agency|recruitment partner)\s*[:\-]?\s*([A-Z][A-Za-z0-9 .&'-]{2,45})/i);
    const locMatch = full.match(/\b(Hyderabad|Secunderabad|Pune|Bengaluru|Bangalore|Mumbai|Delhi|Noida|Gurugram|Gurgaon|Chennai|Kolkata|Remote(?:\s+India)?|Pan\s+India|Work\s+from\s+Home)\b/i);
    const expMatch = full.match(/(?:exp(?:erience)?\s*[:\-]?\s*)?(\d+\s*(?:\+|to|-|–)?\s*\d*\s*(?:yrs?|years?))/i);
    const salMatch = full.match(/((?:₹|INR|Rs\.?)\s*[\d.,]+\s*(?:-\s*[\d.,]+\s*)?(?:LPA|lakhs?|per annum|k\/month|\/month)?)/i);
    const qualMatch = full.match(/\b(MCA|B\.?Tech|M\.?Tech|MBA|BCA|Any Graduate|Graduate|Post Graduate)\b/i);
    const refMatch = full.match(/(?:job\s*(?:id|code|ref(?:erence)?)|ref(?:erence)?\s*(?:id|code|no\.?)?)\s*[:\-#]?\s*([A-Z0-9][A-Z0-9-]{3,24})/i);
    const referralCodeMatch = full.match(/(?:referral\s*code|ref\s*code)\s*[:\-]?\s*([A-Z0-9-]{3,20})/i);
    const referralNameMatch = full.match(/(?:referred\s*by|referral\s*name)\s*[:\-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
    const shiftMatch = full.match(/\b(Day Shift|Night Shift|Rotational Shift|US Shift|UK Shift|General Shift)\b/i);
    const workingDaysMatch = full.match(/\b(5\s*days|6\s*days|Mon(?:day)?\s*[-–to]+\s*Fri(?:day)?|Mon(?:day)?\s*[-–to]+\s*Sat(?:urday)?)\b/i);
    const noticeMatch = full.match(/(immediate\s*joiner?s?(?:\s*preferred)?|\d+\s*days?\s*notice)/i);
    const deadlineMatch = full.match(/(?:deadline|last date|apply by|closing date)\s*[:\-]?\s*([A-Za-z0-9, -]{4,25})/i);
    const venueMatch = full.match(/(?:venue|address|walk-?in\s*location)\s*[:\-]?\s*([^\n]{6,120})/i);
    const intDateMatch = full.match(/(?:interview\s*date|walk-?in\s*date|drive\s*on)\s*[:\-]?\s*([0-9]{1,2}\s+[A-Za-z]+(?:\s+\d{4})?|\d{4}-\d{2}-\d{2})/i);
    const intTimeMatch = full.match(/(?:time|timings?)\s*[:\-]?\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM)(?:\s*[-–to]+\s*\d{1,2}(?::\d{2})?\s*(?:AM|PM))?)/i);

    const subjReqMatch = full.match(/(?:mention|use|subject(?:\s*line)?)\s*[:\-]?\s*["']?([A-Za-z0-9 |\-_]{4,80})["']?\s*(?:in\s*(?:the\s*)?subject)?/i);

    let workMode = "On-site";
    if (/\b(remote|work from home|wfh)\b/i.test(full)) workMode = "Remote";
    else if (/\bhybrid\b/i.test(full)) workMode = "Hybrid";

    const jobRole = (roleMatch ? roleMatch[1] : "Customer Success / Operations Role").replace(/\s+/g, " ").trim().slice(0, 85);
    const companyName = (compMatch ? compMatch[1] : "Hiring Organisation").replace(/\s+/g, " ").trim().slice(0, 60);
    const jobLocation = locMatch ? locMatch[1] : (workMode === "Remote" ? "Remote India" : "Hyderabad");
    const appLink = allUrls[idx] || allUrls[0] || "";

    // Application method selection (Section 15)
    let appMethod = "Manual Review";
    if (hrEmail && whatsappNumber) appMethod = "Email & WhatsApp";
    else if (hrEmail) appMethod = "Email";
    else if (whatsappNumber) appMethod = "WhatsApp";
    else if (appLink) appMethod = "Portal";

    const instructions = {
      instructions_text: full.slice(0, 500),
      requested_details: [
        /current\s*ctc/i.test(full) ? "Current CTC" : null,
        /expected\s*ctc/i.test(full) ? "Expected CTC" : null,
        /notice\s*period|immediate/i.test(full) ? "Notice Period" : null,
        /total\s*exp|experience/i.test(full) ? "Total Experience" : null,
        /current\s*location|location/i.test(full) ? "Current Location" : null,
        /shift/i.test(full) ? "Preferred Shift" : null
      ].filter(Boolean),
      required_email_subject: subjReqMatch && /subject/i.test(full) ? subjReqMatch[1].trim() : "",
      required_message_format: /(?:format|particulars|following details)/i.test(full) ? "Structured Key-Value" : "Natural",
      preferred_channel: /whatsapp\s*only/i.test(full) ? "WhatsApp Only" : (/email\s*only/i.test(full) ? "Email Only" : appMethod),
      do_not_call: /\b(do not call|no calls|don'?t call|whatsapp only|email only)\b/i.test(full) ? 1 : 0,
      attach_cover_letter: /\bcover\s*letter\b/i.test(full) ? 1 : 0
    };

    const normLink = normalizeUrl(appLink);
    const jobHash = `wa_${simpleHash(`${companyName.toLowerCase()}_${jobRole.toLowerCase()}_${jobLocation.toLowerCase()}_${refMatch ? refMatch[1] : ""}_${normLink}_${msg.message_id}_${idx}`)}`;

    const jobRecord = {
      message_id: msg.message_id,
      job_hash: jobHash,
      group_id: msg.group_id || "",
      group_name: msg.group_name || "",
      message_date: msg.message_date || toIstDateStr(),
      message_time: msg.message_time || "",
      sender_name: msg.sender_name || "",
      sender_number: msg.sender_number || "",
      message_type: msg.message_type || "Text",
      original_message: cleanMsg,
      original_attachment: ocrData.file_name || "",
      original_caption: cleanCaption,
      ocr_extracted_text: cleanOcr,
      ocr_confidence: Number(ocrData.ocr_confidence || 0),
      job_reference_id: refMatch ? refMatch[1] : "",
      company_name: companyName,
      consultancy_name: consultMatch ? consultMatch[1].trim() : "",
      job_role: jobRole,
      department: /program|project/i.test(jobRole) ? "Program Delivery" : "Customer Success & Operations",
      job_location: jobLocation,
      work_mode: workMode,
      employment_type: /\bcontract\b/i.test(full) ? "Contract" : "Full-time",
      experience_required: expMatch ? expMatch[1] : "4-6 years",
      salary_offered: salMatch ? salMatch[1] : "",
      qualification: qualMatch ? qualMatch[1] : "",
      required_skills: "",
      job_description: full.slice(0, 3500),
      shift_details: shiftMatch ? shiftMatch[1] : "",
      working_days: workingDaysMatch ? workingDaysMatch[1] : "",
      notice_period: noticeMatch ? noticeMatch[1] : "",
      hr_name: hrName,
      hr_email: hrEmail,
      hr_mobile: hrMobile,
      whatsapp_number: whatsappNumber,
      application_link: appLink,
      application_deadline: deadlineMatch ? deadlineMatch[1].trim() : "",
      referral_name: referralNameMatch ? referralNameMatch[1].trim() : "",
      referral_code: referralCodeMatch ? referralCodeMatch[1].trim() : "",
      interview_venue: venueMatch ? venueMatch[1].trim() : "",
      interview_date: intDateMatch ? intDateMatch[1].trim() : "",
      interview_time: intTimeMatch ? intTimeMatch[1].trim() : "",
      application_method: instructions.preferred_channel === "WhatsApp Only" ? "WhatsApp" : (instructions.preferred_channel === "Email Only" ? "Email" : appMethod),
      is_suspicious: classification.isSuspicious ? 1 : 0,
      instructions
    };

    jobRecord.advertisement_reference = buildWhatsAppReference(jobRecord, msg.is_forwarded, classification.category);
    return jobRecord;
  });

  return { classification, jobs };
}

export function selectAchievementsForRole(jobRole = "") {
  const r = jobRole.toLowerCase();
  if (/program|project/.test(r)) {
    return "At Iamneo.ai, I managed enterprise and academic programs for 15 partner institutions (15,000+ learners), coordinating cross-functional teams and tracking milestones with 97% on-time delivery (~20% faster delivery timelines).";
  }
  if (/relationship/.test(r)) {
    return "I bring hands-on client relationship management and retention experience, including managing a ₹2.2 crore portfolio and achieving 98% customer satisfaction at Destination Insurance.";
  }
  if (/student/.test(r)) {
    return "At Vedantu, I managed 200+ active student and parent accounts, sustaining a 95% renewal rate through proactive engagement and retention check-ins.";
  }
  if (/support|service|quality|qa/.test(r)) {
    return "I have extensive experience in escalation handling, SLA adherence, complaint resolution, and CSAT/feedback reporting across Tata Business Support Services, Destination Insurance (98% CSAT), and Turito Inc.";
  }
  if (/crm|operations/.test(r)) {
    return "I have strong CRM and operations experience using HubSpot CRM, Freshdesk, ServiceNow, Excel, and Looker Studio for workflow automation, reporting, and cross-functional delivery.";
  }
  return "In my recent roles at Turito Inc. and Vedantu, I achieved up to 97% customer satisfaction and sustained a 95% renewal rate across 200+ accounts through proactive onboarding, CRM workflows, and escalation management.";
}

export function buildWhatsAppReference(job, isForwarded = false, category = "Direct Hiring") {
  const datePart = job.message_date ? ` shared on ${job.message_date}` : "";
  if (job.job_reference_id) {
    return `I am applying for the ${job.job_role} position at ${job.company_name} in ${job.job_location || "India"}, advertised on WhatsApp under Job Reference ID ${job.job_reference_id}.`;
  }
  if (category === "Walk-in Interview" || job.interview_date) {
    return `I am writing with reference to the walk-in recruitment announcement shared on WhatsApp for the ${job.job_role} position${job.interview_date ? ` scheduled for ${job.interview_date}` : ""} at ${job.company_name}${job.job_location ? ` in ${job.job_location}` : ""}.`;
  }
  if (category === "Employee Referral" || job.referral_code) {
    return `I came across a referral opportunity shared on WhatsApp for the ${job.job_role} position at ${job.company_name}${job.referral_code ? ` (Referral Code: ${job.referral_code})` : ""} and would like to express my interest.`;
  }
  if (category === "Hiring Poster" || category === "Job Screenshot" || job.original_attachment) {
    return `I am writing with reference to the recruitment ${category === "Job Screenshot" ? "screenshot" : "poster"} shared on WhatsApp for the ${job.job_role} position at ${job.company_name}${job.job_location ? ` in ${job.job_location}` : ""}${datePart}.`;
  }
  if (isForwarded) {
    return `I came across a forwarded recruitment announcement on WhatsApp regarding the ${job.job_role} opportunity at ${job.company_name}${job.job_location ? ` (${job.job_location})` : ""}${datePart}.`;
  }
  if (category === "Urgent Hiring") {
    return `I am reaching out regarding the urgent hiring announcement shared on WhatsApp for the ${job.job_role} position at ${job.company_name}${job.job_location ? ` in ${job.job_location}` : ""}${datePart}.`;
  }
  return `I came across the WhatsApp recruitment message regarding the ${job.job_role} position at ${job.company_name}${job.job_location ? ` in ${job.job_location}` : ""}${datePart}.`;
}

export function buildCustomResumeFilename(job) {
  const cleanRole = (job.job_role || "Role").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 35);
  const cleanComp = (job.company_name || "Company").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30);
  return `Mohammed_Ahmed_${cleanRole}_${cleanComp}_Resume.pdf`;
}

export function generateDynamicEmailAndWhatsApp(job, atsResult, instructions = {}, emailAlreadySent = false) {
  const resumeName = buildCustomResumeFilename(job);
  const referenceText = job.advertisement_reference || buildWhatsAppReference(job);
  const achievement = selectAchievementsForRole(job.job_role);
  const greetingName = job.hr_name ? job.hr_name : "Hiring Manager";

  // Dynamic Subject (Section 13)
  let subject = `Application for ${job.job_role} – ${CANDIDATE_PROFILE.name}`;
  if (instructions.required_email_subject) {
    subject = `${instructions.required_email_subject} | ${job.job_role} | ${CANDIDATE_PROFILE.name}`;
  } else if (job.job_reference_id) {
    subject = `Application for ${job.job_role} – Ref. ${job.job_reference_id} – ${CANDIDATE_PROFILE.name}`;
  } else if (job.interview_date) {
    subject = `Application for ${job.job_role} Walk-in Drive – ${job.job_location || "Hyderabad"} – ${CANDIDATE_PROFILE.name}`;
  } else if (/immediate/i.test(job.notice_period || job.job_description || "")) {
    subject = `Application for ${job.job_role} – Immediate Joiner – ${CANDIDATE_PROFILE.name}`;
  }

  const particularsLines = [
    `Name: ${CANDIDATE_PROFILE.name}`,
    `Total Experience: ${CANDIDATE_PROFILE.totalExperienceYears}+ years (${CANDIDATE_PROFILE.edtechSaasYears}+ years EdTech & SaaS)`,
    `Qualification: MCA`,
    `Current Location: Hyderabad`,
    `Current CTC: ₹${CANDIDATE_PROFILE.currentCtc}`,
    `Expected CTC: ₹${CANDIDATE_PROFILE.expectedCtc}`,
    `Notice Period: ${CANDIDATE_PROFILE.noticePeriod}`
  ];
  if (job.referral_code) particularsLines.push(`Referral Code: ${job.referral_code}`);
  if (job.shift_details) particularsLines.push(`Preferred Shift: Flexible (${job.shift_details})`);

  const emailBody = [
    `Dear ${greetingName},`,
    ``,
    referenceText,
    ``,
    achievement,
    ``,
    `Please find my updated resume attached (${resumeName}). As per the advertisement details, here is a quick summary of my profile:`,
    ...particularsLines.map(l => `• ${l}`),
    ``,
    `I would welcome the opportunity to discuss how my experience aligns with ${job.company_name}'s requirements.`,
    ``,
    `Best regards,`,
    `${CANDIDATE_PROFILE.name}`,
    `Mobile / WhatsApp: ${CANDIDATE_PROFILE.phone}`,
    `Email: ${CANDIDATE_PROFILE.email} | ${CANDIDATE_PROFILE.gmail}`,
    `LinkedIn: ${CANDIDATE_PROFILE.linkedin}`
  ].join("\n");

  const waIntro = emailAlreadySent
    ? `Hi ${job.hr_name || "there"},\n\n${referenceText} I have also emailed my updated resume (${resumeName}) regarding this opportunity and am sharing my details here for your convenient reference.`
    : `Hi ${job.hr_name || "there"},\n\n${referenceText}`;

  const waBody = [
    waIntro,
    ``,
    achievement,
    ``,
    `Details:`,
    `Full Name: ${CANDIDATE_PROFILE.name}`,
    `Experience: ${CANDIDATE_PROFILE.totalExperienceYears}+ years`,
    `Qualification: MCA`,
    `Current Location: Hyderabad`,
    `Current CTC: ₹${CANDIDATE_PROFILE.currentCtc}`,
    `Expected CTC: ₹${CANDIDATE_PROFILE.expectedCtc}`,
    `Notice Period: ${CANDIDATE_PROFILE.noticePeriod}`,
    job.job_reference_id ? `Job Reference: ${job.job_reference_id}` : null,
    job.referral_code ? `Referral Code: ${job.referral_code}` : null,
    ``,
    job.interview_date
      ? `Could you please confirm if my profile is eligible to attend the walk-in drive on ${job.interview_date}? Resume attached.`
      : `I have attached my updated resume (${resumeName}) for your consideration. Looking forward to hearing from you.`,
    ``,
    `Regards,`,
    `${CANDIDATE_PROFILE.name}`,
    `${CANDIDATE_PROFILE.phone}`
  ].filter(v => v !== null).join("\n");

  return {
    resumeName,
    subject,
    emailBody,
    emailReferenceText: referenceText,
    whatsappBody: waBody,
    whatsappReferenceText: referenceText
  };
}

export function validateCommunicationQuality(job, emailDraft, waDraft, isDuplicate = false) {
  const errors = [];
  if (!job.job_role || job.job_role.length < 3) errors.push("Missing valid job title");
  if (!job.company_name || job.company_name.length < 2) errors.push("Missing company name");
  if (isDuplicate) errors.push("Duplicate job detected");
  if (/\[[A-Za-z0-9 _-]{2,30}\]/.test(`${emailDraft?.emailBody || ""} ${waDraft?.whatsappBody || ""}`)) {
    errors.push("Unresolved placeholder brackets detected");
  }
  if (!job.advertisement_reference) errors.push("Missing original advertisement reference");
  if (job.hr_email && emailDraft && !emailDraft.subject) errors.push("Missing email subject");
  return {
    isValid: errors.length === 0,
    validation_status: errors.length === 0 ? "Valid" : "Failed",
    validation_errors: errors.join("; ")
  };
}

export function parseWhatsAppChatExport(rawText = "", defaultGroupName = "WhatsApp Export Group") {
  const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
  const messages = [];
  // Android: 12/12/2026, 10:30 am - Sender: Message  OR  12/12/26, 14:30 - Sender: Message
  // iOS: [12/12/2026, 10:30:00 AM] Sender: Message
  const androidRe = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s+(\d{1,2}:\d{2}(?:\s*[ap]m)?)\s*-\s*([^:]+?):\s*(.*)$/i;
  const iosRe = /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}),\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)\]\s*([^:]+?):\s*(.*)$/i;

  let current = null;
  for (const line of lines) {
    const m = line.match(androidRe) || line.match(iosRe);
    if (m) {
      if (current) messages.push(current);
      const parts = m[1].split("/");
      const yr = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
      const isoDate = `${yr}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
      const body = m[4].trim();
      const hasAttachment = /<media omitted>|\(file attached\)|\.pdf|\.jpg|\.jpeg|\.png|\.docx/i.test(body);
      current = {
        message_id: `wa_exp_${simpleHash(`${isoDate}_${m[2]}_${m[3]}_${body.slice(0, 40)}`)}`,
        group_name: defaultGroupName,
        message_date: isoDate,
        message_time: m[2].trim(),
        sender_name: m[3].trim(),
        sender_number: "",
        message_type: hasAttachment ? "Image" : "Text",
        original_message: body,
        original_caption: "",
        is_forwarded: /forwarded/i.test(body) ? 1 : 0
      };
    } else if (current && line.trim()) {
      current.original_message += `\n${line}`;
    }
  }
  if (current) messages.push(current);
  return messages;
}

export { CANDIDATE_PROFILE, AVAILABLE_RESUMES, evaluateEligibilityAndAts, normalizeUrl, isNoReplyEmail, sanitizeUntrustedText, simpleHash };
