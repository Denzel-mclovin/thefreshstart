import nuxtConfig from "~/nuxt.config";
import { OPTION_LABELS } from "../application";

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

type TelegramButton = { text: string; url: string };

async function postToChat(
  token: string,
  chatId: string,
  text: string,
  button?: TelegramButton,
) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      ...(button
        ? {
            reply_markup: {
              inline_keyboard: [[{ text: button.text, url: button.url }]],
            },
          }
        : {}),
    }),
    signal: AbortSignal.timeout(8000),
  });
  const data: any = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok, description: data.description || res.statusText };
}

export async function sendTelegramMessage(
  text: string,
  options: { button?: TelegramButton } = {},
) {
    const config = useRuntimeConfig();
    const token = config.tgBotToken;
    const chatIds = (config.tgChatId || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

  if (!token || !chatIds.length) {
    throw new Error("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_IDS are not configured");
  }

  const results = await Promise.allSettled(
    chatIds.map(async (chatId) => {
      let r = await postToChat(token, chatId, text, options.button);

      // if Telegram rejects the button (e.g. invalid url), the alert must still arrive
      if (!r.ok && options.button && /button/i.test(r.description)) {
        const fallback = `${text}\n\n<a href="${escapeHtml(options.button.url)}">${escapeHtml(options.button.text)}</a>`;
        r = await postToChat(token, chatId, fallback);
      }

      if (!r.ok) throw new Error(`Telegram ${chatId}: ${r.description}`);
    }),
  );

  const failed = results.filter(
    (r): r is PromiseRejectedResult => r.status === "rejected",
  );
  failed.forEach((f) => console.error(f.reason?.message || f.reason));
  // fail only when nobody received the message
  if (failed.length === results.length) {
    throw new Error("Telegram: message was not delivered to any chat");
  }
}

function bookingLink(lead: Record<string, any>) {
  const base =
    process.env.CALENDLY_URL || "https://calendly.com/mysty-vis/strategy_session";
  const name = [lead.firstName, lead.lastName]
    .filter((v) => v && v !== "UNDEFINED")
    .join(" ");

  const params: Record<string, string> = {
    name,
    email: lead.email || "",
    a1: lead.phone && lead.phone !== "UNDEFINED" ? lead.phone : "",
    utm_source: lead.utmSource || "",
    utm_medium: lead.utmMedium || "",
    utm_campaign: lead.utmCampaign || "",
    utm_content: lead.utmContent || "",
    utm_term: lead.sessionId || "",
    hide_gdpr_banner: "1",
  };
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== ""),
  );
  return `${base}?${query.toString()}`;
}

function localTime(timezone?: string | null) {
  if (!timezone) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return "";
  }
}

export async function notifyQualifiedLead(lead: Record<string, any>) {
  const label = (key: string, value?: string | null) =>
    value ? OPTION_LABELS[key]?.[value] || value : "—";
  const name =
    [lead.firstName, lead.lastName]
      .filter((v) => v && v !== "UNDEFINED")
      .join(" ") || "—";
  const time = localTime(lead.timezone);

  const text = [
    "🔥 <b>New qualified application</b>",
    "",
    `<b>Name:</b> ${escapeHtml(name)}`,
    `<b>Phone:</b> ${escapeHtml(lead.phone)}`,
    `<b>Email:</b> ${escapeHtml(lead.email)}`,
    `<b>Timezone:</b> ${escapeHtml(lead.timezone || "—")}${
      time ? ` (their time now: ${escapeHtml(time)})` : ""
    }`,
    `<b>SMS/calls consent:</b> ${lead.consentSms ? "yes" : "no"}`,
    "",
    `<b>1. Work situation:</b> ${escapeHtml(label("work_situation", lead.q1RemoteStatus))}`,
    `<b>2. Contact:</b> ${escapeHtml(name)}, ${escapeHtml(lead.email)}, ${escapeHtml(lead.phone)}`,
    `<b>3. $3,000 investment:</b> ${escapeHtml(label("investment", lead.q3Investment))}`,
    `<b>4. Timeline:</b> ${escapeHtml(label("timeline", lead.q4Timeline))}`,
    `<b>5. Who else decides:</b> ${escapeHtml(lead.q5DecisionMaker || "—")}`,
    `<b>6. Work and income:</b> ${escapeHtml(lead.q6WorkIncome || "—")}`,
    `<b>7. Why a fit:</b> ${escapeHtml(lead.q7FitStatement || "—")}`,
    "",
    `<b>Source:</b> ${escapeHtml(lead.utmSource || "direct")} / ${escapeHtml(lead.utmCampaign || "—")}`,
  ].join("\n");

  await sendTelegramMessage(text, {
    button: { text: "📅 Book the decision call", url: bookingLink(lead) },
  });
}