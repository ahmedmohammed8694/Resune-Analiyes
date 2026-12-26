import { handleEmailRoutes, runScheduledEmailSync } from "./email_routes.js";
import { EMAIL_TAB_HTML, EMAIL_TAB_SCRIPT } from "./email_ui.js";
import { handleWhatsAppRoutes } from "./whatsapp_routes.js";
import { WHATSAPP_TAB_HTML, WHATSAPP_TAB_SCRIPT } from "./whatsapp_ui.js";

export default {
  async scheduled(event, env, ctx) {
    const runType = event.cron === "30 2 * * *" ? "Daily 8AM IST" : "Scheduled 30m";
    ctx.waitUntil(runScheduledEmailSync(env, runType));
  },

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
      if (path.startsWith("/api/email/")) {
        const res = await handleEmailRoutes(request, env, url);
        if (res) return res;
      }

      if (path.startsWith("/api/whatsapp")) {
        const res = await handleWhatsAppRoutes(request, env, url);
        if (res) return res;
      }

      if (path === "/api/applications" && request.method === "GET") {
        const { where, params } = buildFilters(url.searchParams);
        const sql = `SELECT * FROM applications ${where} ORDER BY application_date DESC, id DESC`;
        const { results } = await env.DB.prepare(sql).bind(...params).all();
        const enriched = results.map(enrichRow);
        return json({ ok: true, count: enriched.length, data: enriched });
      }

      if (path === "/api/applications" && request.method === "POST") {
        const body = await request.json();
        const hash = body.job_id_hash || `manual_${Date.now()}`;
        const derivedCountry = (body.country || "").trim() || inferCountry(body);
        const stmt = `INSERT INTO applications (
          job_id_hash, application_date, platform, job_title, company_name, location, job_url,
          full_jd_summary, initial_ats_score, final_ats_score, resume_version_used, application_method,
          status, form_questions_answers, recruiter_name, recruiter_email, email_sent_status,
          recruiter_phone, whatsapp_sent_status, notes, portal_category,
          batch_order, screening_qa_logs, country, application_data, date_checked, update_source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          batch_order=excluded.batch_order,
          screening_qa_logs=excluded.screening_qa_logs,
          country=excluded.country,
          application_data=excluded.application_data,
          date_checked=CASE WHEN excluded.date_checked != '' THEN excluded.date_checked ELSE applications.date_checked END,
          update_source=CASE WHEN excluded.update_source != '' THEN excluded.update_source ELSE applications.update_source END,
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
          body.portal_category || "Indian Job",
          Number(body.batch_order || 0),
          body.screening_qa_logs || "",
          derivedCountry,
          body.application_data || "",
          body.date_checked || "",
          body.update_source || body.source || ""
        ).run();
        return json({ ok: true, id: res.meta?.last_row_id, job_id_hash: hash }, 201);
      }

      if (path.startsWith("/api/applications/") && request.method === "PUT") {
        const id = Number(path.split("/").pop());
        if (!id) return json({ ok: false, error: "Invalid ID" }, 400);
        const body = await request.json();
        const fields = [
          "job_id_hash", "application_date", "platform", "job_title", "company_name", "location", "job_url",
          "full_jd_summary", "initial_ats_score", "final_ats_score", "resume_version_used",
          "application_method", "status", "form_questions_answers", "recruiter_name",
          "recruiter_email", "email_sent_status", "recruiter_phone", "whatsapp_sent_status",
          "notes", "portal_category", "batch_order", "screening_qa_logs", "country", "application_data",
          "date_checked", "update_source"
        ];
        const sets = [];
        const vals = [];
        for (const f of fields) {
          if (body[f] !== undefined) {
            sets.push(`${f} = ?`);
            if (f.includes("ats_score") || f === "batch_order") {
              vals.push(Number(body[f] || 0));
            } else {
              vals.push(body[f]);
            }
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
        const rows = results.map(enrichRow);
        const total = rows.length;
        const indian = rows.filter(r => r.portal_category === "Indian Job").length;
        const international = rows.filter(r => r.portal_category === "International Job").length;
        const avgInit = total ? rows.reduce((s, r) => s + Number(r.initial_ats_score || 0), 0) / total : 0;
        const avgFinal = total ? rows.reduce((s, r) => s + Number(r.final_ats_score || 0), 0) / total : 0;

        const totalResumes = rows.filter(r => (r.resume_version_used || "").trim() !== "").length;
        const globalResumes = rows.filter(r => /global/i.test(r.resume_version_used || "")).length;
        const tailoredResumes = rows.filter(r => {
          const rv = (r.resume_version_used || "").trim();
          return rv !== "" && !/global/i.test(rv);
        }).length;

        const emailsSent = rows.filter(r => isSent(r.email_sent_status)).length;
        const whatsappSent = rows.filter(r => isSent(r.whatsapp_sent_status)).length;
        const totalOutreachSent = emailsSent + whatsappSent;

        const byPlatform = countBy(rows, "platform");
        const byStatus = countBy(rows, "status");
        const byMarket = countBy(rows, "portal_category");
        const byDate = countBy(rows, "application_date");
        const byLocation = countBy(rows, "location");
        const byCompany = countBy(rows, "company_name");
        const byCountry = countBy(rows, "country");
        const byResume = countBy(rows, "resume_version_used");

        const platformTable = buildPlatformTable(rows, total);
        const locationTable = buildSimpleTable(rows, "location", total);
        const countryTable = buildCountryTable(rows, total);
        const companyTable = buildCompanyTable(rows);
        const resumeTable = buildResumeTable(rows);

        // Multi-Channel BI Aggregation (Job Portals + Gmail + WhatsApp)
        let channels = {
          portalTotal: total,
          emailTotal: 0, emailEligible: 0, emailApplied: 0, emailPending: 0, emailAvgAts: 0,
          whatsappTotal: 0, whatsappEligible: 0, whatsappApplied: 0, whatsappEmailsSent: 0, whatsappMsgsSent: 0, whatsappAvgAts: 0
        };
        try {
          const eRow = await env.DB.prepare(
            `SELECT COUNT(*) total,
                    SUM(CASE WHEN eligibility_status = 'Eligible' THEN 1 ELSE 0 END) elig,
                    SUM(CASE WHEN status IN ('Applied','Email Sent','Application Confirmed') THEN 1 ELSE 0 END) applied,
                    SUM(CASE WHEN status = 'Pending Approval' THEN 1 ELSE 0 END) pending,
                    ROUND(AVG(ats_score), 1) avg_ats
             FROM email_jobs`
          ).first();
          if (eRow) {
            channels.emailTotal = eRow.total || 0;
            channels.emailEligible = eRow.elig || 0;
            channels.emailApplied = eRow.applied || 0;
            channels.emailPending = eRow.pending || 0;
            channels.emailAvgAts = Number(eRow.avg_ats || 0);
          }
        } catch { /* email_jobs may not exist in isolated test */ }
        try {
          const wRow = await env.DB.prepare(
            `SELECT COUNT(*) total,
                    SUM(CASE WHEN eligibility_status = 'Eligible' THEN 1 ELSE 0 END) elig,
                    SUM(CASE WHEN application_status IN ('Applied','Email Sent','WhatsApp Sent') THEN 1 ELSE 0 END) applied,
                    ROUND(AVG(ats_score), 1) avg_ats
             FROM whatsapp_jobs`
          ).first();
          const wEm = await env.DB.prepare(`SELECT COUNT(*) c FROM whatsapp_email_applications WHERE status = 'Sent'`).first();
          const wMs = await env.DB.prepare(`SELECT COUNT(*) c FROM whatsapp_sent_messages WHERE status = 'Sent'`).first();
          if (wRow) {
            channels.whatsappTotal = wRow.total || 0;
            channels.whatsappEligible = wRow.elig || 0;
            channels.whatsappApplied = wRow.applied || 0;
            channels.whatsappEmailsSent = wEm?.c || 0;
            channels.whatsappMsgsSent = wMs?.c || 0;
            channels.whatsappAvgAts = Number(wRow.avg_ats || 0);
          }
        } catch { /* whatsapp_jobs may not exist in isolated test */ }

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
            applied: byStatus["Applied"] || 0,
            totalResumes,
            tailoredResumes,
            globalResumes,
            emailsSent,
            whatsappSent,
            totalOutreachSent
          },
          channels,
          byPlatform,
          byStatus,
          byMarket,
          byDate,
          byLocation,
          byCompany,
          byCountry,
          byResume,
          platformTable,
          locationTable,
          countryTable,
          companyTable,
          resumeTable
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

function isSent(val) {
  const s = String(val || "").trim().toLowerCase();
  return s !== "" && s !== "no" && s !== "not sent" && s !== "pending" && s !== "none" && s !== "n/a" && s !== "-";
}

function inferCountry(r) {
  const loc = String(r.location || "").toLowerCase();
  const plat = String(r.platform || "").toLowerCase();
  if (plat.includes("malaysia") || plat.includes("hiredly") || loc.includes("malaysia") || loc.includes("kuala lumpur") || loc.includes("selangor") || loc.includes("penang")) return "Malaysia";
  if (plat.includes("thailand") || loc.includes("thailand") || loc.includes("bangkok")) return "Thailand";
  if (plat.includes("indonesia") || loc.includes("indonesia") || loc.includes("jakarta")) return "Indonesia";
  if (plat.includes("singapore") || loc.includes("singapore")) return "Singapore";
  if (loc.includes("dubai") || loc.includes("abu dhabi") || loc.includes("uae") || loc.includes("united arab emirates")) return "UAE";
  if (loc.includes("qatar") || loc.includes("doha")) return "Qatar";
  if (loc.includes("saudi") || loc.includes("riyadh")) return "Saudi Arabia";
  if (loc.includes("japan") || loc.includes("tokyo")) return "Japan";
  if (loc.includes("luxembourg")) return "Luxembourg";
  if (loc.includes("united kingdom") || loc.includes("london") || loc.includes("uk")) return "United Kingdom";
  if (loc.includes("united states") || loc.includes("usa")) return "United States";
  if (r.portal_category === "Indian Job" || loc.includes("hyderabad") || loc.includes("bengaluru") || loc.includes("bangalore") || loc.includes("mumbai") || loc.includes("pune") || loc.includes("delhi") || loc.includes("noida") || loc.includes("gurgaon") || loc.includes("gurugram") || loc.includes("chennai") || loc.includes("india")) return "India";
  if (loc.includes("remote")) return "Global / Remote";
  return "Other";
}

function enrichRow(r) {
  return {
    ...r,
    country: (r.country || "").trim() || inferCountry(r),
    batch_order: Number(r.batch_order || 0),
    screening_qa_logs: r.screening_qa_logs || "",
    application_data: r.application_data || "",
    date_checked: r.date_checked || "",
    update_source: r.update_source || ""
  };
}

function buildPlatformTable(rows, total) {
  const map = {};
  for (const r of rows) {
    const k = (r.platform || "Unknown").trim() || "Unknown";
    if (!map[k]) map[k] = { name: k, count: 0, initSum: 0, finalSum: 0, outreach: 0 };
    map[k].count++;
    map[k].initSum += Number(r.initial_ats_score || 0);
    map[k].finalSum += Number(r.final_ats_score || 0);
    if (isSent(r.email_sent_status)) map[k].outreach++;
    if (isSent(r.whatsapp_sent_status)) map[k].outreach++;
  }
  return Object.values(map).map(x => ({
    platform: x.name,
    count: x.count,
    share: total ? Number(((x.count / total) * 100).toFixed(1)) : 0,
    avgInit: Number((x.initSum / x.count).toFixed(1)),
    avgFinal: Number((x.finalSum / x.count).toFixed(1)),
    outreach: x.outreach
  })).sort((a, b) => b.count - a.count);
}

function buildSimpleTable(rows, key, total) {
  const counts = countBy(rows, key);
  return Object.entries(counts)
    .map(([name, count]) => ({
      name,
      count,
      share: total ? Number(((count / total) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.count - a.count);
}

function buildCountryTable(rows, total) {
  const map = {};
  for (const r of rows) {
    const k = (r.country || "Unknown").trim() || "Unknown";
    if (!map[k]) map[k] = { country: k, count: 0, markets: new Set() };
    map[k].count++;
    map[k].markets.add(r.portal_category || "Indian Job");
  }
  return Object.values(map).map(x => ({
    country: x.country,
    count: x.count,
    share: total ? Number(((x.count / total) * 100).toFixed(1)) : 0,
    market: Array.from(x.markets).join(", ")
  })).sort((a, b) => b.count - a.count);
}

function buildCompanyTable(rows) {
  const map = {};
  for (const r of rows) {
    const k = (r.company_name || "Unknown").trim() || "Unknown";
    if (!map[k]) map[k] = { company: k, count: 0, platforms: new Set(), status: r.status || "Applied", finalSum: 0 };
    map[k].count++;
    if (r.platform) map[k].platforms.add(r.platform);
    map[k].status = r.status || map[k].status;
    map[k].finalSum += Number(r.final_ats_score || 0);
  }
  return Object.values(map).map(x => ({
    company: x.company,
    count: x.count,
    platforms: Array.from(x.platforms).join(", "),
    status: x.status,
    avgFinal: Number((x.finalSum / x.count).toFixed(1))
  })).sort((a, b) => b.count - a.count || b.avgFinal - a.avgFinal);
}

function buildResumeTable(rows) {
  const map = {};
  for (const r of rows) {
    const k = (r.resume_version_used || "Unspecified").trim() || "Unspecified";
    if (!map[k]) map[k] = { resume: k, count: 0, emails: 0, whatsapp: 0 };
    map[k].count++;
    if (isSent(r.email_sent_status)) map[k].emails++;
    if (isSent(r.whatsapp_sent_status)) map[k].whatsapp++;
  }
  return Object.values(map).map(x => ({
    resume: x.resume,
    type: /global/i.test(x.resume) ? "Global" : "Tailored",
    count: x.count,
    emails: x.emails,
    whatsapp: x.whatsapp,
    totalOutreach: x.emails + x.whatsapp
  })).sort((a, b) => b.count - a.count);
}

function buildFilters(sp) {
  const clauses = [];
  const params = [];
  const search = (sp.get("search") || "").trim();
  if (search) {
    clauses.push("(job_title LIKE ? OR company_name LIKE ? OR location LIKE ? OR notes LIKE ? OR full_jd_summary LIKE ? OR country LIKE ? OR job_id_hash LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like, like, like, like, like);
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
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2.2.0/dist/chartjs-plugin-datalabels.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js"></script>
<style>
  :root {
    --bg: #070b14; --panel: rgba(15, 23, 42, 0.78); --card: rgba(17, 24, 39, 0.82);
    --border: rgba(148, 163, 184, 0.16); --text: #f3f4f6; --muted: #94a3b8;
    --accent: #38bdf8; --accent2: #818cf8; --ok: #34d399; --warn: #fbbf24; --danger: #f87171;
  }
  * { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, sans-serif; }
  body { margin: 0; background: radial-gradient(circle at top right, rgba(56,189,248,0.08), transparent 45%), var(--bg); color: var(--text); overflow-x: clip; }
  header {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    padding: 14px 24px; border-bottom: 1px solid var(--border); background: rgba(15, 23, 42, 0.92); backdrop-filter: blur(12px); gap: 12px; position: sticky; top: 0; z-index: 30;
  }
  header h1 { margin: 0; font-size: 18px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .badge { font-size: 11px; padding: 3px 8px; border-radius: 999px; background: rgba(56,189,248,0.15); color: var(--accent); border: 1px solid rgba(56,189,248,0.3); }
  .nav-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
  .tab-btn {
    padding: 8px 16px; border-radius: 8px; border: 1px solid var(--border); background: var(--card);
    color: var(--muted); cursor: pointer; font-weight: 600; font-size: 13px; transition: all 0.15s ease;
  }
  .tab-btn:hover { border-color: rgba(56,189,248,0.4); color: var(--text); }
  .tab-btn.active { background: linear-gradient(135deg, #38bdf8, #818cf8); color: #082f49; border-color: transparent; box-shadow: 0 4px 14px rgba(56,189,248,0.25); }
  .container { max-width: 1520px; margin: 0 auto; padding: 18px 20px; }
  .filters {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px;
    background: var(--card); backdrop-filter: blur(12px); border: 1px solid var(--border); border-radius: 12px; padding: 14px; margin-bottom: 16px;
  }
  .filters label { font-size: 11px; color: var(--muted); display: block; margin-bottom: 4px; }
  .filters input, .filters select {
    width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: #070b14; color: var(--text); font-size: 13px;
  }
  .toolbar { display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; align-items: center; margin-bottom: 16px; }
  .btn {
    padding: 8px 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--card);
    color: var(--text); cursor: pointer; font-size: 13px; font-weight: 600; transition: all 0.15s ease;
  }
  .btn:hover:not(:disabled) { border-color: rgba(56,189,248,0.45); transform: translateY(-1px); }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-primary, .btn.primary { background: var(--accent); color: #082f49; border-color: var(--accent); }
  .btn-excel, .btn.success { background: #065f46; border-color: #10b981; color: #ecfdf5; }
  .btn-pdf, .btn.danger { background: #7f1d1d; border-color: #ef4444; color: #fef2f2; }
  .btn-sm { padding: 4px 9px; font-size: 12px; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 12px; margin-bottom: 18px; }
  .kpi {
    position: relative; overflow: hidden; background: var(--card); backdrop-filter: blur(12px);
    border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; min-width: 0;
    font-variant-numeric: tabular-nums; transition: border-color 0.15s ease;
  }
  .kpi::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: linear-gradient(90deg, var(--accent), var(--accent2)); opacity: 0.85; }
  .kpi:hover { border-color: rgba(56,189,248,0.4); }
  .kpi .lbl, .kpi .label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
  .kpi .val { font-size: 26px; font-weight: 800; margin-top: 6px; color: #f8fafc; letter-spacing: -0.02em; }
  .kpi .sub { font-size: 11px; color: var(--muted); margin-top: 4px; }
  .bi-tier-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 700; margin: 14px 0 8px; display: flex; align-items: center; gap: 8px; }
  .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 16px; margin-bottom: 18px; }
  .card { background: var(--card); backdrop-filter: blur(12px); border: 1px solid var(--border); border-radius: 12px; padding: 16px; min-width: 0; }
  .card h3 { margin: 0 0 12px; font-size: 14px; color: #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
  .status-pill { padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; display: inline-block; background: rgba(56,189,248,0.14); color: var(--accent); border: 1px solid rgba(56,189,248,0.28); }
  .mini-table-wrap { max-height: 320px; overflow: auto; border: 1px solid var(--border); border-radius: 8px; }
  .table-wrap { overflow-x: auto; background: var(--card); border: 1px solid var(--border); border-radius: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th, td { padding: 9px 11px; border-bottom: 1px solid var(--border); text-align: left; white-space: nowrap; }
  th { background: #0f172a; color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; position: sticky; top: 0; z-index: 2; }
  tr:hover td { background: rgba(56,189,248,0.05); }
  td.wrap-cell { white-space: normal; min-width: 200px; max-width: 320px; line-height: 1.35; }
  .pill { padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; display: inline-block; }
  .pill-in { background: rgba(52,211,153,0.15); color: var(--ok); }
  .pill-intl { background: rgba(129,140,248,0.18); color: var(--accent2); }
  .pill-status { background: rgba(56,189,248,0.15); color: var(--accent); }
  .pagination-bar {
    display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; align-items: center;
    background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; margin-bottom: 12px;
  }
  .page-btns { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .page-btn { padding: 5px 10px; border-radius: 6px; border: 1px solid var(--border); background: #0b1120; color: var(--text); cursor: pointer; font-size: 12px; }
  .page-btn.active { background: var(--accent); color: #082f49; border-color: var(--accent); font-weight: 700; }
  .modal-bg {
    display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.7);
    align-items: center; justify-content: center; z-index: 50; padding: 16px;
  }
  .modal-bg.open { display: flex; }
  .modal {
    background: var(--card); border: 1px solid var(--border); border-radius: 14px;
    width: 100%; max-width: 820px; max-height: 90vh; overflow-y: auto; padding: 20px;
  }
  .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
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
  <h1>Job Application Tracker &amp; BI <span class="badge">Cloudflare D1</span></h1>
  <div class="nav-tabs">
    <button class="tab-btn active" onclick="switchTab('dashboard', this)">Analytics Dashboard</button>
    <button class="tab-btn" onclick="switchTab('data', this)">Data View &amp; Edit</button>
    <button class="tab-btn" onclick="switchTab('emails', this)">Emails Job data</button>
    <button class="tab-btn" onclick="switchTab('whatsapp', this)">WhatsApp Jobs Apply</button>
    <button class="tab-btn" onclick="switchTab('looker', this)">Looker Studio</button>
  </div>
</header>

<div class="container">
  <div class="filters">
    <div><label>Search (Company / Role / Country / Hash)</label><input id="fSearch" placeholder="Search..." oninput="debouncedLoad()" /></div>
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
      <div class="card"><h3>Applications by Country</h3><canvas id="cCountry"></canvas></div>
      <div class="card"><h3>Top 12 Companies Applied</h3><canvas id="cCompany"></canvas></div>
      <div class="card"><h3>Top 12 Locations</h3><canvas id="cLocation"></canvas></div>
      <div class="card"><h3>ATS Score Lift by Platform (Init vs Final %)</h3><canvas id="cAtsLift"></canvas></div>
      <div class="card"><h3>Resumes &amp; Outreach Funnel</h3><canvas id="cOutreach"></canvas></div>
    </div>

    <div class="charts">
      <div class="card"><h3>Multi-Channel Pipeline (Portals vs Gmail vs WhatsApp)</h3><canvas id="cChannel"></canvas></div>
      <div class="card"><h3>Channel Summary Table</h3><div class="mini-table-wrap" id="channelSummary"></div></div>
      <div class="card"><h3>Platform Summary Table</h3><div class="mini-table-wrap" id="platSummary"></div></div>
      <div class="card"><h3>Country Summary Table</h3><div class="mini-table-wrap" id="countrySummary"></div></div>
      <div class="card"><h3>Location Summary Table</h3><div class="mini-table-wrap" id="locBreakdown"></div></div>
      <div class="card"><h3>Company Name Summary Table</h3><div class="mini-table-wrap" id="companySummary"></div></div>
      <div class="card"><h3>Resume &amp; Outreach Summary Table</h3><div class="mini-table-wrap" id="resumeSummary"></div></div>
    </div>
  </section>

  <section id="secData" class="hidden">
    <div class="kpis" id="dataKpiGrid"></div>

    <div class="pagination-bar">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <label style="font-size:13px;color:var(--muted);">Rows per page:</label>
        <select id="pageSizeSel" onchange="changePageSize()" style="padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:#0b1120;color:var(--text);font-size:13px;">
          <option value="10" selected>10</option>
          <option value="20">20</option>
          <option value="30">30</option>
          <option value="50">50</option>
          <option value="70">70</option>
          <option value="100">100</option>
        </select>
        <span id="pageRangeInfo" style="font-size:13px;color:var(--muted);"></span>
      </div>
      <div class="page-btns" id="paginationControls"></div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Actions</th>
            <th>Job_ID_Hash</th>
            <th>Application_Date</th>
            <th>Platform</th>
            <th>Job_Title</th>
            <th>Company_Name</th>
            <th>Location</th>
            <th>Country</th>
            <th>Job_URL</th>
            <th>Full_JD_Summary</th>
            <th>Initial_ATS_Score (%)</th>
            <th>Final_ATS_Score (%)</th>
            <th>Resume_Version_Used</th>
            <th>Application_Method</th>
            <th>Status</th>
            <th>Date_Checked</th>
            <th>Update_Source</th>
            <th>Form_Questions_&amp;_Answers</th>
            <th>Recruiter_Name</th>
            <th>Recruiter_Email</th>
            <th>Email_Sent_Status</th>
            <th>Recruiter_Phone</th>
            <th>WhatsApp_Sent_Status</th>
            <th>Notes</th>
            <th>portal_category</th>
            <th>batch_order</th>
            <th>screening_qa_logs</th>
            <th>application_data</th>
          </tr>
        </thead>
        <tbody id="dataRows"></tbody>
      </table>
    </div>
  </section>
  ${EMAIL_TAB_HTML}
  ${WHATSAPP_TAB_HTML}
  <section id="secLooker" class="hidden">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:12px 16px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <h2 style="margin:0;font-size:16px;">Google Looker Studio &mdash; Live D1 Analytics</h2>
        <span class="badge">Editable BI</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn" onclick="const f=document.getElementById('lookerFrame');if(f){f.src=f.dataset.src;}">Reload Embed</button>
        <a class="btn" href="https://datastudio.google.com/u/2/reporting/8f081407-b105-49b1-94c2-b3e9d0467abe/page/wvXFG" target="_blank" rel="noopener" style="text-decoration:none;">Open Full View</a>
        <a class="btn btn-primary" href="https://datastudio.google.com/u/2/reporting/8f081407-b105-49b1-94c2-b3e9d0467abe/page/wvXFG/edit" target="_blank" rel="noopener" style="text-decoration:none;">Edit in Looker Studio</a>
      </div>
    </div>
    <iframe id="lookerFrame" data-src="https://datastudio.google.com/embed/reporting/8f081407-b105-49b1-94c2-b3e9d0467abe/page/wvXFG" style="width:100%;height:82vh;min-height:680px;border:1px solid var(--border);border-radius:10px;background:#121826;" frameborder="0" allowfullscreen sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
  </section>
</div>

<div class="modal-bg" id="editModal">
  <div class="modal">
    <h2 id="modalTitle" style="margin-top:0;font-size:17px;">Edit Application</h2>
    <input type="hidden" id="mId" />
    <div class="form-grid">
      <div><label>Job_ID_Hash</label><input id="mHash" /></div>
      <div><label>Application_Date</label><input id="mDate" type="date" /></div>
      <div><label>portal_category</label><select id="mMarket"><option value="Indian Job">Indian Job</option><option value="International Job">International Job</option></select></div>
      <div><label>Platform</label><input id="mPlatform" /></div>
      <div><label>Status</label><select id="mStatus"><option>Applied</option><option>Skipped</option><option>Under Review</option><option>Shortlisted</option><option>Interview</option><option>Action Required</option><option>Needs-my-input</option><option>Closed / Expired</option><option>External Portal Pending</option><option>Rejected</option></select></div>
      <div><label>Date_Checked</label><input id="mDateChecked" type="date" /></div>
      <div><label>Update_Source</label><input id="mUpdateSource" placeholder="Portal / Gmail (account)" /></div>
      <div><label>Company_Name</label><input id="mCompany" /></div>
      <div><label>Job_Title</label><input id="mTitle" /></div>
      <div><label>Location</label><input id="mLocation" /></div>
      <div><label>Country</label><input id="mCountry" /></div>
      <div><label>Application_Method</label><input id="mMethod" /></div>
      <div><label>Initial_ATS_Score (%)</label><input id="mInitAts" type="number" step="0.1" /></div>
      <div><label>Final_ATS_Score (%)</label><input id="mFinalAts" type="number" step="0.1" /></div>
      <div><label>Resume_Version_Used</label><input id="mResume" /></div>
      <div><label>batch_order</label><input id="mBatchOrder" type="number" /></div>
      <div><label>Recruiter_Name</label><input id="mRecName" /></div>
      <div><label>Recruiter_Email</label><input id="mRecEmail" /></div>
      <div><label>Email_Sent_Status</label><input id="mEmailStatus" placeholder="Sent / Pending / No" /></div>
      <div><label>Recruiter_Phone</label><input id="mRecPhone" /></div>
      <div><label>WhatsApp_Sent_Status</label><input id="mWaStatus" placeholder="Sent / Pending / No" /></div>
      <div class="full"><label>Job_URL</label><input id="mUrl" /></div>
      <div class="full"><label>Full_JD_Summary</label><textarea id="mSummary" rows="2"></textarea></div>
      <div class="full"><label>Form_Questions_&amp;_Answers</label><textarea id="mFormQa" rows="2"></textarea></div>
      <div class="full"><label>screening_qa_logs</label><textarea id="mScreenQa" rows="2"></textarea></div>
      <div class="full"><label>application_data</label><textarea id="mAppData" rows="2"></textarea></div>
      <div class="full"><label>Notes</label><textarea id="mNotes" rows="2"></textarea></div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveModal()">Save to D1</button>
    </div>
  </div>
</div>

<script>
if (window.ChartDataLabels) {
  Chart.register(ChartDataLabels);
}

let ALL_ROWS = [];
let ANALYTICS = null;
let CHARTS = {};
let timer = null;
let CURRENT_PAGE = 1;
let PAGE_SIZE = 10;

function debouncedLoad() {
  clearTimeout(timer);
  timer = setTimeout(() => { CURRENT_PAGE = 1; loadAll(); }, 250);
}

function switchTab(tab, btn) {
  document.querySelectorAll('.nav-tabs .tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('secDashboard').classList.toggle('hidden', tab !== 'dashboard');
  document.getElementById('secData').classList.toggle('hidden', tab !== 'data');
  document.getElementById('secEmails').classList.toggle('hidden', tab !== 'emails');
  document.getElementById('secWhatsapp').classList.toggle('hidden', tab !== 'whatsapp');
  document.getElementById('secLooker').classList.toggle('hidden', tab !== 'looker');
  const hideTop = tab === 'emails' || tab === 'whatsapp' || tab === 'looker';
  document.querySelector('.container > .filters').classList.toggle('hidden', hideTop);
  document.querySelector('.container > .toolbar').classList.toggle('hidden', hideTop);
  if (tab === 'emails') loadEmailDashboard();
  if (tab === 'whatsapp') loadWaDashboard();
  if (tab === 'looker') { const f = document.getElementById('lookerFrame'); if (f && !f.src) f.src = f.dataset.src; }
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
  CURRENT_PAGE = 1;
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
  const maxPage = Math.max(1, Math.ceil(ALL_ROWS.length / PAGE_SIZE));
  if (CURRENT_PAGE > maxPage) CURRENT_PAGE = maxPage;
  populatePlatforms();
  renderDashboard();
  renderDataSummary();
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
  const ch = ANALYTICS.channels || {};
  const cards = [
    ['Total Applications', k.total, 'Central D1 records'],
    ['Indian Jobs', k.indian, 'Domestic portals'],
    ['International Jobs', k.international, 'Global / SEA / GCC'],
    ['Gmail Jobs Tracked', ch.emailTotal || 0, 'Applied: ' + (ch.emailApplied || 0) + ' | Avg ATS: ' + (ch.emailAvgAts || 0) + '%'],
    ['WhatsApp Jobs Tracked', ch.whatsappTotal || 0, 'Applied: ' + (ch.whatsappApplied || 0) + ' | Avg ATS: ' + (ch.whatsappAvgAts || 0) + '%'],
    ['Avg Initial ATS', k.avgInitialAts + '%', 'Baseline match'],
    ['Avg Final ATS', k.avgFinalAts + '%', 'Tailored match'],
    ['ATS Lift', (k.atsLift >= 0 ? '+' : '') + k.atsLift + '%', 'Final - Initial'],
    ['Interviews', k.interviews, 'Active pipeline'],
    ['Applied', k.applied, 'Submitted'],
    ['Total Resumes', k.totalResumes, 'Tailored: ' + k.tailoredResumes + ' | Global: ' + k.globalResumes],
    ['Emails Sent (Total)', k.emailsSent + (ch.whatsappEmailsSent || 0), 'Portal + WhatsApp outreach'],
    ['WhatsApp Sent (Total)', k.whatsappSent + (ch.whatsappMsgsSent || 0), 'Direct HR messaging'],
    ['Total Outreach Sent', k.totalOutreachSent + (ch.whatsappEmailsSent || 0) + (ch.whatsappMsgsSent || 0), 'Combined Emails + WhatsApp']
  ];
  document.getElementById('kpiGrid').innerHTML = cards.map(([l, v, sub]) =>
    \`<div class="kpi"><div class="lbl">\${l}</div><div class="val">\${v}</div><div class="sub">\${sub}</div></div>\`
  ).join('');

  drawChart('cChannel', 'doughnut', {
    'Job Portals': ch.portalTotal || k.total,
    'Gmail (Emails Job data)': ch.emailTotal || 0,
    'WhatsApp Jobs Apply': ch.whatsappTotal || 0
  }, ['#38bdf8', '#818cf8', '#34d399']);
  document.getElementById('channelSummary').innerHTML = makeSummaryTable(
    ['Channel', 'Tracked', 'Eligible / Applied', 'Outreach Sent', 'Avg ATS %'],
    [
      ['Job Portals', ch.portalTotal || k.total, k.applied, k.totalOutreachSent, k.avgFinalAts + '%'],
      ['Gmail (Emails Job data)', ch.emailTotal || 0, (ch.emailEligible || 0) + ' / ' + (ch.emailApplied || 0), 'Via Gmail', (ch.emailAvgAts || 0) + '%'],
      ['WhatsApp Jobs Apply', ch.whatsappTotal || 0, (ch.whatsappEligible || 0) + ' / ' + (ch.whatsappApplied || 0), (ch.whatsappEmailsSent || 0) + ' Em + ' + (ch.whatsappMsgsSent || 0) + ' WA', (ch.whatsappAvgAts || 0) + '%']
    ]
  );

  drawChart('cPlatform', 'bar', ANALYTICS.byPlatform, '#38bdf8');
  drawChart('cMarket', 'doughnut', ANALYTICS.byMarket, ['#34d399', '#818cf8']);
  drawChart('cStatus', 'doughnut', ANALYTICS.byStatus, ['#38bdf8', '#fbbf24', '#34d399', '#f87171']);
  drawChart('cDate', 'line', ANALYTICS.byDate, '#818cf8');
  drawChart('cCountry', 'bar', ANALYTICS.byCountry, '#34d399', true);

  const topCompanies = Object.fromEntries(Object.entries(ANALYTICS.byCompany || {}).sort((a,b) => b[1]-a[1]).slice(0, 12));
  drawChart('cCompany', 'bar', topCompanies, '#f472b6', true);

  const topLocsObj = Object.fromEntries(Object.entries(ANALYTICS.byLocation || {}).sort((a,b) => b[1]-a[1]).slice(0, 12));
  drawChart('cLocation', 'bar', topLocsObj, '#fbbf24', true);

  drawAtsLiftChart('cAtsLift', ANALYTICS.platformTable || []);
  drawChart('cOutreach', 'bar', {
    'Total Resumes': k.totalResumes,
    'Tailored Resumes': k.tailoredResumes,
    'Global Resumes': k.globalResumes,
    'Emails Sent': k.emailsSent,
    'WhatsApp Sent': k.whatsappSent,
    'Total Outreach': k.totalOutreachSent
  }, ['#38bdf8', '#34d399', '#818cf8', '#fbbf24', '#f472b6', '#22d3ee']);

  document.getElementById('platSummary').innerHTML = makeSummaryTable(
    ['Platform', 'Apps', 'Share %', 'Init ATS', 'Final ATS', 'Outreach'],
    (ANALYTICS.platformTable || []).map(p => [p.platform, p.count, p.share + '%', p.avgInit + '%', p.avgFinal + '%', p.outreach])
  );
  document.getElementById('countrySummary').innerHTML = makeSummaryTable(
    ['Country', 'Apps', 'Share %', 'Market'],
    (ANALYTICS.countryTable || []).map(c => [c.country, c.count, c.share + '%', c.market])
  );
  document.getElementById('locBreakdown').innerHTML = makeSummaryTable(
    ['Location', 'Apps', 'Share %'],
    (ANALYTICS.locationTable || []).map(l => [l.name, l.count, l.share + '%'])
  );
  document.getElementById('companySummary').innerHTML = makeSummaryTable(
    ['Company Name', 'Apps', 'Platforms', 'Status', 'Avg ATS'],
    (ANALYTICS.companyTable || []).map(c => [c.company, c.count, c.platforms, c.status, c.avgFinal + '%'])
  );
  document.getElementById('resumeSummary').innerHTML = makeSummaryTable(
    ['Resume Version', 'Type', 'Apps', 'Emails', 'WhatsApp', 'Total Outreach'],
    (ANALYTICS.resumeTable || []).map(r => [r.resume, r.type, r.count, r.emails, r.whatsapp, r.totalOutreach])
  );
}

function makeSummaryTable(headers, rows) {
  return \`<table><thead><tr>\${headers.map(h => \`<th>\${esc(h)}</th>\`).join('')}</tr></thead><tbody>\${
    rows.map(r => \`<tr>\${r.map(c => \`<td>\${esc(c)}</td>\`).join('')}</tr>\`).join('')
  }</tbody></table>\`;
}

function drawChart(id, type, obj, colors, horizontal = false) {
  if (CHARTS[id]) CHARTS[id].destroy();
  const labels = Object.keys(obj || {});
  const data = Object.values(obj || {});
  CHARTS[id] = new Chart(document.getElementById(id), {
    type,
    data: {
      labels,
      datasets: [{
        label: 'Count',
        data,
        backgroundColor: colors,
        borderColor: Array.isArray(colors) ? '#111827' : colors,
        tension: 0.25
      }]
    },
    options: {
      indexAxis: horizontal ? 'y' : 'x',
      layout: { padding: { top: 18, right: 24 } },
      plugins: {
        legend: { display: type === 'doughnut', labels: { color: '#e5e7eb' } },
        datalabels: {
          color: '#f3f4f6',
          font: { weight: 'bold', size: 11 },
          anchor: type === 'doughnut' ? 'center' : 'end',
          align: type === 'doughnut' ? 'center' : (horizontal ? 'right' : 'top'),
          formatter: (v) => v > 0 ? v : ''
        }
      },
      scales: type === 'bar' || type === 'line' ? {
        x: { ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } },
        y: { ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } }
      } : {}
    }
  });
}

function drawAtsLiftChart(id, platRows) {
  if (CHARTS[id]) CHARTS[id].destroy();
  const labels = platRows.map(p => p.platform);
  CHARTS[id] = new Chart(document.getElementById(id), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Avg Init ATS %', data: platRows.map(p => p.avgInit), backgroundColor: '#64748b' },
        { label: 'Avg Final ATS %', data: platRows.map(p => p.avgFinal), backgroundColor: '#34d399' }
      ]
    },
    options: {
      layout: { padding: { top: 18 } },
      plugins: {
        legend: { labels: { color: '#e5e7eb' } },
        datalabels: {
          color: '#f3f4f6',
          font: { weight: 'bold', size: 10 },
          anchor: 'end',
          align: 'top',
          formatter: (v) => v + '%'
        }
      },
      scales: {
        x: { ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } },
        y: { min: 0, max: 110, ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } }
      }
    }
  });
}

function renderDataSummary() {
  const k = ANALYTICS.kpis;
  const cards = [
    ['Total Records', k.total, 'Filtered rows'],
    ['Total Resumes', k.totalResumes, 'All submissions'],
    ['Tailored Resumes', k.tailoredResumes, 'Country / Role tailored'],
    ['Global Resumes', k.globalResumes, 'Global remote CV'],
    ['Emails Sent', k.emailsSent, 'Recruiter emails'],
    ['WhatsApp Sent', k.whatsappSent, 'Recruiter WhatsApp'],
    ['Total Outreach Sent', k.totalOutreachSent, 'Emails Sent + WhatsApp Sent']
  ];
  document.getElementById('dataKpiGrid').innerHTML = cards.map(([l, v, sub]) =>
    \`<div class="kpi"><div class="lbl">\${l}</div><div class="val">\${v}</div><div class="sub">\${sub}</div></div>\`
  ).join('');
}

function changePageSize() {
  PAGE_SIZE = Number(document.getElementById('pageSizeSel').value || 10);
  CURRENT_PAGE = 1;
  renderTable();
}

function goToPage(p) {
  const totalPages = Math.max(1, Math.ceil(ALL_ROWS.length / PAGE_SIZE));
  CURRENT_PAGE = Math.min(Math.max(1, p), totalPages);
  renderTable();
}

function renderPagination(totalRows, startIdx, endIdx) {
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  document.getElementById('pageRangeInfo').textContent = totalRows
    ? \`Showing \${startIdx + 1}–\${endIdx} of \${totalRows} records (Page \${CURRENT_PAGE} of \${totalPages})\`
    : 'Showing 0 records';

  let btns = \`<button class="page-btn" onclick="goToPage(\${CURRENT_PAGE - 1})" \${CURRENT_PAGE === 1 ? 'disabled' : ''}>Prev</button>\`;
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - CURRENT_PAGE) <= 2) {
      btns += \`<button class="page-btn \${p === CURRENT_PAGE ? 'active' : ''}" onclick="goToPage(\${p})">\${p}</button>\`;
    } else if (Math.abs(p - CURRENT_PAGE) === 3) {
      btns += \`<span style="color:var(--muted);padding:0 4px;">…</span>\`;
    }
  }
  btns += \`<button class="page-btn" onclick="goToPage(\${CURRENT_PAGE + 1})" \${CURRENT_PAGE === totalPages ? 'disabled' : ''}>Next</button>\`;
  document.getElementById('paginationControls').innerHTML = btns;
}

function renderTable() {
  const totalRows = ALL_ROWS.length;
  const startIdx = (CURRENT_PAGE - 1) * PAGE_SIZE;
  const endIdx = Math.min(startIdx + PAGE_SIZE, totalRows);
  const pageRows = ALL_ROWS.slice(startIdx, endIdx);

  renderPagination(totalRows, startIdx, endIdx);

  document.getElementById('dataRows').innerHTML = pageRows.map(r => \`
    <tr>
      <td>
        <button class="btn btn-sm" onclick='openModal(\${r.id})'>Edit</button>
        <button class="btn btn-sm" style="color:#f87171" onclick='delRow(\${r.id})'>Del</button>
      </td>
      <td><code>\${esc(r.job_id_hash)}</code></td>
      <td>\${esc(r.application_date)}</td>
      <td>\${esc(r.platform)}</td>
      <td>\${esc(r.job_title)}</td>
      <td><strong>\${esc(r.company_name)}</strong></td>
      <td>\${esc(r.location)}</td>
      <td>\${esc(r.country)}</td>
      <td>\${r.job_url ? \`<a href="\${esc(r.job_url)}" target="_blank">Open</a>\` : ''}</td>
      <td class="wrap-cell">\${esc(r.full_jd_summary)}</td>
      <td>\${r.initial_ats_score}%</td>
      <td>\${r.final_ats_score}%</td>
      <td>\${esc(r.resume_version_used)}</td>
      <td>\${esc(r.application_method)}</td>
      <td><span class="pill pill-status">\${esc(r.status)}</span></td>
      <td>\${esc(r.date_checked)}</td>
      <td>\${esc(r.update_source)}</td>
      <td class="wrap-cell">\${esc(r.form_questions_answers)}</td>
      <td>\${esc(r.recruiter_name)}</td>
      <td>\${esc(r.recruiter_email)}</td>
      <td>\${esc(r.email_sent_status)}</td>
      <td>\${esc(r.recruiter_phone)}</td>
      <td>\${esc(r.whatsapp_sent_status)}</td>
      <td class="wrap-cell">\${esc(r.notes)}</td>
      <td><span class="pill \${r.portal_category === 'International Job' ? 'pill-intl' : 'pill-in'}">\${esc(r.portal_category)}</span></td>
      <td>\${r.batch_order || 0}</td>
      <td class="wrap-cell">\${esc(r.screening_qa_logs)}</td>
      <td class="wrap-cell">\${esc(r.application_data)}</td>
    </tr>
  \`).join('');
}

function openModal(id) {
  const r = id ? ALL_ROWS.find(x => x.id === id) : {};
  document.getElementById('modalTitle').textContent = id ? 'Edit Application #' + id : 'Add New Application';
  document.getElementById('mId').value = id || '';
  document.getElementById('mHash').value = r.job_id_hash || '';
  document.getElementById('mDate').value = r.application_date || new Date().toISOString().slice(0,10);
  document.getElementById('mMarket').value = r.portal_category || 'Indian Job';
  document.getElementById('mPlatform').value = r.platform || '';
  document.getElementById('mStatus').value = r.status || 'Applied';
  document.getElementById('mDateChecked').value = r.date_checked || '';
  document.getElementById('mUpdateSource').value = r.update_source || '';
  document.getElementById('mCompany').value = r.company_name || '';
  document.getElementById('mTitle').value = r.job_title || '';
  document.getElementById('mLocation').value = r.location || '';
  document.getElementById('mCountry').value = r.country || '';
  document.getElementById('mMethod').value = r.application_method || 'Direct Apply';
  document.getElementById('mInitAts').value = r.initial_ats_score || 0;
  document.getElementById('mFinalAts').value = r.final_ats_score || 0;
  document.getElementById('mResume').value = r.resume_version_used || 'Resume_Updated.pdf';
  document.getElementById('mBatchOrder').value = r.batch_order || 0;
  document.getElementById('mRecName').value = r.recruiter_name || '';
  document.getElementById('mRecEmail').value = r.recruiter_email || '';
  document.getElementById('mEmailStatus').value = r.email_sent_status || '';
  document.getElementById('mRecPhone').value = r.recruiter_phone || '';
  document.getElementById('mWaStatus').value = r.whatsapp_sent_status || '';
  document.getElementById('mUrl').value = r.job_url || '';
  document.getElementById('mSummary').value = r.full_jd_summary || '';
  document.getElementById('mFormQa').value = r.form_questions_answers || '';
  document.getElementById('mScreenQa').value = r.screening_qa_logs || '';
  document.getElementById('mAppData').value = r.application_data || '';
  document.getElementById('mNotes').value = r.notes || '';
  document.getElementById('editModal').classList.add('open');
}

function closeModal() { document.getElementById('editModal').classList.remove('open'); }

async function saveModal() {
  const id = document.getElementById('mId').value;
  const payload = {
    job_id_hash: document.getElementById('mHash').value || undefined,
    application_date: document.getElementById('mDate').value,
    portal_category: document.getElementById('mMarket').value,
    platform: document.getElementById('mPlatform').value,
    status: document.getElementById('mStatus').value,
    date_checked: document.getElementById('mDateChecked').value,
    update_source: document.getElementById('mUpdateSource').value,
    company_name: document.getElementById('mCompany').value,
    job_title: document.getElementById('mTitle').value,
    location: document.getElementById('mLocation').value,
    country: document.getElementById('mCountry').value,
    application_method: document.getElementById('mMethod').value,
    initial_ats_score: Number(document.getElementById('mInitAts').value || 0),
    final_ats_score: Number(document.getElementById('mFinalAts').value || 0),
    resume_version_used: document.getElementById('mResume').value,
    batch_order: Number(document.getElementById('mBatchOrder').value || 0),
    recruiter_name: document.getElementById('mRecName').value,
    recruiter_email: document.getElementById('mRecEmail').value,
    email_sent_status: document.getElementById('mEmailStatus').value,
    recruiter_phone: document.getElementById('mRecPhone').value,
    whatsapp_sent_status: document.getElementById('mWaStatus').value,
    job_url: document.getElementById('mUrl').value,
    full_jd_summary: document.getElementById('mSummary').value,
    form_questions_answers: document.getElementById('mFormQa').value,
    screening_qa_logs: document.getElementById('mScreenQa').value,
    application_data: document.getElementById('mAppData').value,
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
    { Metric: 'Total Resumes', Value: k.totalResumes },
    { Metric: 'Tailored Resumes', Value: k.tailoredResumes },
    { Metric: 'Global Resumes', Value: k.globalResumes },
    { Metric: 'Emails Sent', Value: k.emailsSent },
    { Metric: 'WhatsApp Sent', Value: k.whatsappSent },
    { Metric: 'Total Outreach Sent', Value: k.totalOutreachSent },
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
  doc.text(\`Total: \${k.total} | Indian: \${k.indian} | Intl: \${k.international} | Resumes: \${k.totalResumes} (Tailored \${k.tailoredResumes}, Global \${k.globalResumes}) | Outreach: \${k.totalOutreachSent}\`, 40, 56);
  doc.autoTable({
    startY: 72,
    head: [['Date', 'Country', 'Platform', 'Company', 'Job Title', 'Location', 'Status', 'Final ATS%']],
    body: ALL_ROWS.map(r => [r.application_date, r.country, r.platform, r.company_name, r.job_title, r.location, r.status, r.final_ats_score + '%']),
    styles: { fontSize: 8 }
  });
  doc.save('job_applications_d1_report.pdf');
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

${EMAIL_TAB_SCRIPT}
${WHATSAPP_TAB_SCRIPT}

loadAll();
</script>
</body>
</html>`;
