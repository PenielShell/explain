import SignedInNav from "@/components/signed-in-nav";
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

  return (
    <div className="glass sticky top-0 z-20 border-b border-paper-edge/70 bg-canvas/75 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-end gap-x-4 gap-y-2 px-6 py-2">
        {/* The address, not just an icon: on a shared or household device,
            which account you are in matters more than that you are in one. */}
        <span
          className="mr-auto flex min-w-0 items-center gap-2 font-mono text-[0.65rem] uppercase tracking-wider text-canvas-ink/60"
          title={user.email}
        >
          <span
            aria-hidden="true"
            className="grid size-6 shrink-0 place-items-center rounded-full bg-stamp/12 text-[0.62rem] font-semibold text-stamp"
          >
            {/* Their initial, as a stamped monogram. */}
            {user.email.slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate">{user.email}</span>
        </span>

        <SignedInNav />
      </div>
    </div>
  );
}
