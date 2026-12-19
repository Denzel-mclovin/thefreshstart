import { OPTION_LABELS } from "../application";

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type TelegramButton = { 
    text: string; 
    url?: string; 
    callback_data?: string;
    copy_text?: { text: string } 
};

async function postToChat(
  token: string,
  chatId: string,
  text: string,
  buttons: TelegramButton[] = [],
) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      ...(buttons.length
        ? { reply_markup: { inline_keyboard: buttons.map((b) => [b]) } }
        : {}),
    }),
    signal: AbortSignal.timeout(8000),
  });
  const data: any = await res.json().catch(() => ({}));
  return {
    ok: res.ok && data.ok,
    description: data.description || res.statusText,
    messageId: data.result?.message_id as number | undefined,
  };
}

async function postWithRetry(...args: Parameters<typeof postToChat>) {
  try {
    return await postToChat(...args);
  } catch (err: any) {
    console.warn("Telegram retry:", err?.message, err?.cause?.code);
    return await postToChat(...args);
  }
}

function copyableLink(url: string) {
  if (url.length <= 256) return url;
  const short = new URL(url);
  ["utm_source", "utm_medium", "utm_campaign", "utm_content", "hide_gdpr_banner"]
    .forEach((key) => short.searchParams.delete(key));
  const result = short.toString();
  return result.length <= 256 ? result : null;
}

export async function sendTelegramMessage(
  text: string,
  options: { 
    button?: TelegramButton & { url: string }; 
    copyLink?: boolean;
    extraButtons?: TelegramButton[];
    } = {},
) {
  const config = useRuntimeConfig();
  const token = config.tgBotToken;
  const chatIds = (config.tgChatId || "")
    .split(",")
    .map((s: string) => s.trim())
    .filter(Boolean);

  if (!token || !chatIds.length) {
    throw new Error("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_IDS are not configured");
  }

//   const { button, copyLink } = options;
  const { button, copyLink, extraButtons = [] } = options;
  const buttons: TelegramButton[] = button ? [button] : [];
  let message = text;

  if (button && copyLink) {
    const link = copyableLink(button.url);
    if (link) {
      buttons.push({ text: "🔗 Copy link", copy_text: { text: link } });
    } else {
      message += `\n\n<code>${escapeHtml(button.url)}</code>`;
    }
  }

  buttons.push(...extraButtons);

  const results = await Promise.allSettled(
    chatIds.map(async (chatId: string) => {
      let r = await postWithRetry(token, chatId, message, buttons);

      if (!r.ok && button && /button/i.test(r.description)) {
        const fallback = `${message}\n\n<a href="${escapeHtml(button.url)}">${escapeHtml(button.text)}</a>`;
        // r = await postWithRetry(token, chatId, fallback);
        r = await postWithRetry(token, chatId, fallback, extraButtons);
      }

      if (!r.ok) throw new Error(`Telegram ${chatId}: ${r.description}`);
      return { chatId, messageId: r.messageId };
    }),
  );

  const failed = results.filter(
    (r): r is PromiseRejectedResult => r.status === "rejected",
  );
  failed.forEach((f) => console.error(f.reason?.message || f.reason));
  if (failed.length === results.length) {
    throw new Error("Telegram: message was not delivered to any chat");
  }

  // The primary chat is the first configured id; the calculator reply threads
  // under this message in that chat. Returning this is additive — existing
  // callers ignore the value.
  const primaryChatId = chatIds[0];
  const primary = results.find(
    (r): r is PromiseFulfilledResult<{ chatId: string; messageId?: number }> =>
      r.status === "fulfilled" && r.value.chatId === primaryChatId,
  );
  return {
    chatId: primaryChatId,
    messageId: primary?.value.messageId ?? null,
  };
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

export const disqualifyButton = (leadId: string | number): TelegramButton => ({
  text: "🚫 Disqualified lead",
  callback_data: `dq:ask:${leadId}`,
});

export function leadButtons(lead: Record<string, any>): TelegramButton[][] {
  const url = bookingLink(lead);
  const link = copyableLink(url);
  return [
    [{ text: "📅 Book the decision call", url }],
    ...(link ? [[{ text: "🔗 Copy link", copy_text: { text: link } }]] : []),
    [disqualifyButton(lead.id)],
  ];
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

  return await sendTelegramMessage(text, {
    button: { text: "📅 Book the decision call", url: bookingLink(lead) },
    copyLink: true,
    extraButtons: [disqualifyButton(lead.id)],
  });
}