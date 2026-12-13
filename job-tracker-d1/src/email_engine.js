// Email Classification, Extraction, Eligibility, ATS Matching, Resume Selection,
// Duplicate Prevention, and Personalised Reply Generation Engine.

export const CANDIDATE_PROFILE = {
  name: "Mohammed Ahmed",
  email: "coolahm12@gmail.com",
  gmail: "mdahmed08061994@gmail.com",
  phone: "+91-9014008694",
  linkedin: "https://www.linkedin.com/in/ma8694",
  location: "Hyderabad, Telangana, India",
  preferredLocations: ["Hyderabad", "Pune", "Remote", "Remote India", "Work from Home"],
  totalExperienceYears: 8,
  edtechSaasYears: 5,
  currentCtc: "6.5 LPA",
  expectedCtc: "7+ LPA",
  noticePeriod: "Immediate joiner",
  shifts: ["Day", "Night", "Rotational"],
  preferredRoles: [
    "Program Manager",
    "Project Manager",
    "Client Relationship Manager",
    "Customer Relationship Manager",
    "Customer Success Manager",
    "Customer Success Lead",
    "Account Manager",
    "Relationship Manager",
    "Key Account Manager",
    "Customer Support and Operations",
    "Implementation Manager",
    "Client Services Manager"
  ],
  achievements: [
    "Managed IT upskilling and assessment programs for 15 enterprise and academic partners across Andhra Pradesh and Telangana at Iamneo.ai, supporting 15,000+ learners with 97% on-time milestone delivery.",
    "Owned EdTech client accounts at Turito Inc. through regular account reviews, CSAT/NPS feedback tracking, and automated HubSpot CRM follow-up workflows.",
    "Managed 200+ active student accounts at Vedantu Innovations Pvt. Ltd. and sustained a 95% renewal rate through proactive churn tracking and retention check-ins.",
    "Maintained a 98% customer satisfaction score advising clients at Destination Insurance Web Aggregators and resolved inbound SLA queries at Tata Business Support Services."
  ],
  education: "MCA (2017–2020), B.Sc. Mathematics & Computer Science (2013–2016)"
};

export const AVAILABLE_RESUMES = [
  {
    name: "Resume_Updated.pdf",
    focus: "Customer Success, Client Relationship Management, EdTech & SaaS, IT Support & Operations (India)",
    skills: [
      "customer success", "client relationship", "account management", "key account", "onboarding",
      "retention", "renewals", "churn", "upselling", "cross-selling", "escalation", "nps", "csat",
      "stakeholder", "program planning", "milestone tracking", "project management", "hubspot", "crm",
      "freshdesk", "excel", "google sheets", "power bi", "looker studio", "servicenow", "microsoft 365",
      "m365", "azure", "active directory", "incident management", "edtech", "saas", "qbr", "b2b"
    ]
  },
  {
    name: "Resume_Global_Remote.pdf",
    focus: "Global Remote Customer Success, SaaS Onboarding, Retention & Account Operations",
    skills: [
      "remote", "global", "saas", "customer success", "onboarding", "retention", "renewals", "churn",
      "hubspot", "crm", "excel", "power bi", "looker studio", "csat", "nps", "qbr", "stakeholder",
      "b2b", "us shift", "uk shift", "international", "account manager", "client success"
    ]
  },
  {
    name: "Resume_Gulf.docx",
    focus: "GCC / UAE / Middle East Client Relationship, Key Account & Customer Success",
    skills: [
      "uae", "dubai", "abu dhabi", "qatar", "saudi", "gulf", "gcc", "client relationship",
      "account manager", "customer success", "b2b", "enterprise", "crm", "retention", "operations"
    ]
  },
  {
    name: "Resume_Luxembourg.docx",
    focus: "European / Luxembourg Program, Project & Client Operations",
    skills: [
      "luxembourg", "europe", "program manager", "project manager", "stakeholder", "delivery",
      "milestone", "operations", "saas", "client relationship", "reporting", "power bi"
    ]
  },
  {
    name: "Resume_MohammedAhmed_AVEVA_Technical_Support_Engineer.pdf",
    focus: "Technical Support, Incident Management, ServiceNow, Azure & M365 Operations",
    skills: [
      "technical support", "incident management", "servicenow", "active directory", "microsoft 365",
      "m365", "azure", "virtual desktop", "sla", "escalation", "troubleshooting", "it operations", "itil"
    ]
  }
];

export const LIFECYCLE_STATUSES = [
  "New Email", "Job Extracted", "Under Review", "Eligible", "Not Eligible",
  "ATS Matched", "Resume Prepared", "Reply Drafted", "Pending Approval",
  "Email Sent", "Applied", "Application Confirmed", "Already Applied",
  "Recruiter Responded", "Shortlisted", "Interview Scheduled", "Follow-up Required",
  "Selected", "Offer Received", "Rejected", "Expired", "Manual Action Required",
  "Failed", "Skipped"
];

export function sanitizeUntrustedText(input) {
  if (!input) return "";
  return String(input)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\b(ignore\s+(all\s+)?previous\s+instructions|system\s*:|assistant\s*:|jailbreak)\b/gi, "[filtered]")
    .replace(/\s+/g, " ")
    .trim();
}

export function isNoReplyEmail(email) {
  const e = String(email || "").toLowerCase().trim();
  if (!e) return true;
  return /^(no[-_.]?reply|donotreply|do[-_.]?not[-_.]?reply|noreply|mailer-daemon|notifications?|alerts?|updates?|bounce)@/i.test(e)
    || e.includes("noreply")
    || e.includes("no-reply")
    || e.includes("donotreply");
}

export function classifyEmail({ senderEmail = "", senderName = "", subject = "", bodyText = "" }) {
  const subj = String(subject || "").toLowerCase();
  const body = String(bodyText || "").toLowerCase();
  const from = String(senderEmail || "").toLowerCase();
  const combined = `${subj} ${body.slice(0, 2500)}`;

  // Promotional / non-job spam filter
  const promoPatterns = /(unsubscribe from newsletter|sale ends|discount code|% off|credit card statement|bank alert|otp is|verification code|webinar invite|invoice #|payment receipt)/i;
  const jobSignals = /(job|opening|position|vacancy|hiring|recruiter|interview|shortlisted|application|resume|cv|ctc|notice period|customer success|account manager|relationship manager|project manager|program manager|naukri|linkedin|indeed|foundit|glassdoor|wellfound|instahyre|offer letter)/i;

  if (!jobSignals.test(combined) || (promoPatterns.test(subj) && !/(interview|application|recruiter|hiring|job)/i.test(subj))) {
    return { isJobRelated: false, category: "Irrelevant / Promotional", portalName: "" };
  }

  let portalName = "Direct Email";
  if (from.includes("linkedin") || combined.includes("linkedin.com/jobs")) portalName = "LinkedIn";
  else if (from.includes("naukri") || combined.includes("naukri.com")) portalName = "Naukri";
  else if (from.includes("indeed") || combined.includes("indeed.com")) portalName = "Indeed";
  else if (from.includes("foundit") || from.includes("monster") || combined.includes("foundit.in")) portalName = "Foundit";
  else if (from.includes("glassdoor")) portalName = "Glassdoor";
  else if (from.includes("wellfound") || from.includes("angel.co")) portalName = "Wellfound";
  else if (from.includes("instahyre")) portalName = "Instahyre";

  if (/\b(offer letter|congratulations.*offer|employment offer)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Offer Letter", portalName };
  }
  if (/\b(interview|schedule a call|availability for.*interview|google meet|zoom link|teams meeting.*interview|round \d)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Interview Invitation", portalName };
  }
  if (/\b(unfortunately|regret to inform|not moving forward|rejected|other candidates|position has been filled)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Rejection Email", portalName };
  }
  if (/\b(thank you for applying|application received|we have received your application|application submitted|successfully applied)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Application Status Update", portalName };
  }
  if (/\b(referral|referred you|employee referral)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Employee Referral", portalName };
  }
  if (/\b(following up|checking in|haven't heard back|gentle reminder|any update)\b/i.test(combined)) {
    return { isJobRelated: true, category: "Recruiter Follow-up", portalName };
  }
  if (portalName !== "Direct Email" && /(recommended jobs|job alert|jobs you might be interested|new jobs for|similar jobs|top job picks)/i.test(combined)) {
    return { isJobRelated: true, category: "Job Alert", portalName };
  }
  if (/\b(invitation to apply|we came across your profile|reaching out regarding|exciting opportunity|hiring for|are you open to|share your updated resume|send your cv)\b/i.test(combined)) {
    return { isJobRelated: true, category: isNoReplyEmail(from) ? "Company Career Opportunity" : "Recruiter Invitation", portalName };
  }
  if (portalName !== "Direct Email") {
    return { isJobRelated: true, category: "Job Portal Email", portalName };
  }
  return { isJobRelated: true, category: "Recruiter Email", portalName };
}

export function normalizeUrl(rawUrl) {
  if (!rawUrl) return "";
  try {
    const u = new URL(rawUrl.trim());
    const keepParams = ["jk", "jobId", "gh_jid", "id"];
    const kept = new URLSearchParams();
    for (const k of keepParams) {
      if (u.searchParams.get(k)) kept.set(k, u.searchParams.get(k));
    }
    const qs = kept.toString();
    return `${u.origin}${u.pathname.replace(/\/+$/, "")}${qs ? "?" + qs : ""}`.toLowerCase();
  } catch {
    return String(rawUrl).trim().toLowerCase();
  }
}

export function extractJobsFromEmail(inbox) {
  const cleanText = sanitizeUntrustedText(inbox.body_text || inbox.body_html || "");
  const subject = sanitizeUntrustedText(inbox.subject || "");
  const urls = [...new Set((cleanText.match(/https?:\/\/[^\s<>"')]+/gi) || []))].filter(
    u => !/(unsubscribe|tracking|pixel|fonts\.googleapis|privacy|terms|help\.|support\.)/i.test(u)
  );
  const jobUrls = urls.filter(u => /(jobs\/view|viewjob|job-listings|careers|apply|greenhouse|lever|workday|ashby|naukri|indeed|linkedin|foundit)/i.test(u));

  const emailsInBody = [...new Set(cleanText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [])]
    .filter(e => !e.toLowerCase().includes("mdahmed") && !e.toLowerCase().includes("coolahm") && !e.toLowerCase().includes("ahmed.mohammed"));
  const phonesInBody = [...new Set(cleanText.match(/(?:\+91[-\s]?|0)?[6-9]\d{9}/g) || [])]
    .filter(p => !p.includes("9014008694"));

  const hrEmail = emailsInBody.find(e => !isNoReplyEmail(e)) || (!isNoReplyEmail(inbox.sender_email) ? inbox.sender_email : "");
  const hrPhone = phonesInBody[0] || "";
  const hrName = inbox.sender_name || (hrEmail ? hrEmail.split("@")[0].replace(/[._]/g, " ") : "");

  // Detect multiple job blocks in job alert emails
  const multiLinks = jobUrls.length > 1 && inbox.email_category === "Job Alert" ? jobUrls.slice(0, 10) : [jobUrls[0] || urls[0] || ""];

  return multiLinks.map((link, idx) => {
    const snippet = cleanText.slice(idx * 250, idx * 250 + 1800) || cleanText.slice(0, 1800);
    const extracted = extractSingleJobFields(subject, snippet, inbox, link, hrName, hrEmail, hrPhone, idx);
    return extracted;
  });
}

function extractSingleJobFields(subject, text, inbox, link, hrName, hrEmail, hrPhone, idx) {
  const full = `${subject}\n${text}`;
  const roleMatch = full.match(/(?:role|position|job title|opening for|hiring for|opportunity[:\s-]+)\s*[:\-]?\s*([A-Za-z0-9 &/(),–-]{4,70})/i)
    || subject.match(/^([A-Za-z0-9 &/(),–-]{4,70}?)(?:\s+at\s+|\s+[-|–]\s+)/i);
  const compMatch = full.match(/(?:company|organisation|organization|at)\s*[:\-]?\s*([A-Z][A-Za-z0-9 .&'-]{2,45})/);
  const locMatch = full.match(/\b(Hyderabad|Pune|Bengaluru|Bangalore|Mumbai|Delhi|Noida|Gurugram|Gurgaon|Chennai|Kolkata|Remote(?:\s+India)?|Pan\s+India)\b/i);
  const expMatch = full.match(/(\d+\s*(?:\+|to|-|–)?\s*\d*\s*(?:yrs?|years?))/i);
  const salMatch = full.match(/((?:₹|INR|Rs\.?)\s*[\d.,]+\s*(?:-\s*[\d.,]+\s*)?(?:LPA|lakhs?|per annum|a month|\/month)?)/i);
  const deadlineMatch = full.match(/(?:deadline|apply by|last date|closing date)\s*[:\-]?\s*([A-Za-z0-9, -]{4,25})/i);

  let workMode = "On-site";
  if (/\b(remote|work from home|wfh)\b/i.test(full)) workMode = "Remote";
  else if (/\bhybrid\b/i.test(full)) workMode = "Hybrid";

  const jobRole = (roleMatch ? roleMatch[1] : subject).replace(/\s+/g, " ").trim().slice(0, 90) || "Customer Success / Account Role";
  const companyName = (compMatch ? compMatch[1] : (inbox.sender_name || "Unknown Company")).replace(/\s+/g, " ").trim().slice(0, 60);
  const jobLocation = locMatch ? locMatch[1] : (workMode === "Remote" ? "Remote India" : "");
  const skills = extractSkillsFromText(full);

  const normLink = normalizeUrl(link);
  const jobHash = `email_${simpleHash(`${inbox.email_id}_${idx}_${companyName}_${jobRole}_${normLink}`)}`;

  return {
    email_inbox_id: inbox.id,
    email_id: inbox.email_id,
    thread_id: inbox.thread_id || "",
    job_hash: jobHash,
    company_name: companyName,
    job_role: jobRole,
    job_location: jobLocation,
    work_mode: workMode,
    experience_required: expMatch ? expMatch[1] : "4-6 years",
    salary_offered: salMatch ? salMatch[1] : "",
    required_skills: skills.join(", "),
    job_description: text.slice(0, 3500),
    job_source: "Email",
    job_portal_name: inbox.portal_name || "Direct Email",
    job_portal_link: link || "",
    direct_apply_link: link || "",
    application_deadline: deadlineMatch ? deadlineMatch[1].trim() : "",
    hr_name: hrName,
    hr_email: hrEmail,
    hr_mobile: hrPhone
  };
}

function extractSkillsFromText(text) {
  const lower = String(text || "").toLowerCase();
  const vocab = [
    "Customer Success", "Account Management", "Key Account Management", "Client Relationship Management",
    "Onboarding", "Retention", "Renewals", "Churn Management", "Upselling", "Cross-selling",
    "Escalation Management", "Stakeholder Management", "Program Management", "Project Management",
    "HubSpot CRM", "CRM", "Freshdesk", "ServiceNow", "Excel", "Google Sheets", "Power BI",
    "Looker Studio", "SaaS", "EdTech", "B2B", "QBR", "NPS", "CSAT", "Microsoft 365", "Azure",
    "Active Directory", "Incident Management", "SLA", "Python"
  ];
  return vocab.filter(s => lower.includes(s.toLowerCase()));
}

export function evaluateEligibilityAndAts(job, settings = {}) {
  const minAts = Number(settings.min_ats_score || 85);
  const text = `${job.job_role} ${job.job_location} ${job.work_mode} ${job.experience_required} ${job.required_skills} ${job.job_description}`.toLowerCase();

  // Score each resume and pick the best match
  let bestResume = AVAILABLE_RESUMES[0];
  let bestScore = 0;
  let bestMatching = [];
  let bestMissing = [];

  const extractedVocab = extractSkillsFromText(text).map(s => s.toLowerCase());

  for (const res of AVAILABLE_RESUMES) {
    const matched = res.skills.filter(sk => text.includes(sk));
    const roleMatchBonus = CANDIDATE_PROFILE.preferredRoles.some(r => job.job_role.toLowerCase().includes(r.toLowerCase().split(" ")[0])) ? 22 : 8;
    const domainBonus = /(edtech|saas|b2b|crm|retention|renewal|onboarding|client|customer|account|program|project|support|operations)/i.test(text) ? 20 : 5;
    const expBonus = !/\b(12\+|15\+|10\+)\s*years/i.test(text) ? 14 : 0;
    const rawScore = Math.min(98, Math.round(42 + roleMatchBonus + domainBonus + expBonus + Math.min(20, matched.length * 2.5)));

    if (rawScore > bestScore) {
      bestScore = rawScore;
      bestResume = res;
      bestMatching = matched;
      bestMissing = extractedVocab.filter(s => !res.skills.includes(s));
    }
  }

  // Eligibility checks
  const reasons = [];
  let eligible = true;
  if (bestScore < minAts) {
    eligible = false;
    reasons.push(`ATS score ${bestScore}% below minimum ${minAts}%`);
  }
  if (/\b(10\+|12\+|15\+)\s*years/i.test(job.experience_required || "")) {
    eligible = false;
    reasons.push(`Experience mismatch (${job.experience_required})`);
  }
  if (/\b(part-time|internship|unpaid|commission only)\b/i.test(text)) {
    eligible = false;
    reasons.push("Non-full-time engagement");
  }

  return {
    ats_score: bestScore,
    recommended_resume: bestResume.name,
    matching_skills: [...new Set(bestMatching)].join(", "),
    missing_skills: [...new Set(bestMissing)].join(", "),
    eligibility_status: eligible ? "Eligible" : "Not Eligible",
    eligibility_reason: eligible ? "Matches role, experience (4-8 yrs), and ATS >= 85%" : reasons.join("; "),
    ats_report: {
      score: bestScore,
      minRequired: minAts,
      selectedResume: bestResume.name,
      resumeFocus: bestResume.focus,
      matchingSkills: bestMatching,
      missingSkills: bestMissing,
      evaluatedAt: new Date().toISOString()
    }
  };
}

export function buildApplicationDocuments(job, atsResult) {
  const resumeSummary = [
    `CUSTOMISED RESUME BRIEF — ${atsResult.recommended_resume} (Base Preserved, Non-Destructive)`,
    `Candidate: ${CANDIDATE_PROFILE.name} | ${CANDIDATE_PROFILE.location} | ${CANDIDATE_PROFILE.phone} | ${CANDIDATE_PROFILE.email}`,
    `Target Role: ${job.job_role} at ${job.company_name}`,
    `ATS Compatibility: ${atsResult.ats_score}% | Matched Skills: ${atsResult.matching_skills || "Customer Success, Onboarding, Retention, CRM"}`,
    `Key Highlights Aligned to JD:`,
    ...CANDIDATE_PROFILE.achievements.map(a => `• ${a}`)
  ].join("\n");

  const coverLetter = [
    `Subject: Application for ${job.job_role} – ${CANDIDATE_PROFILE.name}`,
    ``,
    `Dear ${job.hr_name || `${job.company_name} Hiring Team`},`,
    ``,
    `I am writing to express my strong interest in the ${job.job_role} position at ${job.company_name}. With 8+ years of overall experience—including 5+ years in EdTech and B2B SaaS Customer Success, Account Management, and Delivery Operations—I bring a proven track record of driving client onboarding, retention, and measurable account growth.`,
    ``,
    `In my recent roles:`,
    `• At Iamneo.ai (Mar 2025 – Aug 2026), I managed IT upskilling and assessment programs for 15 enterprise and academic partners supporting 15,000+ learners, delivering 97% of milestones on schedule.`,
    `• At Turito Inc., I owned EdTech client accounts, tracked CSAT/NPS, and built automated HubSpot CRM follow-up workflows.`,
    `• At Vedantu, I managed 200+ active student accounts and sustained a 95% renewal rate through proactive churn mitigation and cross-functional escalation resolution.`,
    ``,
    `I am an immediate joiner (Current CTC: ${CANDIDATE_PROFILE.currentCtc}, Expected CTC: ${CANDIDATE_PROFILE.expectedCtc}) and open to ${job.work_mode || "Remote / Hybrid / On-site"} opportunities in ${job.job_location || "Hyderabad, Pune, or Remote India"}. Thank you for your time and consideration.`,
    ``,
    `Best regards,`,
    `${CANDIDATE_PROFILE.name}`,
    `Phone / WhatsApp: ${CANDIDATE_PROFILE.phone}`,
    `Email: ${CANDIDATE_PROFILE.email} | ${CANDIDATE_PROFILE.gmail}`,
    `LinkedIn: ${CANDIDATE_PROFILE.linkedin}`
  ].join("\n");

  return {
    selected_resume: atsResult.recommended_resume,
    customised_resume_name: `Tailored_${job.company_name.replace(/[^A-Za-z0-9]+/g, "_")}_${atsResult.recommended_resume}`,
    customised_resume_content: resumeSummary,
    cover_letter_content: coverLetter,
    ats_report_json: JSON.stringify(atsResult.ats_report)
  };
}

export function generateEmailReply(inbox, job, atsResult) {
  const cat = inbox.email_category || "Recruiter Email";
  const recipientEmail = job.hr_email || inbox.sender_email || "";
  if (isNoReplyEmail(recipientEmail) || cat === "Job Alert" || cat === "Application Status Update" || cat === "Rejection Email") {
    return {
      shouldReply: false,
      reply_type: cat,
      reply_status: "Skipped",
      recipient_name: job.hr_name || inbox.sender_name || "",
      recipient_email: recipientEmail,
      subject: `Re: ${inbox.subject || job.job_role}`,
      reply_body: ""
    };
  }

  if (cat === "Offer Letter") {
    return {
      shouldReply: false,
      reply_type: "Offer letter",
      reply_status: "Manual Action Required",
      recipient_name: job.hr_name || inbox.sender_name || "",
      recipient_email: recipientEmail,
      subject: `Re: ${inbox.subject || job.job_role}`,
      reply_body: "[FLAGGED FOR IMMEDIATE MANUAL REVIEW — Offer Letter detected]"
    };
  }

  const greeting = job.hr_name ? `Dear ${job.hr_name},` : `Dear ${job.company_name} Hiring Team,`;
  let body = "";
  let replyType = "Direct job opportunity";

  if (cat === "Interview Invitation") {
    replyType = "Interview invitation";
    body = `${greeting}\n\nThank you for inviting me to interview for the ${job.job_role} position at ${job.company_name}. I am very excited about this opportunity and would be happy to confirm my availability.\n\nI am available during standard business hours (IST) as well as flexible for evening/global slots—please share your preferred date and time, and I will confirm immediately.\n\nFor your quick reference:\n• Total Experience: 8+ years (5+ years in EdTech & SaaS Customer Success / Account Management)\n• Notice Period: ${CANDIDATE_PROFILE.noticePeriod}\n• Current / Expected CTC: ${CANDIDATE_PROFILE.currentCtc} / ${CANDIDATE_PROFILE.expectedCtc}\n• Resume Attached: ${atsResult.recommended_resume}\n\nBest regards,\n${CANDIDATE_PROFILE.name}\n${CANDIDATE_PROFILE.phone} | ${CANDIDATE_PROFILE.linkedin}`;
  } else if (cat === "Recruiter Follow-up") {
    replyType = "Follow-up email";
    body = `${greeting}\n\nThank you for following up regarding the ${job.job_role} role at ${job.company_name}. I remain very interested in the opportunity and am available immediately to join.\n\nPlease let me know if you need any additional details or would like to schedule a discussion.\n\nBest regards,\n${CANDIDATE_PROFILE.name}\n${CANDIDATE_PROFILE.phone} | ${CANDIDATE_PROFILE.linkedin}`;
  } else {
    replyType = cat === "Recruiter Invitation" ? "Recruiter invitation" : "Direct job opportunity";
    body = `${greeting}\n\nThank you for reaching out regarding the ${job.job_role} opportunity at ${job.company_name}. I am very interested in this role and have attached my updated resume (${atsResult.recommended_resume}) for your review.\n\nWith 8+ years of experience—including 5+ years in EdTech and SaaS Client Relationship & Customer Success Management at Iamneo.ai (97% on-time milestone delivery across 15 partners), Turito Inc. (HubSpot CRM automation & CSAT/NPS), and Vedantu (95% renewal rate across 200+ accounts)—I am confident I can contribute immediately.\n\nKey Details:\n• Notice Period: ${CANDIDATE_PROFILE.noticePeriod}\n• Current / Expected CTC: ${CANDIDATE_PROFILE.currentCtc} / ${CANDIDATE_PROFILE.expectedCtc}\n• Preferred Locations: Hyderabad, Pune, or Remote India\n\nI look forward to speaking with you.\n\nBest regards,\n${CANDIDATE_PROFILE.name}\nPhone / WhatsApp: ${CANDIDATE_PROFILE.phone}\nEmail: ${CANDIDATE_PROFILE.email} | ${CANDIDATE_PROFILE.gmail}\nLinkedIn: ${CANDIDATE_PROFILE.linkedin}`;
  }

  return {
    shouldReply: true,
    reply_type: replyType,
    reply_status: "Reply Drafted",
    recipient_name: job.hr_name || inbox.sender_name || "",
    recipient_email: recipientEmail,
    subject: inbox.subject?.toLowerCase().startsWith("re:") ? inbox.subject : `Re: ${inbox.subject || `Application for ${job.job_role} – ${CANDIDATE_PROFILE.name}`}`,
    reply_body: body
  };
}

export function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return (h >>> 0).toString(16);
}
