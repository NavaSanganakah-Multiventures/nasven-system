/**
 * Legal documents for the public Nasven site (published policies).
 *
 * Basis: DPDP Act 2023 (notice, consent, data-principal rights, grievance
 * redressal), Companies Act 2013 (OPC disclosures), GST invoice discipline.
 * Wording settled for publication in December 2026; the Company Secretary /
 * counsel remains the owner of any future amendment.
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
  name: 'Acharya Pandit Dheerendra Tripathi (Director)',
  email: 'info@nasven.com',
  address: ENTITY.registeredOffice,
  responseWindow: '15 days from receipt'
};

const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  summary: 'What personal data we hold, why, for how long, and how to exercise your rights.',
  effective: '13 December 2026',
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
        'Invoice and tax records: retained for eight years (books of account under the Companies Act, 2013) and for seventy-two months under GST law where applicable, whichever is longer. Logs: a short operational window, then deleted or aggregated.'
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
        'Educational content, if ever offered directly to a person under 18, is provided only through a parent, guardian or institution, with verifiable consent recorded before access.'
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
        'Cloudflare for edge delivery and DDoS protection; Neon for PostgreSQL hosting; our own servers in India for application runtime; payment providers (Razorpay and Zoho) for collections; Google Gemini and Cloudflare Workers AI for AI features you choose to use; and email/SMTP delivery providers for transactional mail.',
        'Each processor is bound to use the data only for the purpose we specify.'
      ]
    },
    {
      heading: '10. Grievance Officer',
      body: [
        `${GRIEVANCE.role}: ${GRIEVANCE.name}. Email: ${GRIEVANCE.email}. Address: ${GRIEVANCE.address}.`,
        `We acknowledge grievances within 48 hours and aim to resolve them within ${GRIEVANCE.responseWindow}.`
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
  effective: '13 December 2026',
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
        'The service is provided as-is to the extent permitted by law. We are not liable for indirect or consequential loss. Our aggregate liability arising from a service is limited to the amounts you paid for that service in the twelve months before the claim. Nothing in these terms limits liability that cannot be limited under Indian law.',
        'These terms are governed by Indian law. Courts at Biaora, District Rajgarh, Madhya Pradesh have exclusive jurisdiction.'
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
        'Software development and product engineering (NIC 62011). Platform, portal and hosting services are a planned expansion, to be added to the charter at the planned 2027 conversion to a private limited company.',
        `Legal notices: ${GRIEVANCE.email} (Nasven) and info@navasanganakah.com (parent company). Telephone: +91-9669509950.`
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
        'Financial year ends 31 March. Statutory audit and annual filings (AOC-4, MGT-7A) are completed within the statutory timelines through the company\'s appointed statutory auditor.'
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
      body: ['Conversion from OPC to Private Limited (Form INC-6) is planned for 2027. Any equity investment that would require additional members will be undertaken only after conversion.']
    }
  ]
};

const REFUND: LegalDocument = {
  title: 'Refund & Cancellation',
  summary: 'When money is returned and when it is not.',
  effective: '13 December 2026',
  sections: [
    {
      heading: '1. Subscriptions',
      body: [
        'A subscription may be cancelled at any time from the account and stays active until the end of the paid period. Cancellation does not by itself create a refund; a pro-rata refund is offered only where a paid feature was materially unavailable due to our fault, or where the law requires it.'
      ]
    },
    {
      heading: '2. Custom development and services',
      body: [
        'Milestones already delivered and accepted are not refundable. Work not yet started is refundable in full if cancelled within seven days of payment or of the engagement start, whichever is later, or within the window stated in the engagement letter.'
      ]
    },
    {
      heading: '3. Duplicate and failed payments',
      body: ['Duplicate charges and failed-but-debited payments are refunded to the original payment method once verified.']
    },
    {
      heading: '4. How to ask',
      body: [`Write to ${GRIEVANCE.email} with the invoice number. Verified refunds are processed to the original payment method within seven to ten business days and recorded against the invoice in our books.`]
    }
  ]
};

/**
 * The offline Android app is a separate processing story from the website and
 * the platform: it has no account, no server and no network permission in a
 * release build. Play Store requires a policy URL for the listing, so it gets
 * its own document instead of a paragraph buried in the platform policy.
 */
export const OFFLINE_APP_PRIVACY: LegalDocument = {
  title: 'App Privacy Policy — NASVEN Jyotish (Offline)',
  summary:
    'The Android app stores everything on your own phone. We do not receive, see or process any of it.',
  effective: '13 December 2026',
  sections: [
    {
      heading: '1. Which app this covers',
      body: [
        'This policy covers the NASVEN Jyotish offline Android application (package com.nasven.astrology.offline), distributed through the Google Play Store and as a signed APK.',
        'It is written separately from our website and platform Privacy Policy because the app works without a network and we do not operate any server for it. Where this document is silent, the general Privacy Policy applies.'
      ]
    },
    {
      heading: '2. What we do not do',
      body: [
        'The app has no sign-up, no login, no subscription check and no cloud sync. It does not contain advertising, analytics, crash reporting or attribution SDKs.',
        'A release build of the app does not request the Android INTERNET permission, so it cannot send data anywhere even if a third-party library tried to. Only internal test builds carry that permission, for the developer debugging channel.',
        'We therefore collect no personal data through the app, and we share none. For the Play Store Data safety form this is declared as: no data collected, no data shared.'
      ]
    },
    {
      heading: '3. What the app stores on your device',
      body: [
        'Everything you enter stays in the app’s private storage on your phone: your profile (name, firm, phone, email, address), client records (name, father’s name, date, time and place of birth, latitude, longitude and time zone), the charts computed from them, consultation notes, reminders and saved reports.',
        'This data is used only to compute and display the kundali, panchang, dasha, gochar and the other readings inside the app. Nothing is uploaded.',
        'We are not the Data Fiduciary for this data. It is your professional record, kept on your own device, and the app is only the tool that writes it.'
      ]
    },
    {
      heading: '4. Client data you enter — your responsibility',
      body: [
        'Birth details belong to your clients, not to you or to us. As the person deciding why that data is processed, you are the Data Fiduciary for it under the DPDP Act, 2023, and you need a lawful basis — normally the client’s consent — before you record it.',
        'Tell your clients that their details are stored on your device, why, and how they can ask you to correct or delete them. A short consent line at the start of a consultation is usually enough, and it is what a Data Protection Board inquiry would look for.',
        'We cannot access, recover or delete this data for you: we never receive it.'
      ]
    },
    {
      heading: '5. Backups',
      body: [
        'The app can export an encrypted backup file. The passphrase is chosen by you and is never stored or transmitted; if it is lost, the backup cannot be opened by anyone, including us.',
        'Where that file goes — a memory card, a cloud drive, a laptop — is your choice, and so is the protection around it. If you place a backup in a third-party cloud, that provider’s terms apply to it.'
      ]
    },
    {
      heading: '6. Permissions and why',
      body: [
        'Notifications: to show the reminders you set for a client’s birthday, anniversary or follow-up. Local only — no push service is involved.',
        'Run after restart: so those reminders survive a phone restart.',
        'Location: not requested. Place names, latitude, longitude and time zone come from a city list bundled inside the app, so you can enter a birth place with location switched off.'
      ]
    },
    {
      heading: '7. How long it is kept, and how to delete it',
      body: [
        'Data stays on the phone until you delete a record inside the app or uninstall the app. Uninstalling removes the app database and preferences from the device.',
        'Backup files you exported are not removed by uninstalling; delete those wherever you saved them.'
      ]
    },
    {
      heading: '8. Security',
      body: [
        'The app database sits in Android’s private app storage, which other apps cannot read. Backups are encrypted with your passphrase.',
        'Set a screen lock on the phone: if the device is unlocked, anyone holding it can read your client records. We cannot protect data on a device we do not control.'
      ]
    },
    {
      heading: '9. Children',
      body: [
        'The app is a professional tool for practising astrologers and is not directed at children. We do not knowingly collect a child’s data through it.',
        'A child’s birth chart may be recorded by an astrologer at a parent’s request; that record is the astrologer’s, and the parent’s consent applies to it.'
      ]
    },
    {
      heading: '10. Your rights and grievances',
      body: [
        'Because we hold no app data, a request to see, correct or erase what is in the app is made to the astrologer who entered it. We will help where we can, but we cannot read data we never receive.',
        `For anything about this policy, write to ${ENTITY.name} at ${ENTITY.registeredOffice}, or through the contact form on our website. Grievances about data we do hold from our other services are handled by our ${GRIEVANCE.role}. You may also complain to the Data Protection Board of India.`
      ]
    },
    {
      heading: '11. Changes to this policy',
      body: [
        'Every version carries an effective date. If a future release adds a feature that needs a network — an optional cloud backup, for example — this policy will be updated and the change stated in the Play Store listing before that release ships.'
      ]
    }
  ]
};

const COOKIE_POLICY: LegalDocument = {
  title: 'Cookie & Storage Policy',
  summary: 'What this website stores in your browser, and why.',
  effective: '13 December 2026',
  sections: [
    {
      heading: '1. Sign-in storage (this website)',
      body: [
        'When you sign in, this website keeps your access token, refresh token, ID token and basic profile in your browser\'s local storage under the keys nasven_access_token, nasven_refresh_token, nasven_id_token and nasven_site_user, so the session survives page reloads. Signing out removes them.',
        'These are credentials: treat a shared or borrowed device as signed-in until you sign out.'
      ]
    },
    {
      heading: '2. Sign-in in progress (session storage)',
      body: [
        'During sign-in only, we keep the PKCE verifier, state and nonce in session storage (key nasven_site_oidc_tx). They are deleted as soon as sign-in completes and never leave your browser except to our identity endpoints.'
      ]
    },
    {
      heading: '3. Essential network cookies',
      body: [
        'Our delivery network (Cloudflare) may set strictly-necessary cookies for security and load balancing. We do not set advertising cookies and we do not run third-party trackers on this website.'
      ]
    },
    {
      heading: '4. Your choices',
      body: [
        'Clearing site data in your browser signs you out everywhere on this domain. Blocking storage may break sign-in. Questions: see the Grievance Officer on the Contact page.'
      ]
    }
  ]
};

const GRIEVANCE_DOC: LegalDocument = {
  title: 'Grievance Officer & Contact',
  summary: 'Who to write to, and how quickly we respond.',
  effective: '13 December 2026',
  sections: [
    {
      heading: 'Grievance Officer',
      body: [
        `${GRIEVANCE.role}: ${GRIEVANCE.name}, ${ENTITY.name}.`,
        `Email: ${GRIEVANCE.email} (Nasven) · info@navasanganakah.com (parent company). Telephone: +91-9669509950. Address: ${ENTITY.registeredOffice}.`
      ]
    },
    {
      heading: 'What happens next',
      body: [
        'We acknowledge grievances within 48 hours and aim to resolve them within 15 days of receipt. Please include the account email, invoice or order reference, and a description of the problem.',
        'If you are not satisfied with our response to a privacy grievance, you may complain to the Data Protection Board of India.'
      ]
    }
  ]
};

export const LEGAL_DOCUMENTS: Record<string, LegalDocument> = {
  'Privacy Policy': PRIVACY,
  'App Privacy Policy': OFFLINE_APP_PRIVACY,
  'Terms of Service': TERMS,
  'Legal Disclosures': DISCLOSURES,
  'Corporate Governance': GOVERNANCE,
  'Refund & Cancellation': REFUND,
  'Cookie Policy': COOKIE_POLICY,
  'Grievance Officer': GRIEVANCE_DOC
};

export function getLegalDocument(type: string | null): LegalDocument | null {
  if (!type) return null;
  return LEGAL_DOCUMENTS[type] ?? null;
}
