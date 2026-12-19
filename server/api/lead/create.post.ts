// import { prisma } from "../../../prisma/prisma";
// import { createOrUpdateContact } from "../../utils/active-campaign/contacts";

// export default defineEventHandler(async (event) => {
//   const body = await readBody(event);
//   // const {
//   //   phoneNumber,
//   //   userEmail,
//   //   firstName,
//   //   lastName,
//   //   quizComment,
//   //   sessionId,
//   //   timezone,
//   // } = body;

//   const {
//     phoneNumber, userEmail, firstName, lastName,
//     quizComment, sessionId, timezone,
//     ac = {},
//   } = body;

//   // const { ac = {}, consentEmail, consentSms } = body;

//   if (!sessionId) {
//     throw createError({
//       statusCode: 400,
//       statusMessage: "sessionId is required",
//     });
//   }

//   try {
//     let lead = await prisma.lead.findUnique({
//       where: { sessionId },
//     });

//     if (!lead) {
//       lead = await prisma.lead.create({
//         data: {
//           sessionId,
//           firstName: firstName || "UNDEFINED",
//           lastName: lastName || "UNDEFINED",
//           phone: phoneNumber || "UNDEFINED",
//           email: userEmail || null,
//           timezone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
//           quizComment: quizComment || "UNDEFINED",
//           status: "NEW",
//         },
//       });

//       await prisma.leadStatusHistory.create({
//         data: {
//           leadId: lead.id,
//           status: "NEW",
//           createdBy: "contact_submit",
//         },
//       });
//     } else {
//       const updateData: Record<string, any> = {
//         firstName: firstName || lead.firstName,
//         lastName: lastName || lead.lastName,
//         phone: phoneNumber || lead.phone,
//         email: userEmail || lead.email,
//         timezone: timezone || lead.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
//         quizComment: quizComment || lead.quizComment,
//       };

//       lead = await prisma.lead.update({
//         where: { id: lead.id },
//         data: updateData,
//       });
//     }

//     return {
//       statusCode: 200,
//       message: "Lead contact updated successfully",
//       lead,
//     };
//   } catch (err: any) {
//     console.error("Lead update failed:", err);
//     throw createError({
//       statusCode: 500,
//       statusMessage: `Failed to update lead contact: ${err?.message || err}`,
//     });
//   }
// });


// import { prisma } from "../../../prisma/prisma";
// import { syncContactWithDefaults } from "../../utils/active-campaign/contacts";

// export default defineEventHandler(async (event) => {
//   const body = await readBody(event);
//   const {
//     phoneNumber,
//     userEmail,
//     firstName,
//     lastName,
//     quizComment,
//     sessionId,
//     timezone,
//     ac = {},
//   } = body;

//   if (!sessionId) {
//     throw createError({
//       statusCode: 400,
//       statusMessage: "sessionId is required",
//     });
//   }

//   try {
//     let lead = await prisma.lead.findUnique({
//       where: { sessionId },
//     });

//     if (!lead) {
//       lead = await prisma.lead.create({
//         data: {
//           sessionId,
//           firstName: firstName || "UNDEFINED",
//           lastName: lastName || "UNDEFINED",
//           phone: phoneNumber || "UNDEFINED",
//           email: userEmail || null,
//           timezone:
//             timezone ||
//             Intl.DateTimeFormat().resolvedOptions().timeZone ||
//             "UTC",
//           quizComment: quizComment || "UNDEFINED",
//           status: "NEW",
//         },
//       });

//       await prisma.leadStatusHistory.create({
//         data: {
//           leadId: lead.id,
//           status: "NEW",
//           createdBy: "contact_submit",
//         },
//       });
//     } else {
//       const updateData: Record<string, any> = {
//         firstName: firstName || lead.firstName,
//         lastName: lastName || lead.lastName,
//         phone: phoneNumber || lead.phone,
//         email: userEmail || lead.email,
//         timezone:
//           timezone ||
//           lead.timezone ||
//           Intl.DateTimeFormat().resolvedOptions().timeZone ||
//           "UTC",
//         quizComment: quizComment || lead.quizComment,
//       };

//       lead = await prisma.lead.update({
//         where: { id: lead.id },
//         data: updateData,
//       });
//     }

//     // ─── ActiveCampaign ────────────────────────────────────────────────
//     // if (lead.email) {
//     //   try {
//     //     const { scheduledACall, ...acFields } = ac;

//     //     await createOrUpdateContact({
//     //       ...acFields,
//     //       email: lead.email,
//     //       firstName: firstName || undefined,
//     //       lastName: lastName || undefined,
//     //       phone: phoneNumber || undefined,
//     //       q5FreeText: quizComment || undefined,
//     //       ...(lead.status === "NEW" ? { scheduledACall: "NO" } : {}),
//     //     });
//     //   } catch (acErr: any) {
//     //     console.error("ActiveCampaign sync failed:", acErr?.message || acErr);
//     //   }
//     // }

//     if (lead.email) {
//       try {
//         const { scheduledACall, ...acFields } = ac;

//         await syncContactWithDefaults(
//         {
//           ...acFields,
//           email: lead.email,
//           firstName: firstName || undefined,
//           lastName: lastName || undefined,
//           phone: phoneNumber || undefined,
//           q5FreeText: quizComment || undefined,
//         }
//         );
//       } catch (acErr: any) {
//         console.error("ActiveCampaign sync failed:", acErr?.message || acErr);
//       }
//     }

//     return {
//       statusCode: 200,
//       message: "Lead contact updated successfully",
//       lead,
//     };
//   } catch (err: any) {
//     console.error("Lead update failed:", err);
//     throw createError({
//       statusCode: 500,
//       statusMessage: `Failed to update lead contact: ${err?.message || err}`,
//     });
//   }
// });


import { randomUUID } from "crypto";
import { prisma } from "../../../prisma/prisma";
import {
  syncContactWithDefaults,
  applyLaneTag,
  addTagToContact,
} from "../../utils/active-campaign/contacts";
import {
  computeLane,
  OPTION_LABELS,
  buildAttributionData,
  type Lane,
} from "../../utils/application";
import { notifyQualifiedLead } from "../../utils/telegram/messageVito";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// sales statuses (BOOKED, CLOSED_WON ...) are never overwritten by a re-application
const OVERWRITABLE_STATUSES = [
  "NEW",
  "IN_PROGRESS",
  "COMPLETED",
  "ABANDONED",
  "DISQUALIFIED_QUIZ",
  "LONG_RUNWAY",
];

const clean = (v?: string | null) => (v && v !== "UNDEFINED" ? v : undefined);

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const {
    phoneNumber,
    userEmail,
    firstName,
    lastName,
    workSituation, // legacy fallback only
    quizComment, // legacy fallback only
    sessionId,
    timezone,
    ac = {},
    attribution = {},
    consentEmail,
    consentSms,
    consentSmsText,
    quizCompleted,
    breakdownRequested,
  } = body;

  if (!sessionId) {
    throw createError({ statusCode: 400, statusMessage: "sessionId is required" });
  }

  const email =
    typeof userEmail === "string" && userEmail.trim()
      ? userEmail.trim().toLowerCase()
      : null;
  if (email && !EMAIL_RE.test(email)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid email" });
  }

  const isFinal = quizCompleted === true;
  const isBreakdown = breakdownRequested === true;
  const isContactSubmit = !isFinal && !isBreakdown;
  const tz = timezone || "UTC";

  try {
    // ─── 1. Find the lead (a repeat application by the same email overwrites) ──
    const [bySession, byEmail] = await Promise.all([
      prisma.lead.findUnique({ where: { sessionId } }),
      email
        ? prisma.lead.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
          })
        : Promise.resolve(null),
    ]);

    let lead: any = null;
    let sessionForLead: string = sessionId;

    if (byEmail) {
      lead = byEmail;
      if (bySession && bySession.id !== byEmail.id) {
        // session is unique: free it, the email owner takes it over
        await prisma.lead.update({
          where: { id: bySession.id },
          data: { sessionId: null },
        });
      }
    } else if (bySession) {
      if (bySession.email && email && bySession.email.toLowerCase() !== email) {
        // someone else on the same browser: never overwrite another person's lead
        sessionForLead = randomUUID();
      } else {
        lead = bySession;
      }
    }

    const attrData = buildAttributionData(attribution);

    // ─── 2. Create ──────────────────────────────────────────────────────────
    if (!lead) {
      if (!email) {
        throw createError({ statusCode: 400, statusMessage: "email is required" });
      }
      try {
        lead = await prisma.lead.create({
          data: {
            sessionId: sessionForLead,
            firstName: firstName?.trim() || "UNDEFINED",
            lastName: lastName?.trim() || "",
            phone: phoneNumber?.trim() || "UNDEFINED",
            email,
            timezone: tz,
            applicationVersion: 2,
            leadCreatedAt: new Date(),
            status: "NEW",
            ...attrData,
          },
        });
        await prisma.leadStatusHistory.create({
          data: { leadId: lead.id, status: "NEW", createdBy: "contact_submit" },
        });
      } catch (createErr: any) {
        // parallel request created it first
        if (createErr?.code !== "P2002") throw createErr;
        lead = await prisma.lead.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
        });
        if (!lead) throw createErr;
      }
    }

    // ─── 3. Update (contact, consent, retake reset) ─────────────────────────
    const data: Record<string, any> = {
      applicationVersion: 2,
      firstName: firstName?.trim() || lead.firstName,
      lastName: lastName?.trim() || lead.lastName,
      phone: phoneNumber?.trim() || lead.phone,
      email: email || lead.email,
      timezone: tz || lead.timezone,
    };
    if (lead.sessionId !== sessionForLead) data.sessionId = sessionForLead;
    if (!lead.leadCreatedAt) data.leadCreatedAt = new Date();
    if (!lead.utmSource) Object.assign(data, attrData); // first touch wins

    // the person starts the application again: old answers are overwritten
    if (isContactSubmit && lead.quizCompletedAt) {
      await prisma.quizAnswer.deleteMany({ where: { leadId: lead.id } });
      Object.assign(data, {
        q1RemoteStatus: null,
        q3Investment: null,
        q4Timeline: null,
        q5DecisionMaker: null,
        q6WorkIncome: null,
        q7FitStatement: null,
        q4FinancialReadiness: null,
        financingFlag: false,
        qualified: false,
        quizCompletedAt: null,
        completedAt: null,
        quizStartedAt: null,
        lastStep: 0,
        quizComment: "UNDEFINED",
        quizAttempts: { increment: 1 },
        qualifiedNotifiedAt: null,
        // lane / status stay until the new result overwrites them
      });
    }

    if (isContactSubmit) {
      if (typeof consentEmail === "boolean") data.consentEmail = consentEmail;
      if (typeof consentSms === "boolean") {
        data.consentSms = consentSms;
        if (consentSms) {
          data.consentSmsAt = new Date();
          data.consentSmsText =
            typeof consentSmsText === "string" ? consentSmsText.slice(0, 500) : null;
          data.consentIp = getRequestIP(event, { xForwardedFor: true }) || null;
          data.consentUserAgent = (getHeader(event, "user-agent") || "").slice(0, 500) || null;
        }
      }
    }

    if (isBreakdown) data.breakdownRequestedAt = new Date();

    lead = await prisma.lead.update({ where: { id: lead.id }, data });

    // ─── 4. Final submit (Q7): lane is computed here, never trusted from the client
    let lane: Lane | null = null;
    const previousLane = lead.lane as string | null;

    if (isFinal) {
      // q1 is flushed through /api/quiz; fall back to the contact-step payload
      const q1 =
        lead.q1RemoteStatus ||
        (OPTION_LABELS.work_situation?.[ac.q1] ? ac.q1 : null);

      lane = computeLane({ q1, q3: lead.q3Investment, q4: lead.q4Timeline });
      if (!lane) {
        throw createError({ statusCode: 409, statusMessage: "Application is incomplete" });
      }

      const now = new Date();
      const nextStatus =
        lane === "app-qualified"
          ? "NEW"
          : lane === "app-long-runway"
            ? "LONG_RUNWAY"
            : "DISQUALIFIED_QUIZ";

      const q6 = lead.q6WorkIncome || workSituation?.trim();
      const q7 = lead.q7FitStatement || quizComment?.trim();
      const note = [
        q6 && `Work & income: ${q6}`,
        lead.q5DecisionMaker && `Who else decides: ${lead.q5DecisionMaker}`,
        q7 && `Why a fit: ${q7}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const finalData: Record<string, any> = {
        lane,
        qualified: lane === "app-qualified",
        quizCompletedAt: lead.quizCompletedAt ?? now,
        completedAt: now,
      };
      if (!lead.q1RemoteStatus && q1) finalData.q1RemoteStatus = q1;
      if (note) finalData.quizComment = note;
      if (OVERWRITABLE_STATUSES.includes(lead.status) && lead.status !== nextStatus) {
        finalData.status = nextStatus;
      }

      lead = await prisma.lead.update({ where: { id: lead.id }, data: finalData });

      if (finalData.status) {
        await prisma.leadStatusHistory.create({
          data: { leadId: lead.id, status: finalData.status, createdBy: "application_submit" },
        });
      }
    }

    // ─── 5. ActiveCampaign + Telegram (failures here never break the submit) ──
    const acTask = async () => {
      if (!lead.email) return;
      try {
        const contact = await syncContactWithDefaults({
          email: lead.email,
          firstName: clean(lead.firstName),
          lastName: clean(lead.lastName),
          phone: clean(lead.phone),
          q1: lead.q1RemoteStatus ?? undefined,
          investment: lead.q3Investment ?? undefined,
          financingFlag: lead.q3Investment ? lead.financingFlag : undefined,
          timeline: lead.q4Timeline ?? undefined,
          decisionMaker: lead.q5DecisionMaker ?? undefined,
          workIncome: lead.q6WorkIncome ?? undefined,
          fitStatement: lead.q7FitStatement ?? undefined,
          lane: lane ?? undefined,
          smsConsent:
            isContactSubmit && typeof consentSms === "boolean"
              ? consentSms
                ? "YES"
                : "NO"
              : undefined,
          utmSource: ac.utmSource,
          utmMedium: ac.utmMedium,
          utmCampaign: ac.utmCampaign,
          utmContent: ac.utmContent,
          fbclid: ac.fbclid,
          fbc: ac.fbc,
          fbp: ac.fbp,
          referrer: ac.referrer,
          landingPage: ac.landingPage,
          completed: isFinal
            ? "YES"
            : isContactSubmit
              ? "NO"
              : undefined,
          lastSeen: isFinal
            ? new Date().toISOString()
            : undefined,
        });

        if (!contact?.id) return;

        if (contact.id !== lead.activeCampaignContactId) {
          await prisma.lead.update({
            where: { id: lead.id },
            data: { activeCampaignContactId: contact.id },
          });
          // first time this lead reaches AC: source tag
          await addTagToContact(
            contact.id,
            `source-${(lead.utmSource || "direct").toLowerCase()}`,
          );
        }

        // retag only when the result changed, so a repeat of the same result
        // does not re-trigger the automations
        if (isFinal && lane && lane !== previousLane) {
          await applyLaneTag(contact.id, lane);
        }
        if (isBreakdown) {
          await addTagToContact(contact.id, "breakdown-requested");
        }
      } catch (acErr: any) {
        console.error("ActiveCampaign sync failed:", acErr?.message || acErr);
      }
    };

    const telegramTask = async () => {
      if (!isFinal || lane !== "app-qualified") return;
      // atomic claim: a duplicate request cannot send a second alert
      const claim = await prisma.lead.updateMany({
        where: { id: lead.id, qualifiedNotifiedAt: null },
        data: { qualifiedNotifiedAt: new Date() },
      });
      if (claim.count !== 1) return;
      try {
        const alert = await notifyQualifiedLead(lead);
        // Save the alert's message_id so the Fresh Start calculator reply can
        // thread under it. Defensive: a failure here must not undo the alert
        // or the claim above, so it is swallowed separately.
        if (alert?.messageId) {
          try {
            await prisma.lead.update({
              where: { id: lead.id },
              data: { telegramAlertMessageId: alert.messageId },
            });
          } catch (saveErr: any) {
            console.error(
              "Saving telegramAlertMessageId failed:",
              saveErr?.message || saveErr,
            );
          }
        }
      } catch (tgErr: any) {
        console.error("Telegram alert failed:", tgErr?.message || tgErr);
        await prisma.lead.update({
          where: { id: lead.id },
          data: { qualifiedNotifiedAt: null }, // allow a retry on the next submit
        });
      }
    };

    await Promise.allSettled([acTask(), telegramTask()]);

    // never return the whole lead: the lookup is by email, anyone could read it
    return {
      statusCode: 200,
      message: "Lead updated successfully",
      ok: true,
      sessionId: lead.sessionId,
      leadId: lead.id,
    };
  } catch (err: any) {
    if (err?.statusCode) throw err;
    console.error("Lead update failed:", err);
    throw createError({
      statusCode: 500,
      statusMessage: `Failed to update lead: ${err?.message || err}`,
    });
  }
});