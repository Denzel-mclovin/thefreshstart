// import { activeCampaign } from "../activeCampaingClient";
// import { ACTIVE_CAMPAIGN_FIELDS } from "./fields";

// type ActiveCampaignContact = {
//   id: string;
//   email: string;
//   firstName?: string;
//   lastName?: string;
//   phone?: string;
// };

// type ContactsResponse = {
//   contacts: ActiveCampaignContact[];
// };

// type ContactResponse = {
//   contact: ActiveCampaignContact;
// };

// type ContactData = {
//   email: string;
//   firstName?: string;
//   lastName?: string;
//   phone?: string;

//   q1?: string;
//   q2?: string;
//   q3?: string;
//   q4?: string;
//   q5?: string;
//   q5FreeText?: string;

//   financingFlag?: boolean;

//   utmSource?: string;
//   utmMedium?: string;
//   utmCampaign?: string;
//   utmContent?: string;

//   fbclid?: string;
//   fbc?: string;
//   fbp?: string;

//   referrer?: string;
//   landingPage?: string;
//   scheduledACall?: string;
//   missedACall?: string;
// };

// const isValidEmail = (email: string) => {
//   return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
// };

// const buildFieldValues = (data: ContactData) => {
//   const fields = [
//     [ACTIVE_CAMPAIGN_FIELDS.Q1_REMOTE_WORK, data.q1],
//     [ACTIVE_CAMPAIGN_FIELDS.Q2_TIME_COMMITMENT, data.q2],
//     [ACTIVE_CAMPAIGN_FIELDS.Q3_INDEPENDENT_DECISIONS, data.q3],
//     [ACTIVE_CAMPAIGN_FIELDS.Q4_FINANCIAL_READINESS, data.q4],
//     [ACTIVE_CAMPAIGN_FIELDS.Q5_RELOCATION_CONCERN, data.q5],
//     [ACTIVE_CAMPAIGN_FIELDS.Q5_CONCERN_FREE_TEXT, data.q5FreeText],
//     [
//       ACTIVE_CAMPAIGN_FIELDS.FINANCING_FLAG,
//       data.financingFlag !== undefined
//         ? String(data.financingFlag)
//         : undefined,
//     ],

//     [ACTIVE_CAMPAIGN_FIELDS.UTM_SOURCE, data.utmSource],
//     [ACTIVE_CAMPAIGN_FIELDS.UTM_MEDIUM, data.utmMedium],
//     [ACTIVE_CAMPAIGN_FIELDS.UTM_CAMPAIGN, data.utmCampaign],
//     [ACTIVE_CAMPAIGN_FIELDS.UTM_CONTENT, data.utmContent],

//     [ACTIVE_CAMPAIGN_FIELDS.FB_CLICK_ID, data.fbclid],
//     [ACTIVE_CAMPAIGN_FIELDS.FBC, data.fbc],
//     [ACTIVE_CAMPAIGN_FIELDS.FBP, data.fbp],

//     [ACTIVE_CAMPAIGN_FIELDS.REFERRER, data.referrer],
//     [ACTIVE_CAMPAIGN_FIELDS.LANDING_PAGE, data.landingPage],
//     [ACTIVE_CAMPAIGN_FIELDS.SCHEDULED_A_CALL, data.scheduledACall],
//     [ACTIVE_CAMPAIGN_FIELDS.MISSED_A_CALL, data.missedACall],


//   ];

//   return fields
//     .filter(([, value]) => value !== undefined && value !== null && value !== "")
//     .map(([field, value]) => ({
//       field,
//       value,
//     }));
// };

// export const getContacts = async () => {
//   const response = await activeCampaign.get("contacts") as ContactsResponse;

//   return response?.contacts || [];
// };

// export const findContactByEmail = async (email: string) => {
//   if (!isValidEmail(email)) {
//     throw new Error("Invalid email");
//   }

//   const response = await activeCampaign.get(
//     `contacts?filter[email]=${encodeURIComponent(email)}`
//   ) as ContactsResponse;

//   return (
//     response?.contacts?.find(
//       (contact) => contact.email?.toLowerCase() === email.toLowerCase()
//     ) || null
//   );
// };

// export const createContact = async (data: ContactData) => {
//   if (!isValidEmail(data.email)) {
//     throw new Error("Invalid email");
//   }

//   const fieldValues = buildFieldValues(data);

//   const response = await activeCampaign.post("contacts", {
//     contact: {
//       email: data.email,
//       firstName: data.firstName,
//       lastName: data.lastName,
//       phone: data.phone,
//       fieldValues,
//     },
//   }) as ContactResponse;

//   return response?.contact;
// };

// export const updateContact = async (
//   contactId: string,
//   data: Partial<ContactData>
// ) => {
//   if (data.email && !isValidEmail(data.email)) {
//     throw new Error("Invalid email");
//   }

//   const fieldValues = buildFieldValues(data as ContactData);

//   const contact: Record<string, any> = {};

//   if (data.email !== undefined) {
//     contact.email = data.email;
//   }

//   if (data.firstName !== undefined) {
//     contact.firstName = data.firstName;
//   }

//   if (data.lastName !== undefined) {
//     contact.lastName = data.lastName;
//   }

//   if (data.phone !== undefined) {
//     contact.phone = data.phone;
//   }

//   if (fieldValues.length) {
//     contact.fieldValues = fieldValues;
//   }

//   const response = await activeCampaign.put(
//     `contacts/${contactId}`,
//     {
//       contact,
//     }
//   ) as ContactResponse;

//   return response?.contact;
// };

// export const syncContact = async (data: ContactData) => {
//   if (!isValidEmail(data.email)) {
//     throw new Error("Invalid email");
//   }

//   const fieldValues = buildFieldValues(data);

//   const response = await activeCampaign.post("contact/sync", {
//     contact: {
//       email: data.email,
//       firstName: data.firstName,
//       lastName: data.lastName,
//       phone: data.phone,
//       fieldValues,
//     },
//   }) as ContactResponse;

//   return response?.contact;
// };

// export const createOrUpdateContact = async (data: ContactData) => {
//   return await syncContact(data);
// };

// export const syncContactWithDefaults = async (data: ContactData) => {
//   if (!isValidEmail(data.email)) {
//     throw new Error("Invalid email");
//   }

//   const { scheduledACall: _ignored, ...rest } = data;

//   let isNew = false;
//   try {
//     const existing = await findContactByEmail(data.email);
//     isNew = !existing;
//   } catch (err) {
//     console.error("AC contact lookup failed:", err);
//   }

//   return syncContact({
//     ...rest,
//     ...(isNew ? { scheduledACall: "NO", missedACall: "NO"  } : {}),
//   });
// };


import { activeCampaign } from "../activeCampaingClient";
import { ACTIVE_CAMPAIGN_FIELDS } from "./fields";
import { OPTION_LABELS } from "../application";

type ActiveCampaignContact = {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
};

type ContactsResponse = {
  contacts: ActiveCampaignContact[];
};

type ContactResponse = {
  contact: ActiveCampaignContact;
};

export const LANE_TAGS = [
  "app-qualified",
  "app-long-runway",
  "dq-remote",
  "dq-money",
] as const;

type ContactData = {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;

  // 7-step application
  q1?: string; // work situation (code)
  investment?: string; // $3,000 question (code)
  timeline?: string;
  decisionMaker?: string;
  workIncome?: string;
  fitStatement?: string;
  lane?: string;
  smsConsent?: string; // "yes" | "no"

  // legacy
  q2?: string;
  q3?: string;
  q4?: string;
  q5?: string;
  q5FreeText?: string;

  financingFlag?: boolean;

  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;

  fbclid?: string;
  fbc?: string;
  fbp?: string;

  referrer?: string;
  landingPage?: string;
  scheduledACall?: string;
  missedACall?: string;
  lastSeen?: string;
  completed?: "YES" | "NO";
};

const isValidEmail = (email: string) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const buildFieldValues = (data: ContactData) => {
  const fields = [
    [ACTIVE_CAMPAIGN_FIELDS.Q1_REMOTE_WORK, data.q1],
    // the $3,000 question lives in the same AC field as the old "q4"
    [ACTIVE_CAMPAIGN_FIELDS.Q4_FINANCIAL_READINESS, data.investment ?? data.q4],
    // radio field in AC: the option text must match the modal text exactly
    [
      ACTIVE_CAMPAIGN_FIELDS.TIMELINE,
      data.timeline ? OPTION_LABELS.timeline?.[data.timeline] ?? data.timeline : undefined,
    ],
    [ACTIVE_CAMPAIGN_FIELDS.DECISION_MAKER, data.decisionMaker],
    [ACTIVE_CAMPAIGN_FIELDS.WORK_INCOME, data.workIncome],
    [ACTIVE_CAMPAIGN_FIELDS.FIT_STATEMENT, data.fitStatement],
    [ACTIVE_CAMPAIGN_FIELDS.LANE, data.lane],
    [ACTIVE_CAMPAIGN_FIELDS.SMS_CONSENT, data.smsConsent],

    // legacy fields (old quiz), only sent if someone still passes them
    [ACTIVE_CAMPAIGN_FIELDS.Q2_TIME_COMMITMENT, data.q2],
    [ACTIVE_CAMPAIGN_FIELDS.Q3_INDEPENDENT_DECISIONS, data.q3],
    [ACTIVE_CAMPAIGN_FIELDS.Q5_RELOCATION_CONCERN, data.q5],
    [ACTIVE_CAMPAIGN_FIELDS.Q5_CONCERN_FREE_TEXT, data.q5FreeText],

    [
      ACTIVE_CAMPAIGN_FIELDS.FINANCING_FLAG,
      data.financingFlag !== undefined
        ? String(data.financingFlag)
        : undefined,
    ],

    [ACTIVE_CAMPAIGN_FIELDS.UTM_SOURCE, data.utmSource],
    [ACTIVE_CAMPAIGN_FIELDS.UTM_MEDIUM, data.utmMedium],
    [ACTIVE_CAMPAIGN_FIELDS.UTM_CAMPAIGN, data.utmCampaign],
    [ACTIVE_CAMPAIGN_FIELDS.UTM_CONTENT, data.utmContent],

    [ACTIVE_CAMPAIGN_FIELDS.FB_CLICK_ID, data.fbclid],
    [ACTIVE_CAMPAIGN_FIELDS.FBC, data.fbc],
    [ACTIVE_CAMPAIGN_FIELDS.FBP, data.fbp],

    [ACTIVE_CAMPAIGN_FIELDS.REFERRER, data.referrer],
    [ACTIVE_CAMPAIGN_FIELDS.LANDING_PAGE, data.landingPage],
    [ACTIVE_CAMPAIGN_FIELDS.SCHEDULED_A_CALL, data.scheduledACall],
    [ACTIVE_CAMPAIGN_FIELDS.MISSED_A_CALL, data.missedACall],
    [
      ACTIVE_CAMPAIGN_FIELDS.COMPLETED,
      data.completed,
    ],
    [
      ACTIVE_CAMPAIGN_FIELDS.LAST_SEEN,
      data.lastSeen,
    ],
  ];

  return fields
    // a field with an undefined id (not created in AC yet) is skipped, not sent
    .filter(
      ([field, value]) =>
        field !== undefined && value !== undefined && value !== null && value !== "",
    )
    .map(([field, value]) => ({
      field,
      value,
    }));
};

export const getContacts = async () => {
  const response = await activeCampaign.get("contacts") as ContactsResponse;

  return response?.contacts || [];
};

export const findContactByEmail = async (email: string) => {
  if (!isValidEmail(email)) {
    throw new Error("Invalid email");
  }

  const response = await activeCampaign.get(
    `contacts?filter[email]=${encodeURIComponent(email)}`
  ) as ContactsResponse;

  return (
    response?.contacts?.find(
      (contact) => contact.email?.toLowerCase() === email.toLowerCase()
    ) || null
  );
};

export const createContact = async (data: ContactData) => {
  if (!isValidEmail(data.email)) {
    throw new Error("Invalid email");
  }

  const fieldValues = buildFieldValues(data);

  const response = await activeCampaign.post("contacts", {
    contact: {
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      fieldValues,
    },
  }) as ContactResponse;

  return response?.contact;
};

export const updateContact = async (
  contactId: string,
  data: Partial<ContactData>
) => {
  if (data.email && !isValidEmail(data.email)) {
    throw new Error("Invalid email");
  }

  const fieldValues = buildFieldValues(data as ContactData);

  const contact: Record<string, any> = {};

  if (data.email !== undefined) {
    contact.email = data.email;
  }

  if (data.firstName !== undefined) {
    contact.firstName = data.firstName;
  }

  if (data.lastName !== undefined) {
    contact.lastName = data.lastName;
  }

  if (data.phone !== undefined) {
    contact.phone = data.phone;
  }

  if (fieldValues.length) {
    contact.fieldValues = fieldValues;
  }

  const response = await activeCampaign.put(
    `contacts/${contactId}`,
    {
      contact,
    }
  ) as ContactResponse;

  return response?.contact;
};

export const syncContact = async (data: ContactData) => {
  if (!isValidEmail(data.email)) {
    throw new Error("Invalid email");
  }

  const fieldValues = buildFieldValues(data);

  const response = await activeCampaign.post("contact/sync", {
    contact: {
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      fieldValues,
    },
  }) as ContactResponse;

  return response?.contact;
};

export const createOrUpdateContact = async (data: ContactData) => {
  return await syncContact(data);
};

// export const syncContactWithDefaults = async (data: ContactData) => {
//   if (!isValidEmail(data.email)) {
//     throw new Error("Invalid email");
//   }

//   const { scheduledACall: _ignored, ...rest } = data;

//   let isNew = false;
//   try {
//     const existing = await findContactByEmail(data.email);
//     isNew = !existing;
//   } catch (err) {
//     console.error("AC contact lookup failed:", err);
//   }

//   return syncContact({
//     ...rest,
//     ...(isNew ? { scheduledACall: "NO", missedACall: "NO"  } : {}),
//   });
// };

// ─── Tags ──────────────────────────────────────────────────────────────────


export const syncContactWithDefaults = async (data: ContactData) => {
  if (!isValidEmail(data.email)) {
    throw new Error("Invalid email");
  }

  const {
    scheduledACall: _ignored,
    lastSeen,
    ...rest
  } = data;

  let isNew = false;

  try {
    const existing = await findContactByEmail(data.email);
    isNew = !existing;
  } catch (err) {
    console.error("AC contact lookup failed:", err);
  }

  const contact = await syncContact({
    ...rest,
    ...(isNew
      ? { scheduledACall: "NO", missedACall: "NO" }
      : {}),
  });

  if (!contact?.id) {
    throw new Error("ActiveCampaign contact sync returned no contact ID");
  }

  if (lastSeen !== undefined) {
    await updateContact(contact.id, { lastSeen });
  }

  return contact;
};


const tagIdCache = new Map<string, string>();

async function getOrCreateTagId(name: string): Promise<string> {
  const cached = tagIdCache.get(name);
  if (cached) return cached;

  const found = (await activeCampaign.get(
    `tags?search=${encodeURIComponent(name)}`
  )) as { tags?: { id: string; tag: string }[] };

  let id = found?.tags?.find((t) => t.tag === name)?.id;

  if (!id) {
    const created = (await activeCampaign.post("tags", {
      tag: { tag: name, tagType: "contact", description: name },
    })) as { tag: { id: string } };
    id = created?.tag?.id;
  }

  if (!id) throw new Error(`Could not get or create AC tag "${name}"`);
  tagIdCache.set(name, id);
  return id;
}

export const addTagToContact = async (contactId: string, tagName: string) => {
  const tagId = await getOrCreateTagId(tagName);
  try {
    await activeCampaign.post("contactTags", {
      contactTag: { contact: contactId, tag: tagId },
    });
  } catch (err: any) {
    // "already has this tag" is fine
    console.warn(`AC addTag(${tagName}):`, err?.message || err);
  }
};

export const removeTagFromContact = async (
  contactId: string,
  tagName: string
) => {
  const tagId = await getOrCreateTagId(tagName);
  const res = (await activeCampaign.get(
    `contacts/${contactId}/contactTags`
  )) as { contactTags?: { id: string; tag: string }[] };

  const link = res?.contactTags?.find((ct) => String(ct.tag) === String(tagId));
  if (!link) return;

  // NOTE: needs a DELETE method on the AC client (see activeCampaingClient)
  await (activeCampaign as any).delete(`contactTags/${link.id}`);
};

// Overwrite semantics: the contact keeps exactly one lane tag
export const applyLaneTag = async (contactId: string, lane: string) => {
  for (const other of LANE_TAGS) {
    if (other === lane) continue;
    try {
      await removeTagFromContact(contactId, other);
    } catch (err: any) {
      console.warn(`AC removeTag(${other}):`, err?.message || err);
    }
  }
  await addTagToContact(contactId, lane);
};