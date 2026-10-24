import {useTranslations} from "next-intl";
import type {LegalDocument} from "@/lib/legal/content";
import {missingOperatorFields} from "@/lib/legal/operator";

/**
 * Renders one legal document on a sheet.
 *
 * If the operator details are still placeholders it says so, loudly, at the
 * top. An imprint that looks finished but carries invented details is worse
 * than one that is visibly unfinished, because nobody goes back to fix it.
 */
export default function LegalDocumentView({document}: {document: LegalDocument}) {
  const t = useTranslations("Legal");
  const missing = missingOperatorFields();

  return (
    <article className="sheet settle rounded-sm px-6 py-9 sm:px-10 sm:py-12">
      <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">
        {document.title}
      </h1>
      <p className="letterhead mt-2 text-[0.7rem]">
        {t("updated", {date: new Date(`${document.updated}T00:00:00Z`)})}
      </p>

      {missing.length > 0 ? (
        <section
          role="alert"
          className="mt-6 border-2 border-dashed border-stamp/60 p-5"
        >
          <h2 className="font-mono text-xs font-bold tracking-wider uppercase text-stamp">
            {t("incompleteTitle")}
          </h2>
          <p className="mt-2 text-base/relaxed text-ink-soft">
            {t("incompleteBody")}
          </p>
          <p className="mt-2 font-mono text-[0.7rem] text-ink-faint">
            {t("incompleteFields", {
              fields: missing
                .map((field) => t(`field.${field}`))
                .join(", "),
            })}
          </p>
        </section>
      ) : null}

      {document.intro?.map((paragraph) => (
        <p key={paragraph} className="mt-5 text-base/relaxed text-ink-soft">
          {paragraph}
        </p>
      ))}

      <div className="mt-8 flex flex-col gap-8">
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="letterhead text-[0.72rem]">{section.heading}</h2>

            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="mt-2.5 text-base/relaxed">
                {paragraph}
              </p>
            ))}

            {section.list ? (
              <ul className="mt-2.5 flex flex-col gap-1.5">
                {section.list.map((item) => (
                  <li key={item} className="text-base/relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </article>
  );
}
