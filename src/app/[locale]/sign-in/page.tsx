import {getTranslations} from "next-intl/server";
import {redirect} from "next/navigation";
import AuthPanel from "@/components/auth-panel";
import {getCurrentUser} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// Behind a login, so it must never be indexed. robots.txt disallows it too;
// this is the belt to that braces, since a disallowed URL can still be indexed
// from an external link.
export const metadata = {robots: {index: false, follow: false}};


export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{locale: string}>;
  searchParams: Promise<{next?: string; error?: string; mode?: string}>;
}) {
  const {locale} = await params;
  const {next, error, mode} = await searchParams;

  // Already signed in: nothing to do here.
  const user = await getCurrentUser();
  if (user) redirect(`/${locale}${next?.startsWith("/") ? next : "/letters"}`);

  const t = await getTranslations("Auth");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 py-16">
      <div className="sheet rounded-sm px-7 py-9">
        <h1 className="text-3xl font-medium tracking-tight">
          {t("signInTitle")}
        </h1>
        <p className="mt-3 text-base/relaxed text-ink-soft">
          {t("signInPrompt")}
        </p>

        <div className="mt-8">
          <AuthPanel
            next={next ?? "/letters"}
            linkProblem={
              error === "link" || error === "browser" ? error : undefined
            }
            // `?mode=signup` arrives from the start page, so that link opens
            // on the form it promised rather than on sign-in.
            startInSignUp={mode === "signup"}
          />
        </div>
      </div>
    </main>
  );
}
