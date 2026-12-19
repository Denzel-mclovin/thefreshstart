/**
 * server/api/calculator.post.ts — Fresh Start qualified-screen calculator.
 *
 * 1. Recomputes the result on the server (never trusts numbers from the page).
 * 2. Writes the six calc_* fields to the lead's ActiveCampaign contact.
 * 3. Replies to the lead's Telegram alert, or edits that reply on a recalculation.
 *
 * Adapted to this app:
 *   - The lead is found by sessionId (the `quiz_session` cookie = Lead.sessionId),
 *     the same key the quiz already uses. leadId is accepted as a fallback.
 *   - ActiveCampaign goes through the existing `activeCampaign` client and the
 *     already-configured ACTIVE_CAMPAIGN_URL / ACTIVE_CAMPAIGN_API_KEY.
 *   - Telegram reuses the existing TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID. The
 *     reply threads under the alert in the primary (first) configured chat.
 *
 * Extra env var (optional until the AC fields exist):
 *   CALC_AC_FIELD_IDS  JSON mapping the six field names to their numeric AC ids,
 *     e.g. {"calc_location":"62","calc_state":"63","calc_monthly_cost":"64",
 *           "calc_income":"65","calc_low":"66","calc_high":"67"}
 *     When unset, or a given id is missing, that field is simply skipped.
 */
import { calculate, formatTelegram, parseMoney } from "../../utils/freshStartCalculator";
import { prisma } from "../../prisma/prisma";
import { activeCampaign } from "../utils/activeCampaingClient";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const sessionId = String(body.sessionId ?? "").trim();
  const leadId = String(body.leadId ?? "").trim();
  const input = {
    location: String(body.location ?? "").slice(0, 120),
    monthlyCost: parseMoney(body.monthlyCost),
    annualIncome: parseMoney(body.annualIncome),
  };
  if (
    (!sessionId && !leadId) ||
    Number.isNaN(input.monthlyCost) ||
    Number.isNaN(input.annualIncome)
  ) {
    throw createError({ statusCode: 400, statusMessage: "Bad input" });
  }

  const lead = await prisma.lead.findFirst({
    where: sessionId ? { sessionId } : { id: leadId },
    select: {
      id: true,
      email: true,
      firstName: true,
      telegramAlertMessageId: true,
      telegramCalcMessageId: true,
    },
  });
  if (!lead) throw createError({ statusCode: 404, statusMessage: "Lead not found" });

  const result = calculate(input);

  // Both side effects are best-effort: the lead already saw their numbers in the
  // browser, so a failure to sync must not surface as an error.
  await Promise.allSettled([
    writeActiveCampaign(lead.email, input, result),
    replyOnTelegram(lead, input, result),
  ]);

  return { ok: true };
});

async function writeActiveCampaign(
  email: string | null,
  input: { location: string; monthlyCost: number; annualIncome: number },
  r: ReturnType<typeof calculate>,
) {
  if (!email) return;
  const config = useRuntimeConfig();
  let ids: Record<string, string> = {};
  try {
    ids = JSON.parse((config as any).calcAcFieldIds || "{}");
  } catch {
    ids = {};
  }

  const values: Record<string, string> = {
    calc_location: input.location,
    calc_state: r.state ?? "",
    calc_monthly_cost: String(input.monthlyCost),
    calc_income: String(input.annualIncome),
    calc_low: r.low === null ? "" : String(r.low),
    calc_high: r.high === null ? "" : String(r.high),
  };

  const fieldValues = Object.entries(values)
    .filter(([key]) => ids[key])
    .map(([key, value]) => ({ field: ids[key], value }));

  // Nothing to write until the six calc_* field ids are configured.
  if (!fieldValues.length) return;

  await activeCampaign.post("contact/sync", {
    contact: { email, fieldValues },
  });
}

async function replyOnTelegram(
  lead: {
    id: string;
    firstName: string;
    telegramAlertMessageId: number | null;
    telegramCalcMessageId: number | null;
  },
  input: { location: string; monthlyCost: number; annualIncome: number },
  r: ReturnType<typeof calculate>,
) {
  const config = useRuntimeConfig();
  const token = (config as any).tgBotToken as string | undefined;
  const chatId = String((config as any).tgChatId || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)[0];
  if (!token || !chatId) return;

  const api = `https://api.telegram.org/bot${token}`;
  const text = formatTelegram(lead.firstName, input, r);

  if (lead.telegramCalcMessageId) {
    // Recalculation: edit the existing reply so Vito's chat doesn't fill up.
    await $fetch(`${api}/editMessageText`, {
      method: "POST",
      body: { chat_id: chatId, message_id: lead.telegramCalcMessageId, text },
    });
    return;
  }

  const sent = await $fetch<{ ok: boolean; result: { message_id: number } }>(
    `${api}/sendMessage`,
    {
      method: "POST",
      body: {
        chat_id: chatId,
        text,
        // Threads the numbers under the lead's qualified alert. If the alert id
        // is missing, the message still sends on its own.
        ...(lead.telegramAlertMessageId
          ? {
              reply_parameters: {
                message_id: lead.telegramAlertMessageId,
                allow_sending_without_reply: true,
              },
            }
          : {}),
      },
    },
  );

  if (sent?.ok) {
    await prisma.lead.update({
      where: { id: lead.id },
      data: { telegramCalcMessageId: sent.result.message_id },
    });
  }
}
