import {getTranslations} from "next-intl/server";
import SignOutButton from "@/components/sign-out-button";
import {Link} from "@/i18n/navigation";
import {getCurrentUser} from "@/lib/supabase-server";

/**
 * A standing indication that the reader is signed in, on every page.
 *
 * Without it, nothing outside /account and /letters showed any sign of a
 * session: a signed-in reader explained a letter and was asked for their
 * email address again, with no way to tell they were already in.
 *
 * Renders nothing at all when signed out, so the start page is unchanged for
 * a first-time visitor and no layout shifts for anyone who is not using an
 * account.
 */
export default async function SignedInBar() {
  const user = await getCurrentUser();
  if (!user?.email) return null;

  const t = await getTranslations("Auth");
  const tAccount = await getTranslations("Account");

  return (
    <div className="border-b border-paper/15 bg-ink/20">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-end gap-x-4 gap-y-2 px-6 py-2">
        {/* The address, not just an icon: on a shared or household device,
            which account you are in matters more than that you are in one. */}
        <span
          className="mr-auto flex min-w-0 items-center gap-2 font-mono text-[0.65rem] uppercase tracking-wider text-paper/60"
          title={user.email}
        >
          <span
            aria-hidden="true"
            className="grid size-5 shrink-0 place-items-center rounded-full border border-paper/40 text-[0.6rem] text-paper/70"
          >
            {/* Their initial, as a stamped monogram. */}
            {user.email.slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate">{user.email}</span>
        </span>

        <Link
          href="/letters"
          className="font-mono text-[0.65rem] uppercase tracking-wider text-paper/70 underline decoration-dotted underline-offset-4 transition-colors hover:text-paper"
        >
          {t("viewArchive")}
        </Link>

        <Link
          href="/account"
          className="font-mono text-[0.65rem] uppercase tracking-wider text-paper/70 underline decoration-dotted underline-offset-4 transition-colors hover:text-paper"
        >
          {tAccount("title")}
        </Link>

        <SignOutButton />
      </div>
    </div>
  );
}
