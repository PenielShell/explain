import {getTranslations} from "next-intl/server";
import {redirect} from "next/navigation";
import DeleteAccount from "@/components/delete-account";
import SignOutButton from "@/components/sign-out-button";
import {Link} from "@/i18n/navigation";
import {getCurrentUser} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  params,
}: {
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/sign-in?next=/account`);

  const t = await getTranslations("Account");
  const tArchive = await getTranslations("Archive");

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-3 text-sm opacity-70">
        {t("email", {email: user.email ?? ""})}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Link
          href="/letters"
          className="text-sm underline underline-offset-4 opacity-70 hover:opacity-100"
        >
          {tArchive("title")}
        </Link>
        <SignOutButton />
      </div>

      <div className="mt-10">
        <DeleteAccount />
      </div>
    </main>
  );
}
