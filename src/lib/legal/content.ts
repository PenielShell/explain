import {OPERATOR, type Operator} from "./operator";

export type Section = {heading: string; paragraphs?: string[]; list?: string[]};
export type LegalDocument = {
  title: string;
  updated: string;
  intro?: string[];
  sections: Section[];
};

/** Bump whenever the text or the processing it describes changes. */
export const LEGAL_LAST_UPDATED = "2026-10-21";

export function formatAddress(operator: Operator = OPERATOR): string[] {
  return [
    operator.name,
    ...(operator.representedBy ? [`Vertreten durch: ${operator.representedBy}`] : []),
    operator.street,
    `${operator.postalCode} ${operator.city}`,
    operator.country,
  ];
}

/* ===========================================================================
   Impressum (§ 5 DDG)
   ---------------------------------------------------------------------------
   The DDG replaced the TMG on 14 May 2024, so this cites § 5 DDG rather than
   the § 5 TMG that most templates still carry. Liability sections cite
   §§ 7-10 DDG for the same reason.
=========================================================================== */

const impressumDe: LegalDocument = {
  title: "Impressum",
  updated: LEGAL_LAST_UPDATED,
  intro: ["Anbieterkennzeichnung gemäß § 5 DDG."],
  sections: [
    {heading: "Anbieter", list: formatAddress()},
    {
      heading: "Kontakt",
      list: [
        `E-Mail: ${OPERATOR.email}`,
        ...(OPERATOR.phone ? [`Telefon: ${OPERATOR.phone}`] : []),
      ],
    },
    ...(OPERATOR.register
      ? [{heading: "Registereintrag", list: [OPERATOR.register]}]
      : []),
    ...(OPERATOR.vatId
      ? [
          {
            heading: "Umsatzsteuer-Identifikationsnummer",
            paragraphs: [
              `Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz: ${OPERATOR.vatId}`,
            ],
          },
        ]
      : []),
    ...(OPERATOR.supervisoryAuthority
      ? [{heading: "Zuständige Aufsichtsbehörde", list: [OPERATOR.supervisoryAuthority]}]
      : []),
    ...(OPERATOR.contentResponsible
      ? [
          {
            heading: "Redaktionell verantwortlich",
            list: [OPERATOR.contentResponsible],
          },
        ]
      : []),
    {
      heading: "EU-Streitbeilegung",
      paragraphs: [
        "Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung bereit: https://ec.europa.eu/consumers/odr/",
        "Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
      ],
    },
  ],
};

const impressumEn: LegalDocument = {
  title: "Imprint",
  updated: LEGAL_LAST_UPDATED,
  intro: [
    "Provider identification under § 5 DDG (German Digital Services Act).",
    "The German version of this page is the legally authoritative one.",
  ],
  sections: [
    {heading: "Provider", list: formatAddress()},
    {
      heading: "Contact",
      list: [
        `Email: ${OPERATOR.email}`,
        ...(OPERATOR.phone ? [`Phone: ${OPERATOR.phone}`] : []),
      ],
    },
    ...(OPERATOR.register
      ? [{heading: "Register entry", list: [OPERATOR.register]}]
      : []),
    ...(OPERATOR.vatId
      ? [{heading: "VAT identification number", list: [OPERATOR.vatId]}]
      : []),
    {
      heading: "Online dispute resolution",
      paragraphs: [
        "The European Commission provides a platform for online dispute resolution: https://ec.europa.eu/consumers/odr/",
        "We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.",
      ],
    },
  ],
};

/* ===========================================================================
   Haftungsausschluss / Disclaimer
=========================================================================== */

const disclaimerDe: LegalDocument = {
  title: "Haftungsausschluss",
  updated: LEGAL_LAST_UPDATED,
  sections: [
    {
      heading: "Keine Rechtsberatung",
      paragraphs: [
        "Explain liest Briefe maschinell und erklärt sie in einfacher Sprache. Das ist keine Rechtsberatung und keine Beratung im Sinne des Rechtsdienstleistungsgesetzes.",
        "Wir treffen keine Aussage darüber, ob Sie Widerspruch einlegen, zahlen, bestreiten oder etwas anerkennen sollten. Für eine rechtliche Einschätzung wenden Sie sich an eine Rechtsanwältin oder einen Rechtsanwalt, an eine Beratungsstelle, einen Sozialverband oder an die Stelle, die Ihnen geschrieben hat.",
      ],
    },
    {
      heading: "Automatisiert erstellte Inhalte",
      paragraphs: [
        "Zusammenfassungen, Fristen, Beträge, Aktenzeichen, Handlungsschritte und Antwortentwürfe werden von einem Sprachmodell erzeugt. Solche Systeme können Inhalte falsch lesen, übersehen oder falsch zuordnen, auch wenn das Ergebnis überzeugend wirkt.",
        "Maßgeblich ist immer der Brief selbst. Prüfen Sie jede Frist, jeden Betrag und jedes Aktenzeichen am Original, bevor Sie handeln.",
      ],
    },
    {
      heading: "Erinnerungen",
      paragraphs: [
        "Erinnerungen an Fristen werden auf Basis eines Datums versendet, das maschinell aus Ihrem Brief gelesen wurde. Wir übernehmen keine Gewähr dafür, dass dieses Datum zutrifft, dass eine Erinnerung zugestellt wird oder dass sie rechtzeitig ankommt.",
        "Verlassen Sie sich nicht allein auf diese Erinnerungen, um eine Frist einzuhalten.",
      ],
    },
    {
      heading: "Haftung für Inhalte",
      paragraphs: [
        "Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen.",
        "Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt. Eine diesbezügliche Haftung ist jedoch erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich. Bei Bekanntwerden von entsprechenden Rechtsverletzungen werden wir diese Inhalte umgehend entfernen.",
      ],
    },
    {
      heading: "Haftung für Links",
      paragraphs: [
        "Unser Angebot verweist auf Seiten amtlicher Stellen und auf Gesetzestexte. Auf deren Inhalte haben wir keinen Einfluss. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber verantwortlich.",
        "Die verlinkten Seiten wurden zum Zeitpunkt der Aufnahme auf mögliche Rechtsverstöße überprüft; rechtswidrige Inhalte waren nicht erkennbar. Eine permanente inhaltliche Kontrolle ist ohne konkrete Anhaltspunkte einer Rechtsverletzung nicht zumutbar. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Links umgehend entfernen.",
        "Amtliche Seiten ändern sich. Wir prüfen die verlinkten Quellen regelmäßig, können aber nicht zusichern, dass eine zitierte Seite zum Zeitpunkt Ihres Aufrufs noch den gleichen Stand hat.",
      ],
    },
    {
      heading: "Verfügbarkeit",
      paragraphs: [
        "Wir schulden keine bestimmte Verfügbarkeit des Dienstes. Der Dienst kann jederzeit vorübergehend oder dauerhaft eingestellt werden.",
      ],
    },
  ],
};

const disclaimerEn: LegalDocument = {
  title: "Disclaimer",
  updated: LEGAL_LAST_UPDATED,
  intro: ["The German version of this page is the legally authoritative one."],
  sections: [
    {
      heading: "This is not legal advice",
      paragraphs: [
        "Explain reads letters automatically and explains them in plain language. It is not legal advice, and not advice within the meaning of the German Legal Services Act (Rechtsdienstleistungsgesetz).",
        "We take no position on whether you should object, pay, dispute or admit anything. For a legal assessment, speak to a lawyer, an advice service, a Sozialverband, or the body that wrote to you.",
      ],
    },
    {
      heading: "Automatically generated content",
      paragraphs: [
        "Summaries, deadlines, amounts, reference numbers, action steps and reply drafts are produced by a language model. Such systems can misread, miss or misattribute content, even when the result reads convincingly.",
        "The letter itself always governs. Check every deadline, amount and reference number against the original before you act.",
      ],
    },
    {
      heading: "Reminders",
      paragraphs: [
        "Deadline reminders are sent based on a date read automatically from your letter. We do not warrant that this date is correct, that a reminder will be delivered, or that it will arrive in time.",
        "Do not rely on these reminders alone to meet a deadline.",
      ],
    },
    {
      heading: "Liability for content and links",
      paragraphs: [
        "As a service provider we are responsible for our own content under § 7(1) DDG and general law. Under §§ 8 to 10 DDG we are not obliged to monitor transmitted or stored third-party information.",
        "We link to official pages and to legislation. We have no influence over their content; the respective provider or operator is always responsible for it. Official pages change, and we cannot guarantee that a cited page is unchanged when you open it.",
      ],
    },
    {
      heading: "Availability",
      paragraphs: [
        "We do not warrant any particular availability. The service may be suspended or discontinued at any time.",
      ],
    },
  ],
};

/* ===========================================================================
   Datenschutzerklärung (Art. 13 DSGVO)
   ---------------------------------------------------------------------------
   Written from what the code actually does. The processors listed are the ones
   the application really calls, and the data each receives is what it really
   sends - including the retrieval query derived from a letter, which goes to
   the embedding provider and is easy to overlook.
=========================================================================== */

const privacyDe: LegalDocument = {
  title: "Datenschutzerklärung",
  updated: LEGAL_LAST_UPDATED,
  intro: [
    "Diese Erklärung beschreibt, welche personenbezogenen Daten wir verarbeiten, wenn Sie Explain nutzen, warum wir das tun und welche Rechte Sie haben.",
  ],
  sections: [
    {
      heading: "1. Verantwortlicher",
      paragraphs: [
        "Verantwortlich im Sinne der DSGVO ist:",
        formatAddress().join(", "),
        `E-Mail für Datenschutzanfragen: ${OPERATOR.email}`,
      ],
    },
    {
      heading: "2. Welche Daten wir verarbeiten",
      list: [
        "Briefe, die Sie hochladen: das Foto oder die PDF-Datei und der daraus gelesene Text.",
        "Die Auswertung des Briefes: Zusammenfassung, Absender, Briefart, Frist, Betrag, Aktenzeichen, Handlungsschritte und Risikohinweise.",
        "Ihre E-Mail-Adresse, wenn Sie ein Konto anlegen, um Briefe zu speichern.",
        "Ihre Nachfragen zu einem gespeicherten Brief und die dazugehörigen Antworten.",
        "Technische Daten, die beim Aufruf der Seite anfallen, etwa IP-Adresse, Zeitpunkt und aufgerufene Adresse, verarbeitet durch unseren Hosting-Dienstleister.",
      ],
    },
    {
      heading: "3. Besondere Kategorien personenbezogener Daten",
      paragraphs: [
        "Amtliche Briefe können besonders schützenswerte Daten im Sinne des Art. 9 DSGVO enthalten, etwa Angaben zu Gesundheit, zu Sozialleistungen oder zu Ihrer Lebenssituation. Welche Daten das sind, bestimmen allein Sie durch die Wahl des Briefes, den Sie hochladen.",
        "Wir verarbeiten solche Daten ausschließlich auf Grundlage Ihrer ausdrücklichen Einwilligung nach Art. 9 Abs. 2 lit. a DSGVO, die Sie mit dem Hochladen eines Briefes erteilen. Sie können diese Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen, indem Sie den Brief oder Ihr Konto löschen.",
        "Laden Sie keine Briefe hoch, deren Inhalt Sie nicht an die unter Ziffer 5 genannten Dienstleister übermitteln möchten.",
      ],
    },
    {
      heading: "4. Zwecke und Rechtsgrundlagen",
      list: [
        "Brief lesen und erklären: Art. 6 Abs. 1 lit. b DSGVO (Durchführung vorvertraglicher Maßnahmen und des Nutzungsverhältnisses), bei besonderen Kategorien zusätzlich Art. 9 Abs. 2 lit. a DSGVO.",
        "Konto und Anmeldung per E-Mail-Link: Art. 6 Abs. 1 lit. b DSGVO.",
        "Speichern Ihrer Briefe im Archiv: Art. 6 Abs. 1 lit. b DSGVO.",
        "Erinnerungen an Fristen: Art. 6 Abs. 1 lit. b DSGVO, da Sie diese Funktion mit dem Speichern eines Briefes gezielt in Anspruch nehmen.",
        "Betrieb, Sicherheit und Stabilität der Seite: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einem funktionsfähigen und sicheren Angebot).",
      ],
    },
    {
      heading: "5. Empfänger und Auftragsverarbeiter",
      paragraphs: [
        "Wir setzen folgende Dienstleister ein, die personenbezogene Daten in unserem Auftrag verarbeiten:",
      ],
      list: [
        "Anthropic PBC, USA: erhält den hochgeladenen Brief (Bild oder PDF), den daraus gelesenen Text sowie Ihre Nachfragen, um die Erklärung und Antwortentwürfe zu erzeugen.",
        "Voyage AI, USA: erhält eine kurze, aus Ihrem Brief abgeleitete Suchanfrage sowie Ihre Nachfragen, um passende Stellen in offiziellen Quellen zu finden. Der Brief selbst wird nicht übermittelt.",
        "Supabase: Datenbank und Anmeldung. Die Datenbank wird in der Region Frankfurt am Main (EU) betrieben.",
        "Vercel Inc., USA: Hosting und Auslieferung der Seite.",
        "Resend: Versand von Erinnerungs-E-Mails, sofern diese Funktion aktiviert ist.",
      ],
    },
    {
      heading: "6. Übermittlung in Drittländer",
      paragraphs: [
        "Ein Teil der genannten Dienstleister hat seinen Sitz in den Vereinigten Staaten. Damit findet eine Übermittlung in ein Drittland statt.",
        "Diese Übermittlung erfolgt auf Grundlage geeigneter Garantien nach Art. 46 DSGVO, insbesondere der Standardvertragsklauseln der Europäischen Kommission, soweit sich der Empfänger nicht auf einen Angemessenheitsbeschluss (EU-US Data Privacy Framework) stützen kann.",
        "Trotz dieser Garantien lässt sich nicht ausschließen, dass Behörden in Drittländern unter bestimmten Voraussetzungen auf Daten zugreifen.",
      ],
    },
    {
      heading: "7. Speicherdauer",
      list: [
        "Gespeicherte Briefe, Fristen und Nachfragen bleiben gespeichert, bis Sie sie löschen oder Ihr Konto löschen.",
        "Löschen Sie einen Brief, werden auch seine Fristen, Erinnerungen und Nachfragen gelöscht.",
        "Löschen Sie Ihr Konto, werden Ihr Konto und sämtliche damit verbundenen Daten gelöscht. Wir behalten keine Kopie zurück.",
        "Nutzen Sie Explain ohne Konto, speichern wir den Brief und seine Auswertung nicht dauerhaft in Ihrem Namen.",
      ],
    },
    {
      heading: "8. Cookies",
      paragraphs: [
        "Wir setzen ausschließlich technisch notwendige Cookies ein, die Ihre Anmeldung aufrechterhalten. Ohne sie könnten Sie sich nicht anmelden und Ihr Archiv nicht aufrufen.",
        "Diese Cookies sind nach § 25 Abs. 2 Nr. 2 TDDDG einwilligungsfrei, da sie für einen von Ihnen ausdrücklich gewünschten Dienst unbedingt erforderlich sind. Wir verwenden keine Cookies für Analyse, Werbung oder Reichweitenmessung.",
      ],
    },
    {
      heading: "9. Ihre Rechte",
      paragraphs: [
        "Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) sowie das Recht, der Verarbeitung zu widersprechen (Art. 21).",
        "Soweit wir Daten auf Grundlage Ihrer Einwilligung verarbeiten, können Sie diese jederzeit mit Wirkung für die Zukunft widerrufen. Die Rechtmäßigkeit der bis dahin erfolgten Verarbeitung bleibt unberührt.",
        "Löschung und Widerruf können Sie unmittelbar in der Anwendung ausüben: Sie können einzelne Briefe und Ihr gesamtes Konto jederzeit selbst löschen.",
        "Sie haben zudem das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO), insbesondere in dem Mitgliedstaat Ihres Aufenthaltsorts oder des mutmaßlichen Verstoßes.",
      ],
    },
    {
      heading: "10. Bereitstellungspflicht",
      paragraphs: [
        "Sie sind nicht verpflichtet, uns Daten bereitzustellen. Ohne den Brief können wir ihn jedoch nicht erklären, und ohne E-Mail-Adresse können wir kein Konto anlegen und keine Erinnerungen senden.",
      ],
    },
    {
      heading: "11. Automatisierte Entscheidungen",
      paragraphs: [
        "Die Auswertung Ihres Briefes erfolgt automatisiert. Sie hat jedoch keine rechtliche Wirkung Ihnen gegenüber und beeinträchtigt Sie nicht in ähnlicher Weise erheblich im Sinne des Art. 22 DSGVO: Das Ergebnis ist eine Erklärung zu Ihrer Information, aus der sich keine Entscheidung über Sie ableitet.",
      ],
    },
  ],
};

const privacyEn: LegalDocument = {
  title: "Privacy policy",
  updated: LEGAL_LAST_UPDATED,
  intro: [
    "This explains what personal data we process when you use Explain, why, and what rights you have.",
    "The German version of this page is the legally authoritative one.",
  ],
  sections: [
    {
      heading: "1. Controller",
      paragraphs: [
        "The controller within the meaning of the GDPR is:",
        formatAddress().join(", "),
        `Email for data protection requests: ${OPERATOR.email}`,
      ],
    },
    {
      heading: "2. What we process",
      list: [
        "Letters you upload: the photo or PDF, and the text read from it.",
        "The analysis: summary, sender, letter type, deadline, amount, reference number, action steps and risk flags.",
        "Your email address, if you create an account to save letters.",
        "Your follow-up questions about a saved letter, and the answers.",
        "Technical data from visiting the site, such as IP address, time and requested address, processed by our hosting provider.",
      ],
    },
    {
      heading: "3. Special categories of data",
      paragraphs: [
        "Official letters can contain special category data under Art. 9 GDPR, for example about health, social benefits or your circumstances. You alone decide what that is, by choosing which letter to upload.",
        "We process such data solely on the basis of your explicit consent under Art. 9(2)(a) GDPR, given when you upload a letter. You can withdraw it at any time with effect for the future by deleting the letter or your account.",
        "Do not upload letters whose contents you do not wish to be transmitted to the processors listed in section 5.",
      ],
    },
    {
      heading: "4. Purposes and legal bases",
      list: [
        "Reading and explaining a letter: Art. 6(1)(b) GDPR, and additionally Art. 9(2)(a) for special category data.",
        "Account and email-link sign-in: Art. 6(1)(b) GDPR.",
        "Storing your letters: Art. 6(1)(b) GDPR.",
        "Deadline reminders: Art. 6(1)(b) GDPR.",
        "Operating and securing the site: Art. 6(1)(f) GDPR.",
      ],
    },
    {
      heading: "5. Recipients and processors",
      list: [
        "Anthropic PBC, USA: receives the uploaded letter (image or PDF), the text read from it and your follow-up questions, to produce the explanation and reply drafts.",
        "Voyage AI, USA: receives a short search query derived from your letter, and your follow-up questions, to find relevant passages in official sources. The letter itself is not transmitted.",
        "Supabase: database and authentication. The database runs in the Frankfurt (EU) region.",
        "Vercel Inc., USA: hosting and delivery.",
        "Resend: sending reminder emails, where that feature is enabled.",
      ],
    },
    {
      heading: "6. Transfers to third countries",
      paragraphs: [
        "Some of these processors are established in the United States, so a transfer to a third country takes place.",
        "Such transfers rely on appropriate safeguards under Art. 46 GDPR, in particular the European Commission's Standard Contractual Clauses, unless the recipient can rely on an adequacy decision (EU-US Data Privacy Framework).",
        "Despite those safeguards, access by authorities in third countries cannot be ruled out.",
      ],
    },
    {
      heading: "7. Retention",
      list: [
        "Saved letters, deadlines and questions are kept until you delete them or delete your account.",
        "Deleting a letter also deletes its deadlines, reminders and questions.",
        "Deleting your account deletes the account and all associated data. We keep no copy.",
        "If you use Explain without an account, we do not store the letter or its analysis under your name.",
      ],
    },
    {
      heading: "8. Cookies",
      paragraphs: [
        "We use only strictly necessary cookies, which keep you signed in. Without them you could not sign in or open your archive.",
        "These require no consent under § 25(2)(2) TDDDG, as they are strictly necessary for a service you expressly requested. We use no analytics, advertising or measurement cookies.",
      ],
    },
    {
      heading: "9. Your rights",
      paragraphs: [
        "You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction (Art. 18), data portability (Art. 20) and objection (Art. 21).",
        "Where we rely on consent, you may withdraw it at any time with effect for the future, without affecting the lawfulness of processing before withdrawal.",
        "You can exercise erasure directly in the app: you can delete individual letters and your entire account yourself, at any time.",
        "You also have the right to lodge a complaint with a supervisory authority (Art. 77 GDPR).",
      ],
    },
    {
      heading: "10. Obligation to provide data",
      paragraphs: [
        "You are not obliged to provide any data. Without the letter we cannot explain it, and without an email address we cannot create an account or send reminders.",
      ],
    },
    {
      heading: "11. Automated decision-making",
      paragraphs: [
        "The analysis of your letter is automated, but it produces no legal effect concerning you and does not similarly significantly affect you within the meaning of Art. 22 GDPR: the result is an explanation for your information, not a decision about you.",
      ],
    },
  ],
};

export const LEGAL_DOCUMENTS = {
  impressum: {de: impressumDe, en: impressumEn},
  privacy: {de: privacyDe, en: privacyEn},
  disclaimer: {de: disclaimerDe, en: disclaimerEn},
} as const;

export type LegalSlug = keyof typeof LEGAL_DOCUMENTS;

export function getLegalDocument(
  slug: LegalSlug,
  locale: string,
): LegalDocument {
  const byLocale = LEGAL_DOCUMENTS[slug];
  return locale === "de" ? byLocale.de : byLocale.en;
}
