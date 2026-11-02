import type {SupabaseClient} from "@supabase/supabase-js";
import type {LetterAnalysis} from "@/lib/letter-analysis";

export type StoredLetter = {
  id: string;
  sender: string | null;
  title: string | null;
  reference_code: string | null;
  letter_type_key: string | null;
  explanation: string | null;
  grounded: boolean;
  analysis: LetterAnalysis | null;
  received_on: string | null;
  created_at: string;
  deadlines: Array<{
    id: string;
    title: string;
    due_on: string;
    status: string;
  }>;
};

/**
 * Saves an analysis as a letter, its deadline, and links to the sources it
 * cited.
 *
 * Runs through the caller's own client, so row-level security still applies -
 * a letter can only ever be written for the signed-in user.
 */
export async function persistLetter(
  supabase: SupabaseClient,
  {
    userId,
    analysis,
    letterTypeKey,
    countryCode = "DE",
    language,
  }: {
    userId: string;
    analysis: LetterAnalysis;
    letterTypeKey: string | null;
    countryCode?: string;
    language?: string | null;
  },
): Promise<{id: string}> {
  const {data: letter, error} = await supabase
    .from("letters")
    .insert({
      user_id: userId,
      country_code: countryCode,
      sender: analysis.sender,
      title: analysis.letter_type,
      reference_code: analysis.reference_number,
      letter_type_key: letterTypeKey,
      language: language ?? null,
      explanation: analysis.summary,
      analysis,
      grounded: analysis.grounded,
      status: "explained",
    })
    .select("id")
    .single();

  if (error || !letter) {
    throw new Error(error?.message ?? "Could not save the letter.");
  }

  // One deadline per letter for now; the schema allows more.
  if (analysis.deadline_date) {
    const {error: deadlineError} = await supabase.from("deadlines").insert({
      letter_id: letter.id,
      // user_id is derived by trigger, never sent from here.
      title: analysis.deadline_description ?? analysis.letter_type ?? "Frist",
      description: analysis.deadline_description,
      due_on: analysis.deadline_date,
      kind: "submission",
    });

    if (deadlineError) {
      // The letter is saved; a missing deadline row would silently cost the
      // reader their reminder, so surface it rather than swallowing it.
      throw new Error(`Letter saved but the deadline failed: ${deadlineError.message}`);
    }
  }

  await linkCitedSources(supabase, letter.id, analysis);

  return {id: letter.id};
}

/** Records which corpus sources the analysis cited, where we can match them. */
async function linkCitedSources(
  supabase: SupabaseClient,
  letterId: string,
  analysis: LetterAnalysis,
): Promise<void> {
  const urls = [
    ...new Set(analysis.action_steps.flatMap((step) => step.citations)),
  ];
  if (urls.length === 0) return;

  const {data: sources} = await supabase
    .from("sources")
    .select("id, url")
    .in("url", urls);

  if (!sources || sources.length === 0) return;

  await supabase.from("letter_sources").upsert(
    sources.map((source) => ({
      letter_id: letterId,
      source_id: source.id,
      relevance: "cited in an action step",
    })),
    {onConflict: "letter_id,source_id"},
  );
}

/**
 * The archive, newest first, optionally filtered by a search term.
 *
 * Grouping by sender is done in the caller rather than in SQL: the page shows
 * every group, so one ordered fetch is cheaper than a query per sender.
 */
export async function listLetters(
  supabase: SupabaseClient,
  {search}: {search?: string} = {},
): Promise<StoredLetter[]> {
  let query = supabase
    .from("letters")
    .select(
      "id, sender, title, reference_code, letter_type_key, explanation, grounded, analysis, received_on, created_at, deadlines(id, title, due_on, status)",
    )
    .order("created_at", {ascending: false});

  if (search && search.trim().length > 0) {
    // `websearch` so a reader can type what they would type into a search box
    // - quoted phrases and `or` work, and a stray operator doesn't error.
    query = query.textSearch("search_vector", search.trim(), {
      config: "german",
      type: "websearch",
    });
  }

  const {data, error} = await query;
  if (error) throw new Error(error.message);

  return (data ?? []) as unknown as StoredLetter[];
}

export type SenderGroup = {sender: string; letters: StoredLetter[]};

/** Groups letters by sender, biggest group first, unknown senders last. */
export function groupBySender(
  letters: StoredLetter[],
  unknownLabel: string,
): SenderGroup[] {
  const groups = new Map<string, StoredLetter[]>();

  for (const letter of letters) {
    const key = letter.sender?.trim() || unknownLabel;
    const group = groups.get(key);
    if (group) group.push(letter);
    else groups.set(key, [letter]);
  }

  return [...groups.entries()]
    .map(([sender, grouped]) => ({sender, letters: grouped}))
    .sort((a, b) => {
      if (a.sender === unknownLabel) return 1;
      if (b.sender === unknownLabel) return -1;
      return (
        b.letters.length - a.letters.length || a.sender.localeCompare(b.sender)
      );
    });
}

export async function getLetter(
  supabase: SupabaseClient,
  id: string,
): Promise<StoredLetter | null> {
  const {data, error} = await supabase
    .from("letters")
    .select(
      "id, sender, title, reference_code, letter_type_key, explanation, grounded, analysis, received_on, created_at, deadlines(id, title, due_on, status)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as StoredLetter) ?? null;
}
