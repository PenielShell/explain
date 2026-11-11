import {getTranslations} from "next-intl/server";
import {redirect} from "next/navigation";
import DeleteAccount from "@/components/delete-account";
import SignedInBar from "@/components/signed-in-bar";
import SignOutButton from "@/components/sign-out-button";
import {Link} from "@/i18n/navigation";
import {getCurrentUser} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// Behind a login, so it must never be indexed. robots.txt disallows it too;
// this is the belt to that braces, since a disallowed URL can still be indexed
// from an external link.
export const metadata = {robots: {index: false, follow: false}};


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
    <>
      <SignedInBar />

      <main className="mx-auto w-full max-w-xl flex-1 px-6 py-12">
        <h1 className="font-mono text-sm uppercase tracking-[0.2em] text-canvas-ink/80">
          {t("title")}
        </h1>
        <p className="mt-3 font-mono text-xs text-canvas-ink/60">
          {t("email", {email: user.email ?? ""})}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            href="/letters"
            className="font-mono text-xs uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
          >
            {tArchive("title")}
          </Link>
          <SignOutButton />
        </div>

        <div className="mt-10">
          <DeleteAccount />
        </div>
      </main>
    </>
  );
}
