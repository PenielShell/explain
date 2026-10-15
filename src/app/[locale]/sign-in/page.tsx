import {getTranslations} from "next-intl/server";
import {redirect} from "next/navigation";
import SignInForm from "@/components/sign-in-form";
import {getCurrentUser} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{locale: string}>;
  searchParams: Promise<{next?: string; error?: string}>;
}) {
  const {locale} = await params;
  const {next, error} = await searchParams;

  // Already signed in: nothing to do here.
  const user = await getCurrentUser();
  if (user) redirect(`/${locale}${next?.startsWith("/") ? next : "/letters"}`);

  const t = await getTranslations("Auth");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">
        {t("signInTitle")}
      </h1>
      <p className="mt-3 text-sm/relaxed opacity-70">{t("signInPrompt")}</p>

      <div className="mt-8">
        <SignInForm next={next ?? "/letters"} linkError={error === "link"} />
      </div>
    </main>
  );
}
