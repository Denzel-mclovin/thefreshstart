import { prisma } from "../../../prisma/prisma";
import {
  updateContact,
  findContactByEmail,
} from "../../utils/active-campaign/contacts";
import { leadButtons, disqualifyButton } from "../../utils/telegram/messageVito";
// ../../utils/telegram/messageVito

const DQ_STATUS = "DISQUALIFIED_QUIZ";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();

  // only Telegram knows this secret (it is set in setWebhook)
  const secret = getHeader(event, "x-telegram-bot-api-secret-token");
  if (!config.tgWebhookSecret || secret !== config.tgWebhookSecret) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const query = (await readBody(event))?.callback_query;
  const match = /^dq:(ask|yes|no):(.+)$/.exec(query?.data || "");
  if (!match || !query.message) return { ok: true };

  const [, action, leadId] = match;
  const chatId = String(query.message.chat.id);
  const messageId = query.message.message_id;

  const tg = async (method: string, payload: Record<string, unknown>) => {
    try {
      await $fetch(`https://api.telegram.org/bot${config.tgBotToken}/${method}`, {
        method: "POST",
        body: payload,
        timeout: 8000,
      });
    } catch (err: any) {
      console.error(`Telegram ${method} failed:`, err?.data?.description || err?.message);
    }
  };
  const answer = (text?: string) =>
    tg("answerCallbackQuery", { callback_query_id: query.id, text });
  const setButtons = (rows: unknown[]) =>
    tg("editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: messageId,
      reply_markup: { inline_keyboard: rows },
    });
  const reply = (text: string) =>
    tg("sendMessage", {
      chat_id: chatId,
      text,
      reply_parameters: { message_id: messageId },
    });

  const allowed = String(config.tgChatId || "").split(",").map((s) => s.trim());
  if (!allowed.includes(chatId)) {
    await answer("Not allowed");
    return { ok: true };
  }

  try {
    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) {
      await answer("Lead not found");
      return { ok: true };
    }

    // step 1: ask for confirmation, so a stray tap changes nothing
    if (action === "ask") {
      await answer();
      await setButtons([
        [{ text: "✅ Yes, disqualify", callback_data: `dq:yes:${leadId}` }],
        [{ text: "↩️ Cancel", callback_data: `dq:no:${leadId}` }],
      ]);
      return { ok: true };
    }

    if (action === "no") {
      await answer("Cancelled");
      await setButtons(leadButtons(lead));
      return { ok: true };
    }

    if (lead.status === "CLOSED_WON") {
      await answer("This lead is already a client");
      await setButtons(leadButtons(lead));
      return { ok: true };
    }

    await answer("Working…");

    const changed = await prisma.lead.updateMany({
      where: { id: lead.id, status: { not: DQ_STATUS } },
      data: { status: DQ_STATUS, qualified: false },
    });
    if (changed.count === 1) {
      await prisma.leadStatusHistory.create({
        data: {
          leadId: lead.id,
          status: DQ_STATUS,
          createdBy: "telegram_disqualify",
        },
      });
    }

    // ─── ActiveCampaign ─────────────────────────────────────────────────────
    try {
      const contactId =
        lead.activeCampaignContactId ||
        (lead.email ? (await findContactByEmail(lead.email))?.id : undefined);
      if (!contactId) throw new Error("contact not found");

      await updateContact(contactId, { lastSeen: new Date().toISOString() });
    } catch (acErr: any) {
      console.error("AC disqualify failed:", acErr?.message || acErr);
      await setButtons([[disqualifyButton(lead.id)]]); // tap again to retry
      await reply("⚠️ Saved in our database, but ActiveCampaign failed. Tap the button to retry.");
      return { ok: true };
    }

    await setButtons([]);
    const by = query.from?.username ? `@${query.from.username}` : query.from?.first_name;
    await reply(`🚫 Lead disqualified by ${by || "unknown"}`);
  } catch (err: any) {
    console.error("Telegram webhook failed:", err?.message || err);
    await reply("⚠️ Could not disqualify the lead. Please try again.");
  }

  // always 200, otherwise Telegram keeps re-sending the same update
  return { ok: true };
});