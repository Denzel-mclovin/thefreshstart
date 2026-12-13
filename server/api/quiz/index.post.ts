// import { prisma } from "../../../prisma/prisma";
// import { randomUUID } from "crypto";

// function mapQ4ToCode(val: string): "A" | "B" | "C" | "D" {
//   const norm = val.trim().toLowerCase();
//   if (norm === "a" || norm === "yes") return "A";
//   if (norm === "b" || norm === "week") return "B";
//   if (norm === "c" || norm === "affirm") return "C";
//   if (norm === "d" || norm === "no") return "D";
//   return "A";
// }

// function resolveTrafficSource(utmSource?: string, fbclid?: string | null): "PAID" | "EMAIL_LIST" | "ORGANIC" | "OTHER" {
//   const src = (utmSource || "").toLowerCase();
//   if (fbclid || src === "meta" || src === "facebook" || src === "instagram") return "PAID";
//   if (src.includes("email")) return "EMAIL_LIST";
//   if (src === "google" || src === "organic") return "ORGANIC";
//   return "OTHER";
// }

// export default defineEventHandler(async (event) => {
//   const body = await readBody(event);
//   const {
//     sessionId,
//     questionId,
//     question,
//     answer,
//     attribution = {},
//     q5FreeText,
//   } = body;

//   if (!questionId || !question || answer === undefined) {
//     if (questionId > 5) return;
//     throw createError({
//       statusCode: 400,
//       statusMessage: "Missing required fields",
//     });
//   }

//   try {
//     let leadSessionId = sessionId;
//     if (!leadSessionId) {
//       leadSessionId = randomUUID();
//     }

//     const trafficSource = resolveTrafficSource(attribution.utm_source, attribution.fbclid);

//     // Initial lead data with first-touch attribution fallbacks
//     const initialAttributionData = {
//       utmSource: attribution.utm_source || "direct",
//       utmMedium: attribution.utm_medium || "direct",
//       utmCampaign: attribution.utm_campaign || "direct",
//       utmContent: attribution.utm_content || "direct",
//       utmTerm: attribution.utm_term || null,
//       fbclid: attribution.fbclid || null,
//       fbc: attribution.fbc || null,
//       fbp: attribution.fbp || null,
//       referrer: attribution.referrer || "direct",
//       landingPage: attribution.landing_page || "/",
//       trafficSource,
//       firstVisitAt: attribution.ts_first_visit ? new Date(attribution.ts_first_visit) : new Date(),
//     };

//     let lead = await prisma.lead.findUnique({
//       where: { sessionId: leadSessionId },
//     });

//     if (!lead) {
//       lead = await prisma.lead.create({
//         data: {
//           sessionId: leadSessionId,
//           lastStep: questionId,
//           ...initialAttributionData,
//           status: "NEW",
//         },
//       });

//       // Append initial status history
//       await prisma.leadStatusHistory.create({
//         data: {
//           leadId: lead.id,
//           status: "NEW",
//           createdBy: "quiz_init",
//         },
//       });
//     }

//     // Save individual question answer into QuizAnswer table
//     await prisma.quizAnswer.upsert({
//       where: {
//         leadId_questionId: {
//           leadId: lead.id,
//           questionId,
//         },
//       },
//       update: {
//         answer: String(answer),
//       },
//       create: {
//         leadId: lead.id,
//         questionId,
//         question,
//         answer: String(answer),
//       },
//     });

//     const leadUpdates: Record<string, any> = {
//       lastStep: Math.max(lead.lastStep, questionId),
//     };

//     if (!lead.utmSource && initialAttributionData.utmSource) {
//       Object.assign(leadUpdates, initialAttributionData);
//     }

//     if (questionId === 1) {
//       if (!lead.quizStartedAt) leadUpdates.quizStartedAt = new Date();
//       leadUpdates.q1RemoteStatus = String(answer);
//     } else if (questionId === 2) {
//       leadUpdates.q2TimeCommitment = String(answer);
//     } else if (questionId === 3) {
//       leadUpdates.q3Autonomy = String(answer);
//     } else if (questionId === 4) {
//       const code = mapQ4ToCode(String(answer));
//       const financingFlag = code === "C";
//       const newStatus = code === "D" ? "DISQUALIFIED_QUIZ" : "NEW";

//       if (!lead.leadCreatedAt) leadUpdates.leadCreatedAt = new Date();
//       leadUpdates.q4FinancialReadiness = code;
//       leadUpdates.financingFlag = financingFlag;
//       leadUpdates.status = newStatus;

//       await prisma.leadStatusHistory.create({
//         data: {
//           leadId: lead.id,
//           status: newStatus,
//           createdBy: "quiz_q4",
//         },
//       });
//     } else if (questionId === 5) {
//       // Q5 is ts_quiz_completed!
//       if (!lead.quizCompletedAt) leadUpdates.quizCompletedAt = new Date();
//       leadUpdates.q5ConcernCode = String(answer);
//       if (q5FreeText) leadUpdates.q5ConcernFreetext = String(q5FreeText);
//     }

//     const updatedLead = await prisma.lead.update({
//       where: { id: lead.id },
//       data: leadUpdates,
//     });

//     return {
//       success: true,
//       sessionId: updatedLead.sessionId,
//       leadId: updatedLead.id,
//       leadCreatedAt: updatedLead.leadCreatedAt,
//       status: updatedLead.status,
//     };
//   } catch (err: any) {
//     console.error("Error saving quiz step:", err);
//     return {
//       success: false,
//       error: err instanceof Error ? err.message : "Unknown error",
//       statusCode: 500,
//     };
//   }
// });

import { prisma } from "../../../prisma/prisma";
import { randomUUID } from "crypto";
import { syncContact } from "../../utils/active-campaign/contacts";
import {
  QUESTION_KEYS,
  OPTION_LABELS,
  FINANCIAL_CODE,
  buildAttributionData,
} from "../../utils/application";

// ─── Legacy (old 5-question quiz), kept so already-open pages keep working ──
function mapQ4ToCode(val: string): "A" | "B" | "C" | "D" {
  const norm = val.trim().toLowerCase();
  if (norm === "a" || norm === "yes") return "A";
  if (norm === "b" || norm === "week") return "B";
  if (norm === "c" || norm === "affirm") return "C";
  if (norm === "d" || norm === "no") return "D";
  return "A";
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const {
    sessionId,
    questionId,
    question,
    answer,
    questionKey,
    attribution = {},
    q5FreeText,
  } = body;

  if (
    !questionId ||
    !question ||
    answer === undefined ||
    answer === null ||
    String(answer).trim() === ""
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields",
    });
  }

  // ══════════════════════════════════════════════════════════════════════
  // NEW: 7-step application. The lead already exists (created at Q2).
  // ══════════════════════════════════════════════════════════════════════
  if (questionKey) {
    if (!sessionId) {
      throw createError({ statusCode: 400, statusMessage: "sessionId is required" });
    }
    if (QUESTION_KEYS[Number(questionId)] !== questionKey) {
      throw createError({ statusCode: 400, statusMessage: "Unknown question" });
    }

    const value = String(answer).trim().slice(0, 1000);
    const allowed = OPTION_LABELS[questionKey];
    if (allowed && !allowed[value]) {
      throw createError({ statusCode: 400, statusMessage: "Invalid option" });
    }

    try {
      const lead = await prisma.lead.findUnique({ where: { sessionId } });
      if (!lead) {
        throw createError({ statusCode: 404, statusMessage: "Lead not found for session" });
      }

      // overwrite semantics: one row per (lead, question)
      await prisma.quizAnswer.upsert({
        where: { leadId_questionId: { leadId: lead.id, questionId } },
        update: { answer: value, question, questionKey },
        create: { leadId: lead.id, questionId, question, questionKey, answer: value },
      });

      const data: Record<string, any> = {
        applicationVersion: 2,
        lastStep: Math.max(lead.lastStep, questionId),
      };
      const ac: Record<string, any> = {};

      switch (questionKey) {
        case "work_situation":
          if (!lead.quizStartedAt) data.quizStartedAt = new Date();
          data.q1RemoteStatus = value;
          ac.q1 = value;
          break;
        case "investment":
          data.q3Investment = value;
          data.q4FinancialReadiness = FINANCIAL_CODE[value]; // legacy column for the admin
          data.financingFlag = value === "finance";
          ac.investment = value;
          ac.financingFlag = value === "finance";
          break;
        case "timeline":
          data.q4Timeline = value;
          ac.timeline = value;
          break;
        case "decision_maker":
          data.q5DecisionMaker = value;
          ac.decisionMaker = value;
          break;
        case "work_income":
          data.q6WorkIncome = value;
          ac.workIncome = value;
          break;
        case "fit_statement":
          data.q7FitStatement = value;
          ac.fitStatement = value;
          break;
      }

      const updated = await prisma.lead.update({ where: { id: lead.id }, data });

      // each answer is written to ActiveCampaign on its own submit
      if (updated.email) {
        try {
          await syncContact({ email: updated.email, ...ac });
        } catch (acErr: any) {
          console.error("ActiveCampaign answer sync failed:", acErr?.message || acErr);
        }
      }

      return {
        success: true,
        sessionId: updated.sessionId,
        leadId: updated.id,
        leadCreatedAt: updated.leadCreatedAt,
        status: updated.status,
      };
    } catch (err: any) {
      if (err?.statusCode) throw err; // 4xx created above
      console.error("Error saving application step:", err);
      return {
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
        statusCode: 500,
      };
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  // LEGACY flow (no questionKey): unchanged behaviour
  // ══════════════════════════════════════════════════════════════════════
  try {
    const leadSessionId = sessionId || randomUUID();
    const initialAttributionData = buildAttributionData(attribution);

    let lead = await prisma.lead.findUnique({ where: { sessionId: leadSessionId } });

    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          sessionId: leadSessionId,
          lastStep: questionId,
          ...initialAttributionData,
          status: "NEW",
        },
      });
      await prisma.leadStatusHistory.create({
        data: { leadId: lead.id, status: "NEW", createdBy: "quiz_init" },
      });
    }

    await prisma.quizAnswer.upsert({
      where: { leadId_questionId: { leadId: lead.id, questionId } },
      update: { answer: String(answer) },
      create: { leadId: lead.id, questionId, question, answer: String(answer) },
    });

    const leadUpdates: Record<string, any> = {
      lastStep: Math.max(lead.lastStep, questionId),
    };

    if (!lead.utmSource && initialAttributionData.utmSource) {
      Object.assign(leadUpdates, initialAttributionData);
    }

    if (questionId === 1) {
      if (!lead.quizStartedAt) leadUpdates.quizStartedAt = new Date();
      leadUpdates.q1RemoteStatus = String(answer);
    } else if (questionId === 2) {
      leadUpdates.q2TimeCommitment = String(answer);
    } else if (questionId === 3) {
      leadUpdates.q3Autonomy = String(answer);
    } else if (questionId === 4) {
      const code = mapQ4ToCode(String(answer));
      const newStatus = code === "D" ? "DISQUALIFIED_QUIZ" : "NEW";
      if (!lead.leadCreatedAt) leadUpdates.leadCreatedAt = new Date();
      leadUpdates.q4FinancialReadiness = code;
      leadUpdates.financingFlag = code === "C";
      leadUpdates.status = newStatus;
      await prisma.leadStatusHistory.create({
        data: { leadId: lead.id, status: newStatus, createdBy: "quiz_q4" },
      });
    } else if (questionId === 5) {
      if (!lead.quizCompletedAt) leadUpdates.quizCompletedAt = new Date();
      leadUpdates.q5ConcernCode = String(answer);
      if (q5FreeText) leadUpdates.q5ConcernFreetext = String(q5FreeText);
    }

    const updatedLead = await prisma.lead.update({
      where: { id: lead.id },
      data: leadUpdates,
    });

    return {
      success: true,
      sessionId: updatedLead.sessionId,
      leadId: updatedLead.id,
      leadCreatedAt: updatedLead.leadCreatedAt,
      status: updatedLead.status,
    };
  } catch (err: any) {
    console.error("Error saving quiz step:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
      statusCode: 500,
    };
  }
});