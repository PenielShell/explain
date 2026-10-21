/**
 * Who operates this service.
 *
 * § 5 DDG requires the operator's real name, postal address and an electronic
 * contact to be "leicht erkennbar, unmittelbar erreichbar und ständig
 * verfügbar". None of it can be guessed or generated: an Impressum with wrong
 * details is worse than an obviously unfinished one, because it looks
 * complete. So every field starts as a placeholder, `isOperatorComplete()`
 * reports whether they have been filled in, and the pages show a warning until
 * they are.
 *
 * A postbox is not sufficient; the address must be one where the operator can
 * actually be reached. A private individual gives their name; a GmbH or UG
 * must also give its legal form, its managing directors, and its register and
 * registration number.
 */

export type Operator = {
  /** Full legal name, or company name including its legal form. */
  name: string;
  /** Only for companies: managing directors / authorised representatives. */
  representedBy?: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  email: string;
  phone?: string;
  /** Register court and number, e.g. "Amtsgericht Berlin, HRB 12345". */
  register?: string;
  /** USt-IdNr. under § 27a UStG, if one has been issued. */
  vatId?: string;
  /** Only where a regulated profession applies (§ 5 Abs. 1 Nr. 5 DDG). */
  supervisoryAuthority?: string;
  /** Responsible for content under § 18 Abs. 2 MStV, if journalistic content. */
  contentResponsible?: string;
};

const PLACEHOLDER = "TODO";

export const OPERATOR: Operator = {
  name: `${PLACEHOLDER}: Vollständiger Name oder Firma mit Rechtsform`,
  street: `${PLACEHOLDER}: Straße und Hausnummer`,
  postalCode: `${PLACEHOLDER}: PLZ`,
  city: `${PLACEHOLDER}: Ort`,
  country: "Deutschland",
  email: `${PLACEHOLDER}: kontakt@ihre-domain.de`,
  // Everything below is conditional. Delete what does not apply rather than
  // leaving a placeholder in a published Impressum.
  representedBy: undefined,
  phone: undefined,
  register: undefined,
  vatId: undefined,
  supervisoryAuthority: undefined,
  contentResponsible: undefined,
};

/** True once no required field is still a placeholder. */
export function isOperatorComplete(operator: Operator = OPERATOR): boolean {
  const required = [
    operator.name,
    operator.street,
    operator.postalCode,
    operator.city,
    operator.email,
  ];
  return required.every(
    (value) => value.trim().length > 0 && !value.includes(PLACEHOLDER),
  );
}

/** The fields still to be filled in, for the warning banner. */
export function missingOperatorFields(operator: Operator = OPERATOR): string[] {
  const entries: Array<[string, string]> = [
    ["name", operator.name],
    ["street", operator.street],
    ["postalCode", operator.postalCode],
    ["city", operator.city],
    ["email", operator.email],
  ];
  return entries
    .filter(([, value]) => !value.trim() || value.includes(PLACEHOLDER))
    .map(([field]) => field);
}

/**
 * The data-protection contact.
 *
 * Only a formally appointed Datenschutzbeauftragter needs naming (Art. 37
 * GDPR, § 38 BDSG: generally required once 20+ people are regularly engaged in
 * automated processing). Most small operators have none, and must still give a
 * contact for data-protection requests, which is the operator themselves.
 */
export const DATA_PROTECTION_CONTACT = {
  hasAppointedOfficer: false,
  email: OPERATOR.email,
};
