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

/** Address lines, omitting anything not yet filled in. */
export function formatAddress(operator: Operator = OPERATOR): string[] {
  const postal = [operator.postalCode, operator.city].filter(Boolean).join(" ");

  return [
    operator.name,
    operator.representedBy ? `Vertreten durch: ${operator.representedBy}` : "",
    operator.street,
    postal,
    operator.country,
  ].filter((line) => line.trim().length > 0);
}

/** A contact line, or nothing while the address is unfinished. */
function contactLines(prefixEmail: string, prefixPhone: string): string[] {
  return [
    OPERATOR.email ? `${prefixEmail}: ${OPERATOR.email}` : "",
    OPERATOR.phone ? `${prefixPhone}: ${OPERATOR.phone}` : "",
  ].filter(Boolean);
}

/* ===========================================================================
   Impressum (§ 5 DDG)
   ---------------------------------------------------------------------------
   The DDG replaced the TMG on 14 May 2024, so this cites § 5 DDG rather than
   the § 5 TMG most templates still carry. Liability and copyright live in the
   Haftungsausschluss, which German sites commonly keep as its own page.
=========================================================================== */

const impressumDe: LegalDocument = {
  title: "Impressum",
  updated: LEGAL_LAST_UPDATED,
  intro: ["Angaben gemäß § 5 DDG (Digitale-Dienste-Gesetz)."],
  sections: [
    {heading: "Diensteanbieter", list: formatAddress()},
    {heading: "Kontakt", list: contactLines("E-Mail", "Telefon")},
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
      ? [
          {
            heading: "Zuständige Aufsichtsbehörde",
            list: [OPERATOR.supervisoryAuthority],
          },
        ]
      : []),
    ...(OPERATOR.contentResponsible
      ? [
          {
            heading: "Redaktionell verantwortlich gemäß § 18 Abs. 2 MStV",
            list: [OPERATOR.contentResponsible],
          },
        ]
      : []),
    {
      heading: "Verbraucherstreitbeilegung",
      paragraphs: [
        "Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit: https://ec.europa.eu/consumers/odr/",
        "Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle im Sinne des § 36 Verbraucherstreitbeilegungsgesetz (VSBG) teilzunehmen.",
      ],
    },
    {
      heading: "Haftung und Urheberrecht",
      paragraphs: [
        "Angaben zur Haftung für Inhalte und Links sowie zum Urheberrecht finden Sie im Haftungsausschluss.",
      ],
    },
  ],
};

const impressumEn: LegalDocument = {
  title: "Legal notice",
  updated: LEGAL_LAST_UPDATED,
  intro: [
    "Who operates this service, and how to reach us. This applies to readers everywhere.",
    "Explain is operated from Germany, so German and European Union law governs it wherever it is read. This page is also the provider identification required of us by § 5 DDG, the German Digital Services Act.",
    "The German version of this page is the legally authoritative one.",
  ],
  sections: [
    {heading: "Service provider", list: formatAddress()},
    {heading: "Contact", list: contactLines("Email", "Phone")},
    ...(OPERATOR.register
      ? [{heading: "Register entry", list: [OPERATOR.register]}]
      : []),
    ...(OPERATOR.vatId
      ? [
          {
            heading: "VAT identification number",
            paragraphs: [
              `VAT identification number under § 27a of the German VAT Act: ${OPERATOR.vatId}`,
            ],
          },
        ]
      : []),
    {
      heading: "Consumer dispute resolution",
      paragraphs: [
        "The European Commission provides a platform for online dispute resolution: https://ec.europa.eu/consumers/odr/",
        "We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board within the meaning of § 36 VSBG.",
      ],
    },
    {
      heading: "Liability and copyright",
      paragraphs: [
        "Liability for content and links, and copyright, are covered in the disclaimer.",
      ],
    },
  ],
};

/* ===========================================================================
   Haftungsausschluss
=========================================================================== */

const disclaimerDe: LegalDocument = {
  title: "Haftungsausschluss",
  updated: LEGAL_LAST_UPDATED,
  sections: [
    {
      heading: "Keine Rechtsberatung",
      paragraphs: [
        "Explain liest Briefe maschinell und erklärt sie in einfacher Sprache. Das ist keine Rechtsberatung und keine Rechtsdienstleistung im Sinne des Rechtsdienstleistungsgesetzes (RDG).",
        "Wir äußern uns nicht dazu, ob Sie Widerspruch einlegen, zahlen, bestreiten oder etwas anerkennen sollten. Für eine rechtliche Einschätzung wenden Sie sich bitte an eine Rechtsanwältin oder einen Rechtsanwalt, an eine anerkannte Beratungsstelle, an einen Sozialverband oder an die Stelle, die Ihnen geschrieben hat.",
      ],
    },
    {
      heading: "Automatisiert erstellte Inhalte",
      paragraphs: [
        "Zusammenfassungen, Fristen, Beträge, Aktenzeichen, Handlungsschritte und Antwortentwürfe werden von einem KI-Sprachmodell erzeugt. Solche Systeme können Inhalte falsch lesen, übersehen oder falsch zuordnen, auch wenn das Ergebnis sprachlich überzeugend wirkt.",
        "Maßgeblich ist stets der Brief selbst. Prüfen Sie jede Frist, jeden Betrag und jedes Aktenzeichen am Originalschreiben, bevor Sie handeln.",
        "Eine Gewähr für Richtigkeit, Vollständigkeit und Aktualität der erzeugten Inhalte können wir nicht übernehmen.",
      ],
    },
    {
      heading: "Fristerinnerungen",
      paragraphs: [
        "Erinnerungen werden auf Grundlage eines Datums versendet, das maschinell aus Ihrem Brief gelesen wurde. Wir übernehmen keine Gewähr dafür, dass dieses Datum zutrifft, dass eine Erinnerung versendet und zugestellt wird oder dass sie rechtzeitig ankommt.",
        "Verlassen Sie sich zur Einhaltung einer Frist nicht allein auf diese Erinnerungen.",
      ],
    },
    {
      heading: "Haftung für Inhalte",
      paragraphs: [
        "Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach den §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen.",
        "Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt. Eine diesbezügliche Haftung ist jedoch erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich. Bei Bekanntwerden von entsprechenden Rechtsverletzungen werden wir diese Inhalte umgehend entfernen.",
      ],
    },
    {
      heading: "Haftung für Links",
      paragraphs: [
        "Unser Angebot verweist auf Seiten amtlicher Stellen und auf Gesetzestexte. Auf die Inhalte dieser externen Seiten haben wir keinen Einfluss. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber der Seiten verantwortlich.",
        "Die verlinkten Seiten wurden zum Zeitpunkt der Verlinkung auf mögliche Rechtsverstöße überprüft; rechtswidrige Inhalte waren zu diesem Zeitpunkt nicht erkennbar. Eine permanente inhaltliche Kontrolle der verlinkten Seiten ist ohne konkrete Anhaltspunkte einer Rechtsverletzung nicht zumutbar. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Links umgehend entfernen.",
        "Amtliche Seiten ändern sich. Wir prüfen die verlinkten Quellen regelmäßig, können aber nicht zusichern, dass eine zitierte Seite zum Zeitpunkt Ihres Aufrufs unverändert ist.",
      ],
    },
    {
      heading: "Urheberrecht",
      paragraphs: [
        "Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechtes bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers.",
        "Soweit die Inhalte auf dieser Seite nicht vom Betreiber erstellt wurden, werden die Urheberrechte Dritter beachtet. Insbesondere werden Inhalte Dritter als solche gekennzeichnet. Sollten Sie dennoch auf eine Urheberrechtsverletzung aufmerksam werden, bitten wir um einen entsprechenden Hinweis. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Inhalte umgehend entfernen.",
        "Die von Ihnen hochgeladenen Briefe bleiben Ihre Inhalte. Wir verarbeiten sie ausschließlich, um Ihnen die angeforderte Erklärung bereitzustellen.",
      ],
    },
    {
      heading: "Verfügbarkeit des Dienstes",
      paragraphs: [
        "Ein Anspruch auf eine bestimmte Verfügbarkeit des Dienstes besteht nicht. Der Dienst kann jederzeit vorübergehend eingeschränkt oder dauerhaft eingestellt werden.",
      ],
    },
  ],
};

const disclaimerEn: LegalDocument = {
  title: "Disclaimer",
  updated: LEGAL_LAST_UPDATED,
  intro: [
    "Explain can be used from anywhere. What it can and cannot tell you does not change with your country, and nor does the following.",
    "The German version of this page is the legally authoritative one.",
  ],
  sections: [
    {
      heading: "This is not legal advice",
      paragraphs: [
        "Explain reads letters automatically and explains them in plain language. It is not legal advice, and not a legal service within the meaning of the German Legal Services Act (RDG) or of any equivalent law where you live.",
        "We take no position on whether you should object, pay, dispute or admit anything. For a legal assessment, speak to a lawyer, a recognised advice service, or the body that wrote to you.",
      ],
    },
    {
      heading: "Which countries the official sources cover",
      paragraphs: [
        "This matters more than anything else on this page if you are not in Germany. Explain cites official sources, and the collection of sources it searches is currently made up of German federal and state authority pages.",
        "A letter from anywhere else is still read and still explained. What it will not have is an official source behind each step, and the result says so rather than implying otherwise: steps appear marked as having no official source. Treat those as a reading of your letter and nothing more.",
        "Procedure, deadlines and the consequences of missing one differ by country. An explanation that sounds confident is not evidence that it matches the law where you are.",
      ],
    },
    {
      heading: "Automatically generated content",
      paragraphs: [
        "Summaries, deadlines, amounts, reference numbers, action steps and reply drafts are produced by an AI language model. Such systems can misread, miss or misattribute content, even when the result reads convincingly.",
        "The letter itself always governs. Check every deadline, amount and reference number against the original before you act. We cannot warrant the accuracy, completeness or currency of generated content.",
      ],
    },
    {
      heading: "Deadline reminders",
      paragraphs: [
        "Reminders are sent based on a date read automatically from your letter. We do not warrant that this date is correct, that a reminder is sent or delivered, or that it arrives in time. Do not rely on them alone to meet a deadline.",
      ],
    },
    {
      heading: "Liability for content and links",
      paragraphs: [
        "As a service provider we are responsible for our own content under § 7(1) DDG and general law. Under §§ 8 to 10 DDG we are not obliged to monitor transmitted or stored third-party information.",
        "We link to official pages and legislation. We have no influence over their content; the respective provider or operator is always responsible for it. Official pages change, and we cannot guarantee a cited page is unchanged when you open it. We remove links promptly if we become aware of an infringement.",
      ],
    },
    {
      heading: "Copyright",
      paragraphs: [
        "Content created by the operator on these pages is subject to German copyright law, and to the copyright law of your own country where that applies. Reproduction, adaptation, distribution and any kind of exploitation beyond the limits of copyright require the written consent of the respective author or creator.",
        "Letters you upload remain your content. We process them solely to provide the explanation you asked for.",
      ],
    },
    {
      heading: "Availability",
      paragraphs: [
        "We do not warrant any particular availability. The service may be restricted or discontinued at any time, in any country.",
      ],
    },
    {
      heading: "Governing law",
      paragraphs: [
        "German law applies, excluding its conflict-of-laws rules.",
        "If you use Explain as a consumer, this does not take away the protection given to you by the mandatory consumer law of the country you live in. Where that law gives you more than this page does, it is that law which applies.",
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
    "Diese Datenschutzerklärung informiert Sie nach Art. 13 DSGVO darüber, welche personenbezogenen Daten wir verarbeiten, wenn Sie Explain nutzen, zu welchem Zweck und auf welcher Rechtsgrundlage, an wen wir sie weitergeben und welche Rechte Ihnen zustehen.",
  ],
  sections: [
    {
      heading: "1. Verantwortlicher",
      paragraphs: [
        "Verantwortlicher im Sinne des Art. 4 Nr. 7 DSGVO ist:",
        formatAddress().join(", "),
        ...(OPERATOR.email
          ? [`E-Mail für Datenschutzanfragen: ${OPERATOR.email}`]
          : []),
        "Ein Datenschutzbeauftragter ist nicht bestellt, da die Voraussetzungen des Art. 37 DSGVO in Verbindung mit § 38 BDSG nicht vorliegen. Für alle Anliegen zum Datenschutz wenden Sie sich bitte an die oben genannte Adresse.",
      ],
    },
    {
      heading: "2. Verarbeitete Daten",
      list: [
        "Briefe, die Sie hochladen: das Foto oder die PDF-Datei sowie der daraus maschinell gelesene Text.",
        "Die Auswertung des Briefes: Zusammenfassung, Absender, Briefart, Frist, Betrag, Aktenzeichen, Handlungsschritte und Risikohinweise.",
        "Ihre E-Mail-Adresse, wenn Sie ein Konto anlegen, um Briefe zu speichern.",
        "Ihre Nachfragen zu einem gespeicherten Brief sowie die dazugehörigen Antworten.",
        "Server-Logfiles, die Ihr Browser beim Aufruf automatisch übermittelt (siehe Ziffer 3).",
      ],
    },
    {
      heading: "3. Server-Logfiles",
      paragraphs: [
        "Beim Aufruf dieser Seite erhebt unser Hosting-Dienstleister automatisch Daten, die Ihr Browser übermittelt. Dazu gehören insbesondere die IP-Adresse, Datum und Uhrzeit der Anfrage, die aufgerufene Adresse, der Referrer sowie Browser- und Betriebssystemangaben.",
        "Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse liegt im technisch fehlerfreien Betrieb, in der Sicherheit der Systeme und in der Abwehr von Angriffen.",
        "Diese Daten werden nicht mit anderen Datenquellen zusammengeführt und nicht zur Identifizierung einzelner Personen ausgewertet.",
      ],
    },
    {
      heading: "4. Besondere Kategorien personenbezogener Daten",
      paragraphs: [
        "Amtliche Briefe können besonders schützenswerte Daten im Sinne des Art. 9 Abs. 1 DSGVO enthalten, etwa Angaben zu Gesundheit, zu Sozialleistungen oder zu Ihrer persönlichen Lebenssituation. Welche Daten dies im Einzelfall sind, bestimmen allein Sie durch die Wahl des Briefes, den Sie hochladen.",
        "Wir verarbeiten solche Daten ausschließlich auf Grundlage Ihrer ausdrücklichen Einwilligung nach Art. 9 Abs. 2 lit. a DSGVO. Diese Einwilligung erteilen Sie, indem Sie einen Brief hochladen. Sie können sie jederzeit mit Wirkung für die Zukunft widerrufen, indem Sie den Brief oder Ihr Konto löschen.",
        "Bitte laden Sie keine Briefe hoch, deren Inhalt Sie nicht an die unter Ziffer 6 genannten Dienstleister übermitteln möchten.",
      ],
    },
    {
      heading: "5. Zwecke und Rechtsgrundlagen",
      list: [
        "Brief lesen und erklären: Art. 6 Abs. 1 lit. b DSGVO, bei besonderen Kategorien zusätzlich Art. 9 Abs. 2 lit. a DSGVO.",
        "Konto und Anmeldung über einen per E-Mail versandten Link: Art. 6 Abs. 1 lit. b DSGVO.",
        "Speichern Ihrer Briefe im Archiv: Art. 6 Abs. 1 lit. b DSGVO.",
        "Erinnerungen an Fristen: Art. 6 Abs. 1 lit. b DSGVO, da Sie diese Funktion mit dem Speichern eines Briefes gezielt in Anspruch nehmen.",
        "Betrieb, Sicherheit und Stabilität der Seite: Art. 6 Abs. 1 lit. f DSGVO.",
      ],
    },
    {
      heading: "6. Empfänger und Auftragsverarbeiter",
      paragraphs: [
        "Wir setzen die folgenden Dienstleister ein, die personenbezogene Daten weisungsgebunden in unserem Auftrag verarbeiten (Art. 28 DSGVO):",
      ],
      list: [
        "Anthropic PBC, USA: erhält den hochgeladenen Brief als Bild oder PDF, den daraus gelesenen Text sowie Ihre Nachfragen, um die Erklärung und Antwortentwürfe zu erzeugen.",
        "Voyage AI, USA: erhält eine kurze, aus Ihrem Brief abgeleitete Suchanfrage sowie Ihre Nachfragen, um passende Stellen in offiziellen Quellen zu finden. Der Brief selbst wird nicht an diesen Dienst übermittelt.",
        "Supabase, Inc., USA: Datenbank und Anmeldung. Die Datenbank wird in der Region Frankfurt am Main innerhalb der Europäischen Union betrieben.",
        "Vercel Inc., USA: Hosting, Auslieferung der Seite, Server-Logfiles und Reichweitenmessung (siehe Ziffer 9).",
        "Resend (Plus Five Five, Inc.), USA: Versand der Anmelde- und Erinnerungs-E-Mails.",
      ],
    },
    {
      heading: "7. Übermittlung in Drittländer",
      paragraphs: [
        "Ein Teil der unter Ziffer 6 genannten Dienstleister hat seinen Sitz in den Vereinigten Staaten von Amerika. Insoweit findet eine Übermittlung personenbezogener Daten in ein Drittland statt.",
        "Die Übermittlung erfolgt auf Grundlage geeigneter Garantien nach Art. 46 Abs. 2 lit. c DSGVO, insbesondere der Standardvertragsklauseln der Europäischen Kommission, soweit sich der jeweilige Empfänger nicht auf den Angemessenheitsbeschluss der Europäischen Kommission zum EU-US Data Privacy Framework stützen kann.",
        "Wir weisen darauf hin, dass trotz dieser Garantien nicht ausgeschlossen werden kann, dass Behörden in Drittländern unter bestimmten Voraussetzungen auf übermittelte Daten zugreifen.",
      ],
    },
    {
      heading: "8. Speicherdauer",
      list: [
        "Gespeicherte Briefe, Fristen und Nachfragen bleiben gespeichert, bis Sie sie löschen oder Ihr Konto löschen.",
        "Löschen Sie einen Brief, werden auch dessen Fristen, Erinnerungen und Nachfragen gelöscht.",
        "Löschen Sie Ihr Konto, werden das Konto und sämtliche damit verbundenen Daten gelöscht. Eine Kopie behalten wir nicht zurück.",
        "Nutzen Sie Explain ohne Konto, speichern wir weder den Brief noch dessen Auswertung dauerhaft.",
        "Server-Logfiles werden von unserem Hosting-Dienstleister nach kurzer Zeit automatisch gelöscht, soweit sie nicht zur Aufklärung eines konkreten Sicherheitsvorfalls benötigt werden.",
      ],
    },
    {
      heading: "9. Cookies und Reichweitenmessung",
      paragraphs: [
        "Wir setzen ausschließlich technisch notwendige Cookies ein, die Ihre Anmeldung aufrechterhalten. Ohne diese Cookies könnten Sie sich nicht anmelden und Ihr Archiv nicht aufrufen.",
        "Diese Cookies sind nach § 25 Abs. 2 Nr. 2 TDDDG einwilligungsfrei, da sie für die Bereitstellung eines von Ihnen ausdrücklich gewünschten Dienstes unbedingt erforderlich sind. Eine Einwilligungsabfrage ist daher nicht erforderlich.",
        "Zur Reichweitenmessung nutzen wir Vercel Web Analytics, einen Dienst der Vercel Inc., USA. Erfasst werden die aufgerufenen Seiten, die Verweisquelle, Gerätetyp, Browser und ein aus technischen Angaben abgeleiteter, täglich wechselnder Kennwert. Der Dienst setzt keine Cookies und speichert oder liest keine Informationen auf Ihrem Endgerät.",
        "Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse liegt darin zu erkennen, welche Seiten genutzt werden und an welcher Stelle die Anwendung fehlerhaft oder unverständlich ist. Eine Einwilligung nach § 25 TDDDG halten wir für nicht erforderlich, weil keine Informationen auf Ihrem Endgerät gespeichert oder ausgelesen werden.",
        "Wir erstellen keine Nutzerprofile, führen diese Daten nicht mit anderen Quellen zusammen und verfolgen Sie nicht über andere Websites hinweg. Der Inhalt Ihrer Briefe wird nicht an diesen Dienst übermittelt. Sie können der Verarbeitung nach Art. 21 DSGVO jederzeit widersprechen.",
      ],
    },
    {
      heading: "10. Verschlüsselung",
      paragraphs: [
        "Diese Seite nutzt aus Gründen der Sicherheit und zum Schutz der Übertragung vertraulicher Inhalte eine TLS-Verschlüsselung. Eine verschlüsselte Verbindung erkennen Sie daran, dass die Adresszeile des Browsers mit https:// beginnt.",
      ],
    },
    {
      heading: "11. Ihre Rechte",
      paragraphs: [
        "Ihnen stehen gegenüber dem Verantwortlichen die folgenden Rechte zu: Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16 DSGVO), Löschung (Art. 17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO), Datenübertragbarkeit (Art. 20 DSGVO) sowie Widerspruch gegen die Verarbeitung (Art. 21 DSGVO).",
        "Soweit wir Daten auf Grundlage Ihrer Einwilligung verarbeiten, können Sie diese jederzeit mit Wirkung für die Zukunft widerrufen. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung bleibt unberührt.",
        "Löschung und Widerruf können Sie unmittelbar in der Anwendung ausüben: Sie können einzelne Briefe sowie Ihr gesamtes Konto jederzeit selbst löschen.",
      ],
    },
    {
      heading: "12. Beschwerderecht bei der Aufsichtsbehörde",
      paragraphs: [
        "Unbeschadet anderweitiger Rechtsbehelfe steht Ihnen nach Art. 77 DSGVO das Recht zu, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren, insbesondere in dem Mitgliedstaat Ihres Aufenthaltsortes, Ihres Arbeitsplatzes oder des Ortes des mutmaßlichen Verstoßes.",
        ...(OPERATOR.dataProtectionAuthority
          ? [`Die für uns zuständige Aufsichtsbehörde ist: ${OPERATOR.dataProtectionAuthority}`]
          : []),
        "Eine Liste der deutschen Aufsichtsbehörden finden Sie unter https://www.bfdi.bund.de/DE/Service/Anschriften/anschriften_node.html",
      ],
    },
    {
      heading: "13. Erforderlichkeit der Bereitstellung",
      paragraphs: [
        "Sie sind weder gesetzlich noch vertraglich verpflichtet, uns personenbezogene Daten bereitzustellen. Ohne den Brief können wir diesen jedoch nicht erklären, und ohne Ihre E-Mail-Adresse können wir kein Konto anlegen und keine Erinnerungen versenden.",
      ],
    },
    {
      heading: "14. Automatisierte Entscheidungsfindung",
      paragraphs: [
        "Die Auswertung Ihres Briefes erfolgt automatisiert. Eine automatisierte Entscheidung im Sinne des Art. 22 Abs. 1 DSGVO liegt jedoch nicht vor: Das Ergebnis ist eine Erklärung zu Ihrer Information. Es entfaltet Ihnen gegenüber keine rechtliche Wirkung und beeinträchtigt Sie nicht in ähnlicher Weise erheblich.",
      ],
    },
    {
      heading: "15. Minderjährige",
      paragraphs: [
        "Dieses Angebot richtet sich nicht an Kinder. Personen unter 16 Jahren sollten ohne Zustimmung der Erziehungsberechtigten keine personenbezogenen Daten übermitteln.",
      ],
    },
    {
      heading: "16. Änderungen dieser Datenschutzerklärung",
      paragraphs: [
        "Wir passen diese Datenschutzerklärung an, sobald Änderungen der von uns durchgeführten Datenverarbeitung dies erforderlich machen. Es gilt die jeweils auf dieser Seite veröffentlichte Fassung. Das Datum der letzten Aktualisierung finden Sie oben.",
      ],
    },
  ],
};

const privacyEn: LegalDocument = {
  title: "Privacy policy",
  updated: LEGAL_LAST_UPDATED,
  intro: [
    "This informs you under Art. 13 GDPR what personal data we process when you use Explain, for what purpose and on what legal basis, who receives it, and what rights you have.",
    "It applies to every reader, wherever you are. We are established in the European Union, so the GDPR governs what we do with your data no matter which country you use Explain from.",
    "The German version of this page is the legally authoritative one.",
  ],
  sections: [
    {
      heading: "1. Controller",
      paragraphs: [
        "The controller within the meaning of Art. 4(7) GDPR is:",
        formatAddress().join(", "),
        ...(OPERATOR.email
          ? [`Email for data protection requests: ${OPERATOR.email}`]
          : []),
        "No data protection officer has been appointed, as the conditions of Art. 37 GDPR together with § 38 BDSG are not met. Please direct all data protection matters to the address above.",
      ],
    },
    {
      heading: "2. Data we process",
      list: [
        "Letters you upload: the photo or PDF, and the text read from it.",
        "The analysis: summary, sender, letter type, deadline, amount, reference number, action steps and risk flags.",
        "Your email address, if you create an account to save letters.",
        "Your follow-up questions about a saved letter, and the answers.",
        "Server log files your browser transmits automatically (see section 3).",
      ],
    },
    {
      heading: "3. Server log files",
      paragraphs: [
        "When you open this site, our hosting provider automatically collects data your browser transmits: IP address, date and time of the request, the address requested, the referrer, and browser and operating system details.",
        "The legal basis is Art. 6(1)(f) GDPR. Our legitimate interest lies in technically faultless operation, system security and defending against attacks.",
        "This data is not merged with other sources and is not analysed to identify individuals.",
      ],
    },
    {
      heading: "4. Special categories of data",
      paragraphs: [
        "Official letters can contain special category data under Art. 9(1) GDPR, for example about health, social benefits or your personal circumstances. You alone determine what that is, by choosing which letter to upload.",
        "We process such data solely on the basis of your explicit consent under Art. 9(2)(a) GDPR, given when you upload a letter. You may withdraw it at any time with effect for the future by deleting the letter or your account.",
        "Please do not upload letters whose contents you do not wish transmitted to the processors in section 6.",
      ],
    },
    {
      heading: "5. Purposes and legal bases",
      list: [
        "Reading and explaining a letter: Art. 6(1)(b) GDPR, and additionally Art. 9(2)(a) for special category data.",
        "Account and sign-in via an emailed link: Art. 6(1)(b) GDPR.",
        "Storing your letters: Art. 6(1)(b) GDPR.",
        "Deadline reminders: Art. 6(1)(b) GDPR.",
        "Operating, securing and stabilising the site: Art. 6(1)(f) GDPR.",
      ],
    },
    {
      heading: "6. Recipients and processors",
      paragraphs: [
        "We use the following processors, acting on our instructions under Art. 28 GDPR:",
      ],
      list: [
        "Anthropic PBC, USA: receives the uploaded letter as image or PDF, the text read from it, and your follow-up questions, to produce the explanation and reply drafts.",
        "Voyage AI, USA: receives a short search query derived from your letter, and your follow-up questions, to find relevant passages in official sources. The letter itself is not transmitted to this service.",
        "Supabase, Inc., USA: database and authentication. The database runs in the Frankfurt am Main region within the European Union.",
        "Vercel Inc., USA: hosting, delivery, server log files and audience measurement (see section 9).",
        "Resend (Plus Five Five, Inc.), USA: sending sign-in and reminder emails.",
      ],
    },
    {
      heading: "7. Transfers to third countries",
      paragraphs: [
        "Some processors in section 6 are established in the United States, so personal data is transferred to a third country.",
        "Transfers rely on appropriate safeguards under Art. 46(2)(c) GDPR, in particular the European Commission's Standard Contractual Clauses, unless the recipient can rely on the Commission's adequacy decision on the EU-US Data Privacy Framework.",
        "Despite those safeguards, access by authorities in third countries cannot be ruled out.",
      ],
    },
    {
      heading: "8. Retention",
      list: [
        "Saved letters, deadlines and questions are kept until you delete them or delete your account.",
        "Deleting a letter also deletes its deadlines, reminders and questions.",
        "Deleting your account deletes the account and all associated data. We keep no copy.",
        "If you use Explain without an account, neither the letter nor its analysis is stored permanently.",
        "Server log files are deleted automatically by our hosting provider after a short period, unless needed to investigate a specific security incident.",
      ],
    },
    {
      heading: "9. Cookies and audience measurement",
      paragraphs: [
        "We use only strictly necessary cookies, which keep you signed in. Without them you could not sign in or open your archive.",
        "These require no consent under § 25(2)(2) TDDDG, as they are strictly necessary for a service you expressly requested, so no consent banner is needed.",
        "For audience measurement we use Vercel Web Analytics, a service of Vercel Inc., USA. It records the pages opened, the referrer, device type, browser, and a daily-rotating value derived from technical details. It sets no cookies and neither stores nor reads information on your device.",
        "The legal basis is Art. 6(1)(f) GDPR. Our legitimate interest is in knowing which pages are used and where the app is broken or unclear. We consider consent under § 25 TDDDG unnecessary, because nothing is stored on or read from your device.",
        "We build no user profiles, do not combine this data with other sources, and do not follow you across other websites. The contents of your letters are not sent to this service. You may object to this processing at any time under Art. 21 GDPR.",
      ],
    },
    {
      heading: "10. Encryption",
      paragraphs: [
        "This site uses TLS encryption for security and to protect the transmission of confidential content. You can recognise an encrypted connection by the address bar beginning with https://",
      ],
    },
    {
      heading: "11. Your rights",
      paragraphs: [
        "You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20) and objection (Art. 21).",
        "Where we rely on consent, you may withdraw it at any time with effect for the future, without affecting the lawfulness of processing before withdrawal.",
        "You can exercise erasure directly in the app: you may delete individual letters and your entire account yourself, at any time.",
        "These rights are not limited to readers in Europe. They follow from where we are established rather than from where you live, so you have them wherever you are. Where your own country's law gives you further rights, those apply in addition and we will honour them.",
      ],
    },
    {
      heading: "12. Right to complain to a supervisory authority",
      paragraphs: [
        "Without prejudice to other remedies, Art. 77 GDPR gives you the right to complain to a data protection supervisory authority, in particular in the member state of your residence, place of work, or the place of the alleged infringement.",
        ...(OPERATOR.dataProtectionAuthority
          ? [`The authority competent for us is: ${OPERATOR.dataProtectionAuthority}`]
          : []),
        "A list of the German supervisory authorities is available at https://www.bfdi.bund.de/DE/Service/Anschriften/anschriften_node.html",
      ],
    },
    {
      heading: "13. Whether you must provide data",
      paragraphs: [
        "You are under no statutory or contractual obligation to provide personal data. Without the letter we cannot explain it, and without your email address we cannot create an account or send reminders.",
      ],
    },
    {
      heading: "14. Automated decision-making",
      paragraphs: [
        "The analysis of your letter is automated, but it is not an automated decision within the meaning of Art. 22(1) GDPR: the result is an explanation for your information. It produces no legal effect concerning you and does not similarly significantly affect you.",
      ],
    },
    {
      heading: "15. Minors",
      paragraphs: [
        "This service is not directed at children. People under 16 should not submit personal data without the consent of a parent or guardian.",
      ],
    },
    {
      heading: "16. Changes to this policy",
      paragraphs: [
        "We update this policy when changes to our processing make it necessary. The version published on this page applies. The date of the last update is shown above.",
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
