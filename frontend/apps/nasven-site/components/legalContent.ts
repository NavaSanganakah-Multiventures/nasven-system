/**
 * Legal documents for the public Nasven site.
 *
 * DRAFT v0 — every item marked [CONFIRM: ...] must be settled by the Company
 * Secretary / counsel before this is treated as an enforceable policy.
 * Written as a framework so counsel edits text, not structure.
 *
 * Basis: DPDP Act 2023 (notice, consent, data-principal rights, grievance
 * redressal), Companies Act 2013 (OPC disclosures), GST invoice discipline.
 */

export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalDocument {
  title: string;
  summary: string;
  effective: string;
  sections: LegalSection[];
}

export const LEGAL_DRAFT_NOTICE =
  'Draft v0 — structure approved, legal wording pending review by the Company Secretary / counsel.';

export const ENTITY = {
  name: 'NavaSanganakah Multiventures (OPC) Private Limited',
  brand: 'NASVEN',
  cin: 'U62011MP2026OPC087708',
  pan: 'AAMCN2157L',
  gstin: '23AAMCN2157L1Z8',
  dpiit: 'DIPP291795',
  registeredOffice:
    'Ward No. 02, Biaora Naka, Gindorhaat, Suthaliya, District Rajgarh, Madhya Pradesh 465677, India',
  incorporated: '16 October 2026'
};

/** The DPDP Act requires a named grievance officer with contact details. */
export const GRIEVANCE = {
  role: 'Grievance Officer',
  name: '[CONFIRM: name of the appointed officer]',
  email: '[CONFIRM: grievance@ email]',
  address: ENTITY.registeredOffice,
  responseWindow: '[CONFIRM: acknowledgement and resolution window]'
};

const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  summary: 'What personal data we hold, why, for how long, and how to exercise your rights.',
  effective: '[CONFIRM: effective date]',
  sections: [
    {
      heading: '1. Who is responsible',
      body: [
        `${ENTITY.name} (CIN ${ENTITY.cin}), registered at ${ENTITY.registeredOffice}, decides why and how personal data is processed on nasven.com, navasanganakah.com and the Nasven applications.`,
        'We are a Data Fiduciary for account, billing and support data, and a Data Processor for client data uploaded into our platforms under a written contract.'
      ]
    },
    {
      heading: '2. What we collect',
      body: [
        'Account: name, email, mobile, organisation, role. Authentication: one-time passcodes, session identifiers, sign-in timestamps — never readable passwords.',
        'Service: content and files you upload, support tickets, and audit logs of actions in your account.',
        'Billing: invoice details, GSTIN and payment references. Card and UPI credentials are handled by our payment provider and not stored by us.',
        'Technical: IP address, device and browser type, and error logs used for security and reliability.'
      ]
    },
    {
      heading: '3. Why, and on what basis',
      body: [
        'To provide and authenticate the service you signed up for — performance of our contract with you.',
        'To raise invoices, meet tax and accounting obligations and handle legal claims — compliance with law.',
        'To secure the platform, detect abuse and fix faults — our legitimate uses, limited to what is necessary.',
        'Marketing messages are sent only with consent and can be withdrawn at any time. We do not sell personal data or share it with advertising or data brokers.'
      ]
    },
    {
      heading: '4. Notice and consent',
      body: [
        'Where we rely on consent we give a notice stating the data, the purpose and how to withdraw, and we keep a record of the consent given.',
        'Withdrawal stops future processing; it does not undo processing already carried out, and it may end features that cannot work without that data.'
      ]
    },
    {
      heading: '5. How long we keep it',
      body: [
        'Account and service data: while the account is active, then for the period needed to close out contracts and disputes.',
        'Invoice and tax records: for the statutory retention period applicable to us [CONFIRM: exact period with the CA]. Logs: a short operational window, then deleted or aggregated.'
      ]
    },
    {
      heading: '6. Your rights',
      body: [
        'You may ask for a summary of the personal data we hold, ask us to correct or complete it, and ask us to erase it where we no longer need it.',
        'You may nominate another person to exercise your rights in the event of death or incapacity.',
        'Complain to our Grievance Officer first, and to the Data Protection Board of India if you are not satisfied.'
      ]
    },
    {
      heading: '7. Children',
      body: [
        'Our services are meant for organisations and adults. We do not knowingly collect a child’s personal data without verifiable parental consent, and we do not run targeted advertising at children.',
        '[CONFIRM: whether any educational product is offered to under-18 users, and the parental-consent flow if so.]'
      ]
    },
    {
      heading: '8. Security and breaches',
      body: [
        'Data is transmitted over TLS, access is limited to those who need it, secrets are kept in a vault rather than in code, and administrative access is restricted by IP allowlist.',
        'On a personal data breach we notify the Data Protection Board of India and affected data principals in the manner and time required by law.'
      ]
    },
    {
      heading: '9. Third parties we use',
      body: [
        'Cloudflare for edge delivery and DDoS protection; our own servers in India for application and database; a payment provider for collections; AI model providers for specific features. [CONFIRM: current list and the data-processing terms with each.]',
        'Each processor is bound to use the data only for the purpose we specify.'
      ]
    },
    {
      heading: '10. Grievance Officer',
      body: [
        `${GRIEVANCE.role}: ${GRIEVANCE.name}. Email: ${GRIEVANCE.email}. Address: ${GRIEVANCE.address}.`,
        `We acknowledge grievances within the window stated in our published policy. [CONFIRM: ${GRIEVANCE.responseWindow}]`
      ]
    },
    {
      heading: '11. Changes',
      body: ['We publish the effective date of every version. Material changes are notified to registered users before they take effect.']
    }
  ]
};

const TERMS: LegalDocument = {
  title: 'Terms of Service',
  summary: 'The contract between you and the company when you use a Nasven service.',
  effective: '[CONFIRM: effective date]',
  sections: [
    {
      heading: '1. Acceptance and accounts',
      body: [
        `By using a Nasven service you agree to these terms with ${ENTITY.name}. If you accept for an organisation, you confirm you are authorised to do so.`,
        'You are responsible for keeping your credentials safe and for activity under your account. Tell us immediately if you suspect unauthorised access.'
      ]
    },
    {
      heading: '2. Acceptable use',
      body: [
        'Do not use the service to break the law, infringe rights, distribute malware, attempt unauthorised access, or interfere with other users.',
        'We may suspend an account that threatens the security or availability of the platform, and will say why.'
      ]
    },
    {
      heading: '3. Client work and intellectual property',
      body: [
        'Custom software, content and data created for a client belong to that client once the engagement is paid for, as set out in that engagement letter.',
        'The Nasven platform, its source code, and the Paninian and astronomical engines remain our property. Nothing here transfers our intellectual property to you.'
      ]
    },
    {
      heading: '4. Fees, taxes and invoices',
      body: [
        'Fees are stated in the engagement or on the pricing page, exclusive of GST unless stated otherwise. Invoices carry the applicable SAC code for the service billed.',
        'Late payment may pause the service after written notice.'
      ]
    },
    {
      heading: '5. Service levels',
      body: [
        'We do not promise any uptime or latency figure unless a signed contract says so. Any published availability figure is a measurement with its date and method, not a guarantee.',
        'Planned maintenance is announced where it affects you.'
      ]
    },
    {
      heading: '6. Disclaimers, liability and law',
      body: [
        'The service is provided as-is to the extent permitted by law. We are not liable for indirect or consequential loss. [CONFIRM: liability cap and exclusions with counsel.]',
        'These terms are governed by Indian law. Courts at [CONFIRM: jurisdiction] have exclusive jurisdiction.'
      ]
    }
  ]
};

const DISCLOSURES: LegalDocument = {
  title: 'Legal Disclosures',
  summary: 'Corporate identity and statutory registrations.',
  effective: ENTITY.incorporated,
  sections: [
    {
      heading: 'Entity',
      body: [
        `Legal name: ${ENTITY.name}. Brand: ${ENTITY.brand}.`,
        `CIN: ${ENTITY.cin}. PAN: ${ENTITY.pan}. GSTIN: ${ENTITY.gstin}. DPIIT recognition: ${ENTITY.dpiit}.`,
        `Incorporated: ${ENTITY.incorporated}. Registered office: ${ENTITY.registeredOffice}.`
      ]
    },
    {
      heading: 'Nature of business and contact',
      body: [
        'Software development and product engineering (NIC 62011). Platform, portal and hosting services are a planned expansion, to be added to the charter at the 2027 conversion to a private limited company [CONFIRM with the Company Secretary].',
        'Legal notices: [CONFIRM: official email and telephone].'
      ]
    }
  ]
};

const GOVERNANCE: LegalDocument = {
  title: 'Corporate Governance',
  summary: 'How a one-person company takes decisions and keeps records.',
  effective: ENTITY.incorporated,
  sections: [
    {
      heading: 'Structure',
      body: [
        'The company is a One Person Company with one member and one director. Decisions that the Companies Act reserves to the Board or to members are recorded in board minutes and member resolutions, kept at the registered office.'
      ]
    },
    {
      heading: 'Financial year and audit',
      body: [
        'Financial year ends 31 March. Statutory audit and annual filings (AOC-4, MGT-7A) are completed within the statutory timelines. [CONFIRM: auditor appointment and the first filing calendar with the Company Secretary.]'
      ]
    },
    {
      heading: 'Related-party discipline',
      body: [
        'The director also appears as a customer-facing individual in several engagements. Every such engagement is documented in writing and approved on the record, so that client money and company money never mix.'
      ]
    },
    {
      heading: 'Conversion',
      body: ['Conversion from OPC to Private Limited (Form INC-6) is planned for 2027. Investment cannot be taken before conversion.']
    }
  ]
};

const REFUND: LegalDocument = {
  title: 'Refund & Cancellation',
  summary: 'When money is returned and when it is not.',
  effective: '[CONFIRM: effective date]',
  sections: [
    {
      heading: '1. Subscriptions',
      body: [
        'A subscription may be cancelled at any time from the account and stays active until the end of the paid period. Cancellation does not by itself create a refund. [CONFIRM: whether a pro-rata refund is offered, and for which plans.]'
      ]
    },
    {
      heading: '2. Custom development and services',
      body: [
        'Milestones already delivered and accepted are not refundable. Work not yet started is refundable in full within the cancellation window stated in the engagement letter. [CONFIRM: cancellation window and notice period.]'
      ]
    },
    {
      heading: '3. Duplicate and failed payments',
      body: ['Duplicate charges and failed-but-debited payments are refunded to the original payment method once verified.']
    },
    {
      heading: '4. How to ask',
      body: [`Write to ${GRIEVANCE.email} with the invoice number. [CONFIRM: processing window and the accounting treatment with the CA.]`]
    }
  ]
};

export const LEGAL_DOCUMENTS: Record<string, LegalDocument> = {
  'Privacy Policy': PRIVACY,
  'Terms of Service': TERMS,
  'Legal Disclosures': DISCLOSURES,
  'Corporate Governance': GOVERNANCE,
  'Refund & Cancellation': REFUND
};

export function getLegalDocument(type: string | null): LegalDocument | null {
  if (!type) return null;
  return LEGAL_DOCUMENTS[type] ?? null;
}
