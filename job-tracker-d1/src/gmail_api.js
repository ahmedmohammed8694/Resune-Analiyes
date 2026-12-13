// Secure Gmail OAuth 2.0 & Gmail REST API helper for Cloudflare Workers

export async function getSetting(db, key) {
  const row = await db.prepare("SELECT value FROM email_settings WHERE key = ?").bind(key).first();
  return row ? row.value : "";
}

export async function setSetting(db, key, value) {
  await db.prepare(
    `INSERT INTO email_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')`
  ).bind(key, String(value ?? "")).run();
}

export async function getGmailConfig(env) {
  const clientId = env.GMAIL_CLIENT_ID || await getSetting(env.DB, "gmail_client_id");
  const clientSecret = env.GMAIL_CLIENT_SECRET || await getSetting(env.DB, "gmail_client_secret");
  const refreshToken = env.GMAIL_REFRESH_TOKEN || await getSetting(env.DB, "gmail_refresh_token");
  const bridgeUrl = env.GMAIL_BRIDGE_URL || await getSetting(env.DB, "gmail_bridge_url");
  const accountEmail = (await getSetting(env.DB, "gmail_account_email")) || "mdahmed08061994@gmail.com";
  return {
    clientId: String(clientId || "").trim(),
    clientSecret: String(clientSecret || "").trim(),
    refreshToken: String(refreshToken || "").trim(),
    bridgeUrl: String(bridgeUrl || "").trim(),
    accountEmail
  };
}

export async function fetchEmailsViaBridge(bridgeUrl, { mode = "incremental", maxResults = 25 } = {}) {
  const u = new URL(bridgeUrl);
  u.searchParams.set("action", "scan");
  u.searchParams.set("mode", mode);
  u.searchParams.set("max", String(maxResults));
  const res = await fetch(u.toString(), { method: "GET" });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Failed to fetch emails from Gmail Apps Script Bridge");
  }
  return Array.isArray(data.emails) ? data.emails : [];
}

export async function sendReplyViaBridge(bridgeUrl, { to, subject, bodyText, threadId }) {
  const res = await fetch(bridgeUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "send", to, subject, bodyText, threadId })
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Failed to send reply via Gmail Apps Script Bridge");
  }
  return data;
}

export function buildGmailAuthUrl(clientId, redirectUri, state = "resune_analiyes_gmail") {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.modify",
      "https://www.googleapis.com/auth/userinfo.email"
    ].join(" "),
    state
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(code, redirectUri, cfg) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code"
    })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Gmail OAuth token exchange failed");
  }
  return data;
}

export async function getAccessToken(env) {
  const cfg = await getGmailConfig(env);
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    throw new Error("Gmail OAuth not configured. Connect Gmail in Settings or configure GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN.");
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: cfg.refreshToken,
      grant_type: "refresh_token"
    })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Failed to refresh Gmail access token");
  }
  return { accessToken: data.access_token, accountEmail: cfg.accountEmail };
}

export async function fetchGmailMessages(accessToken, { query = "", maxResults = 30 } = {}) {
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  if (query) params.set("q", query);
  const listRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  const listData = await listRes.json();
  if (!listRes.ok) {
    throw new Error(listData.error?.message || "Failed to list Gmail messages");
  }
  const msgs = listData.messages || [];
  const parsed = [];
  for (const m of msgs) {
    const detailRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!detailRes.ok) continue;
    const raw = await detailRes.json();
    parsed.push(parseGmailMessage(raw));
  }
  return parsed;
}

export function parseGmailMessage(raw) {
  const headers = {};
  for (const h of raw.payload?.headers || []) {
    headers[h.name.toLowerCase()] = h.value;
  }
  const fromRaw = headers["from"] || "";
  const fromMatch = fromRaw.match(/^(?:"?([^"<]*)"?\s*)?<([^>]+)>$/);
  const senderName = fromMatch ? fromMatch[1].trim() : fromRaw.replace(/<.*>/, "").trim();
  const senderEmail = fromMatch ? fromMatch[2].trim() : (fromRaw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || "");
  const dt = raw.internalDate ? new Date(Number(raw.internalDate)) : new Date();
  const ist = new Date(dt.getTime() + 5.5 * 3600 * 1000);
  const receivedDate = ist.toISOString().slice(0, 10);
  const receivedTime = ist.toISOString().slice(11, 19);

  const bodies = extractBodies(raw.payload);
  return {
    email_id: raw.id,
    thread_id: raw.threadId || raw.id,
    message_id_header: headers["message-id"] || "",
    received_date: receivedDate,
    received_time: receivedTime,
    received_at: dt.toISOString(),
    sender_name: senderName,
    sender_email: senderEmail,
    subject: headers["subject"] || "(No Subject)",
    body_text: bodies.text,
    body_html: bodies.html,
    gmail_link: `https://mail.google.com/mail/u/2/#all/${raw.threadId || raw.id}`
  };
}

function extractBodies(payload) {
  let text = "";
  let html = "";
  function walk(part) {
    if (!part) return;
    if (part.mimeType === "text/plain" && part.body?.data && !text) {
      text = decodeBase64Url(part.body.data);
    } else if (part.mimeType === "text/html" && part.body?.data && !html) {
      html = decodeBase64Url(part.body.data);
    }
    if (Array.isArray(part.parts)) {
      for (const p of part.parts) walk(p);
    }
  }
  walk(payload);
  return { text, html };
}

function decodeBase64Url(b64u) {
  try {
    const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch {
    return "";
  }
}

export async function sendGmailReply(accessToken, { to, subject, bodyText, threadId }) {
  const mime = [
    `To: ${to}`,
    `Subject: ${subject}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset="UTF-8"`,
    ``,
    bodyText
  ].join("\r\n");

  const bytes = new TextEncoder().encode(mime);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const raw = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ raw, threadId: threadId || undefined })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "Failed to send Gmail reply");
  }
  return data;
}
