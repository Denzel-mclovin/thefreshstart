/**
 * server/api/calculator.post.ts — Fresh Start Q3 calculator.
 *
 * 1. Recomputes the result on the server (never trusts numbers from the page).
 * 2. Writes the calc_* fields to the lead's ActiveCampaign contact.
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
 *   CALC_AC_FIELD_IDS  JSON mapping the field names to their numeric AC ids, e.g.
 *     {"calc_state":"62","calc_income":"63","calc_monthly_cost":"64",
 *      "calc_federal_saved":"66","calc_state_tax_now":"67"}
 *     When unset, or a given id is missing, that field is simply skipped.
 */
import { calculateQ3, formatTelegramQ3, parseMoney } from "../../utils/freshStartCalculator";
import { prisma } from "../../prisma/prisma";
import { activeCampaign } from "../utils/activeCampaingClient";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const sessionId = String(body.sessionId ?? "").trim();
  const leadId = String(body.leadId ?? "").trim();
  const input = {
    state: String(body.state ?? "").trim().slice(0, 4),
    annualIncome: parseMoney(body.annualIncome),
    monthlyCost: parseMoney(body.monthlyCost),
  };
  if ((!sessionId && !leadId) || !input.state || Number.isNaN(input.annualIncome)) {
    throw createError({ statusCode: 400, statusMessage: "Bad input" });
  }
  // Monthly cost is optional data; normalise a blank/invalid entry to 0.
  if (Number.isNaN(input.monthlyCost)) input.monthlyCost = 0;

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

  const result = calculateQ3(input);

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
  input: { state: string; annualIncome: number; monthlyCost: number },
  r: ReturnType<typeof calculateQ3>,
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
    calc_state: r.stateName ?? input.state,
    calc_income: String(input.annualIncome),
    calc_monthly_cost: String(input.monthlyCost),
    calc_federal_saved: String(r.federalSaved),
    calc_state_tax_now: r.stateTaxNow === null ? "" : String(r.stateTaxNow),
  };

  const fieldValues = Object.entries(values)
    .filter(([key]) => ids[key])
    .map(([key, value]) => ({ field: ids[key], value }));

  // Nothing to write until the calc_* field ids are configured.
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
  input: { state: string; annualIncome: number; monthlyCost: number },
  r: ReturnType<typeof calculateQ3>,
) {
  const config = useRuntimeConfig();
  const token = (config as any).tgBotToken as string | undefined;
  const chatId = String((config as any).tgChatId || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)[0];
  if (!token || !chatId) return;

  const api = `https://api.telegram.org/bot${token}`;
  const text = formatTelegramQ3(lead.firstName, input, r);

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
