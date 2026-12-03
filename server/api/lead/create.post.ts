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


import { prisma } from "../../../prisma/prisma";
import { syncContactWithDefaults } from "../../utils/active-campaign/contacts";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const {
    phoneNumber,
    userEmail,
    firstName,
    lastName,
    quizComment,
    workSituation,
    sessionId,
    timezone,
    ac = {},
  } = body;

  if (!sessionId) {
    throw createError({
      statusCode: 400,
      statusMessage: "sessionId is required",
    });
  }
  const commentParts = [
    workSituation?.trim() ? `Work & income: ${workSituation.trim()}` : "",
    quizComment?.trim() ? `Homerun: ${quizComment.trim()}` : "",
  ].filter(Boolean);
  const combinedComment = commentParts.join("\n\n");

  try {
    /* 
    let lead = await prisma.lead.findUnique({
      where: { sessionId },
    });

    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          sessionId,
          firstName: firstName || "UNDEFINED",
          lastName: lastName || "UNDEFINED",
          phone: phoneNumber || "UNDEFINED",
          email: userEmail || null,
          timezone:
            timezone ||
            Intl.DateTimeFormat().resolvedOptions().timeZone ||
            "UTC",
          // quizComment: quizComment || "UNDEFINED",
          quizComment: combinedComment || "UNDEFINED",
          status: "NEW",
        },
      });

      await prisma.leadStatusHistory.create({
        data: {
          leadId: lead.id,
          status: "NEW",
          createdBy: "contact_submit",
        },
      });
    } else {
      const updateData: Record<string, any> = {
        firstName: firstName || lead.firstName,
        lastName: lastName || lead.lastName,
        phone: phoneNumber || lead.phone,
        email: userEmail || lead.email,
        timezone:
          timezone ||
          lead.timezone ||
          Intl.DateTimeFormat().resolvedOptions().timeZone ||
          "UTC",
        // quizComment: quizComment || lead.quizComment,
        quizComment: combinedComment || lead.quizComment,
      };

      lead = await prisma.lead.update({
        where: { id: lead.id },
        data: updateData,
      });
    }
    */

    const email = userEmail?.trim() || null;

    const findExistingLead = async () => {
      let found = await prisma.lead.findUnique({ where: { sessionId } });
      if (!found && email) {
        found = await prisma.lead.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
        });
      }
      return found;
    };

    let lead = await findExistingLead();
    let created = false;

    if (!lead) {
      try {
        lead = await prisma.lead.create({
          data: {
            sessionId,
            firstName: firstName || "UNDEFINED",
            lastName: lastName || "UNDEFINED",
            phone: phoneNumber || "UNDEFINED",
            email,
            timezone:
              timezone ||
              Intl.DateTimeFormat().resolvedOptions().timeZone ||
              "UTC",
            quizComment: combinedComment || "UNDEFINED",
            status: "NEW",
          },
        });
        created = true;

        await prisma.leadStatusHistory.create({
          data: {
            leadId: lead.id,
            status: "NEW",
            createdBy: "contact_submit",
          },
        });
      } catch (createErr: any) {
  
        if (createErr?.code !== "P2002" || created) throw createErr;
        lead = await findExistingLead();
        if (!lead) throw createErr;
      }
    }

    if (!lead) {
      throw new Error("Lead could not be created or found");
    }

    if (!created) {
      lead = await prisma.lead.update({
        where: { id: lead.id },
        data: {
          firstName: firstName || lead.firstName,
          lastName: lastName || lead.lastName,
          phone: phoneNumber || lead.phone,
          email: email || lead.email,
          timezone:
            timezone ||
            lead.timezone ||
            Intl.DateTimeFormat().resolvedOptions().timeZone ||
            "UTC",
          quizComment: combinedComment || lead.quizComment,
        },
      });
    }

    // ─── ActiveCampaign ────────────────────────────────────────────────
    // if (lead.email) {
    //   try {
    //     const { scheduledACall, ...acFields } = ac;

    //     await createOrUpdateContact({
    //       ...acFields,
    //       email: lead.email,
    //       firstName: firstName || undefined,
    //       lastName: lastName || undefined,
    //       phone: phoneNumber || undefined,
    //       q5FreeText: quizComment || undefined,
    //       ...(lead.status === "NEW" ? { scheduledACall: "NO" } : {}),
    //     });
    //   } catch (acErr: any) {
    //     console.error("ActiveCampaign sync failed:", acErr?.message || acErr);
    //   }
    // }

    if (lead.email) {
      try {
        const { scheduledACall, ...acFields } = ac;

        await syncContactWithDefaults(
        {
          ...acFields,
          email: lead.email,
          firstName: firstName || undefined,
          lastName: lastName || undefined,
          phone: phoneNumber || undefined,
          q5FreeText: quizComment || undefined,
        }
        );
      } catch (acErr: any) {
        console.error("ActiveCampaign sync failed:", acErr?.message || acErr);
      }
    }

    return {
      statusCode: 200,
      message: "Lead contact updated successfully",
      lead,
    };
  } catch (err: any) {
    console.error("Lead update failed:", err);
    throw createError({
      statusCode: 500,
      statusMessage: `Failed to update lead contact: ${err?.message || err}`,
    });
  }
});