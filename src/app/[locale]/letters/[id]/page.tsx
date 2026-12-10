import {getTranslations} from "next-intl/server";
import {notFound, redirect} from "next/navigation";
import DeleteLetterButton from "@/components/delete-letter-button";
import SignedInBar from "@/components/signed-in-bar";
import LetterChat from "@/components/letter-chat";
import LetterResult from "@/components/letter-result";
import ReplyDraft from "@/components/reply-draft";
import {Link} from "@/i18n/navigation";
import {getLetter} from "@/lib/letters-repo";
import {createServerSupabase, getCurrentUser} from "@/lib/supabase-server";

export const dynamic ="force-dynamic";

// Behind a login, so it must never be indexed. robots.txt disallows it too;
// this is the belt to that braces, since a disallowed URL can still be indexed
// from an external link.
export const metadata = {robots: {index: false, follow: false}};


export default async function LetterPage({
  params,
}: {
  params: Promise<{locale: string; id: string}>;
}) {
  const {locale, id} = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/sign-in?next=/letters/${id}`);

  const t = await getTranslations("Detail");
  const supabase = await createServerSupabase();

  // Row-level security means a letter belonging to someone else simply isn't
  // found, rather than needing an ownership check here.
  const letter = await getLetter(supabase, id);
  if (!letter) notFound();

  const {data: messages} = await supabase
    .from("letter_messages")
    .select("role, content, citations")
    .eq("letter_id", id)
    .order("created_at", {ascending: true});

  return (
    <>
      <SignedInBar />

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <Link
          href="/letters"
          className="font-mono text-xs uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
        >
          {t("back")}
        </Link>

        <div className="mt-6 flex flex-col gap-6">
          {letter.analysis ? (
            <LetterResult analysis={letter.analysis} />
          ) : (
            <p className="sheet p-6 text-base/relaxed">{letter.explanation}</p>
          )}

          <LetterChat
            letterId={letter.id}
            initialMessages={(messages ?? []).map((message) => ({
              role: message.role as"user" |"assistant",
              content: message.content,
              citations: Array.isArray(message.citations)
                ? (message.citations as string[])
                : [],
            }))}
          />

          <ReplyDraft letterId={letter.id} />

          <div className="ink-rule mt-2 pt-6 border-t">
            <DeleteLetterButton letterId={letter.id} />
          </div>
        </div>
      </main>
    </>
  );
}
