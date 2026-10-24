/**
 * Who operates this service.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 *  FILL THIS IN BEFORE LAUNCH. The imprint is not legally valid until you do.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * § 5 DDG requires the operator's real name, postal address and an electronic
 * contact to be "leicht erkennbar, unmittelbar erreichbar und ständig
 * verfügbar". None of it can be generated, so these fields are empty rather
 * than filled with specimen values: a wrong imprint is worse than an obviously
 * unfinished one, because it looks complete and nobody goes back to fix it.
 *
 * While any required field is empty the legal pages show a notice and serve
 * `noindex, nofollow`. Both clear automatically once the details are real.
 *
 * A note on the address, since it is the one field people want to omit: § 5
 * DDG asks for a "ladungsfähige Anschrift" - an address at which legal post
 * can actually be served. It does not have to be where you live. A business
 * address from a provider who accepts service on your behalf works; a P.O.
 * box, or a mail-scanning service with no authority to accept service, does
 * not. Leaving the address out altogether is not one of the options.
 *
 * What you need:
 *
 * - A private individual: full name, and an address where you can actually be
 *   reached. A P.O. box is not sufficient.
 * - A company: the company name including its legal form (GmbH, UG
 *   (haftungsbeschränkt), GbR …), the managing directors or authorised
 *   representatives, and the register court with the registration number.
 * - A USt-IdNr. only if one has been issued to you (§ 27a UStG). A
 *   Steuernummer is not the same thing and does not belong here.
 */

export type Operator = {
  /** Full legal name, or company name including its legal form. */
  name: string;
  /** Companies only: managing directors or authorised representatives. */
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
  /** § 18 Abs. 2 MStV, only for journalistic or editorial content. */
  contentResponsible?: string;
  /**
   * The data protection authority of the federal state you are based in, for
   * the complaint notice. Example: "Berliner Beauftragte für Datenschutz und
   * Informationsfreiheit". Naming it is good practice; the right to complain
   * stands either way.
   */
  dataProtectionAuthority?: string;
};

export const OPERATOR: Operator = {
  name: "Eunice Ogunrinde",
  street: "",
  postalCode: "",
  city: "",
  country: "Deutschland",
  email: "eunicemodupe62@gmail.com",

  // Optional. Leave undefined where it does not apply; do not invent a value.
  representedBy: undefined,
  phone: undefined,
  register: undefined,
  vatId: undefined,
  supervisoryAuthority: undefined,
  contentResponsible: undefined,
  dataProtectionAuthority: undefined,
};

/** The required fields, in the order a reader would expect them. */
const REQUIRED_FIELDS = [
  "name",
  "street",
  "postalCode",
  "city",
  "email",
] as const satisfies ReadonlyArray<keyof Operator>;

export function isOperatorComplete(operator: Operator = OPERATOR): boolean {
  return REQUIRED_FIELDS.every(
    (field) => (operator[field] ?? "").toString().trim().length > 0,
  );
}

/**
 * A field § 5 DDG requires. Exported as a union so the notice on the legal
 * pages can look each one up in the message catalogue and have a missing
 * label fail to compile rather than render blank.
 */
export type RequiredOperatorField = (typeof REQUIRED_FIELDS)[number];

/** The fields still to be filled in, for the notice on the legal pages. */
export function missingOperatorFields(
  operator: Operator = OPERATOR,
): RequiredOperatorField[] {
  return REQUIRED_FIELDS.filter(
    (field) => (operator[field] ?? "").toString().trim().length === 0,
  );
}

/**
 * The data protection contact.
 *
 * Only a formally appointed Datenschutzbeauftragter needs naming (Art. 37
 * GDPR, § 38 BDSG: generally required once 20 or more people are constantly
 * engaged in automated processing). Most small operators have none and give
 * their own contact instead, which is what this does.
 */
export const DATA_PROTECTION_CONTACT = {
  hasAppointedOfficer: false,
  get email() {
    return OPERATOR.email;
  },
};
