import assert from "node:assert/strict";
import worker from "./src/index.js";
import {
  parseWhatsAppCommand, classifyWhatsAppMessage, extractWhatsAppJobs,
  selectAchievementsForRole, buildWhatsAppReference, generateDynamicEmailAndWhatsApp,
  validateCommunicationQuality, parseWhatsAppChatExport, evaluateEligibilityAndAts
} from "./src/whatsapp_engine.js";

const fixedNow = new Date("2026-12-14T04:00:00Z");

// 1. Trigger Commands
const askCmd = parseWhatsAppCommand("Apply WhatsApp Jobs", fixedNow);
assert.equal(askCmd.needsDateRange, true);
assert.equal(askCmd.action, "ask_date_range");

const todayCmd = parseWhatsAppCommand("Apply WhatsApp Jobs Today", fixedNow);
assert.equal(todayCmd.dateFrom, "2026-12-14");
assert.equal(todayCmd.dateTo, "2026-12-14");

const rangeCmd = parseWhatsAppCommand("Apply WhatsApp Jobs 10 Dec to 14 Dec 2026", fixedNow);
assert.equal(rangeCmd.dateFrom, "2026-12-10");
assert.equal(rangeCmd.dateTo, "2026-12-14");

const grpCmd = parseWhatsAppCommand("Apply WhatsApp Jobs from Hyderabad CS Group Last 7 Days", fixedNow);
assert.equal(grpCmd.groupFilter, "Hyderabad CS Group");
assert.equal(grpCmd.dateFrom, "2026-12-08");

assert.equal(parseWhatsAppCommand("Stop WhatsApp Jobs").action, "stop");
assert.equal(parseWhatsAppCommand("Resume WhatsApp Jobs").action, "resume");
assert.equal(parseWhatsAppCommand("Scan WhatsApp Jobs Only Today").scanOnly, true);

// 2. Multilingual & Suspicious Classification
assert.equal(classifyWhatsAppMessage({ text: "Urgent hiring Customer Success Manager in Hyderabad" }).category, "Urgent Hiring");
assert.equal(classifyWhatsAppMessage({ text: "Naukri bharti turant join Customer Support" }).isJobRelated, true);
assert.equal(classifyWhatsAppMessage({ text: "Udyoga avakasham Customer Success Manager kavali" }).isJobRelated, true);
assert.equal(classifyWhatsAppMessage({ text: "Hiring CSM pay registration fee Rs 500 refundable deposit" }).category, "Suspicious Recruitment");
assert.equal(classifyWhatsAppMessage({ text: "Good morning everyone, happy Sunday!" }).isJobRelated, false);

// 3. Multi-vacancy & OCR Extraction + Dynamic Email/WA Generation
const msg = {
  message_id: "wa_test_1",
  group_name: "Hyderabad Tech & CS Jobs",
  message_date: "2026-12-14",
  message_time: "10:15",
  sender_name: "Group Forwarder",
  is_forwarded: true,
  message_type: "Poster",
  original_message: "Forwarded hiring poster",
  original_caption: "Apply soon!"
};
const ocrData = {
  file_name: "poster_abc.png",
  ocr_confidence: 94,
  ocr_text: "Hiring Customer Success Manager at ABC Technologies in Hyderabad. Exp 4-6 yrs. Salary 7 LPA. Job Ref: CSM-HYD-1025. Immediate joiners preferred. Mention CSM-HYD-1025 in subject. Email hr@abctech.in or WhatsApp 9876543210."
};

const { jobs } = extractWhatsAppJobs(msg, ocrData);
assert.equal(jobs.length, 1);
assert.equal(jobs[0].job_reference_id, "CSM-HYD-1025");
assert.equal(jobs[0].hr_email, "hr@abctech.in");
assert.equal(jobs[0].whatsapp_number, "9876543210");
assert.equal(jobs[0].application_method, "Email & WhatsApp");
assert.ok(jobs[0].advertisement_reference.includes("CSM-HYD-1025"));

const ats = evaluateEligibilityAndAts(jobs[0], { min_ats_score: 85 });
assert.ok(ats.ats_score >= 85);

const comms = generateDynamicEmailAndWhatsApp(jobs[0], ats, jobs[0].instructions, false);
assert.ok(comms.subject.includes("CSM-HYD-1025"));
assert.ok(comms.emailBody.includes("97% customer satisfaction") || comms.emailBody.includes("95% renewal"));
assert.ok(comms.whatsappBody.includes("CSM-HYD-1025"));
assert.ok(comms.resumeName.startsWith("Mohammed_Ahmed_"));

const q = validateCommunicationQuality(jobs[0], comms, comms, false);
assert.equal(q.isValid, true);

// 4. Achievement Role Selection
assert.ok(selectAchievementsForRole("Program Manager").includes("20% faster"));
assert.ok(selectAchievementsForRole("Relationship Manager").includes("2.2 crore"));

// 5. Chat Export Parser
const parsedChat = parseWhatsAppChatExport("12/12/2026, 10:30 am - Recruiter: Hiring Customer Success Manager in Pune\n13/12/2026, 11:00 am - Friend: Lunch?", "Pune Jobs");
assert.equal(parsedChat.length, 2);
assert.equal(parsedChat[0].message_date, "2026-12-12");

// 6. Worker HTML Smoke Test
const htmlRes = await worker.fetch(new Request("https://resune-analiyes.jobs-4b5.workers.dev/"), { DB: null });
assert.equal(htmlRes.status, 200);
const html = await htmlRes.text();
assert.ok(html.includes("WhatsApp Jobs Apply"), "Tab 'WhatsApp Jobs Apply' must be present");
assert.ok(html.includes("Emails Job data"), "Existing 'Emails Job data' tab preserved");
assert.ok(html.includes("Analytics Dashboard"), "Existing 'Analytics Dashboard' tab preserved");

console.log("ALL WHATSAPP MODULE UNIT & WORKER UI TESTS PASSED!");
