/**
 * End-to-end check of the account-bound features against a real database.
 *
 * Creates two throwaway users, exercises saving, search, isolation, the
 * reminder query and both deletes, then removes everything it made. Run
 * deliberately; it writes to whatever SUPABASE_URL points at.
 */
import "dotenv/config";

import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {readFileSync} from "node:fs";
import {groupBySender, listLetters, persistLetter} from "../src/lib/letters-repo";
import {letterAnalysisSchema} from "../src/lib/letter-analysis";
import {createAdminClient} from "../src/lib/supabase-admin";

const PASSWORD = "verify-password-123456";
const stamp = Date.now();

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    passed++;
    console.log(`  ok    ${label}`);
  } else {
    failed++;
    console.log(`  FAIL  ${label}${detail ? ` - ${detail}` : ""}`);
  }
}

async function signedIn(admin: SupabaseClient, email: string) {
  const {data, error} = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;

  const client = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
    {auth: {persistSession: false, autoRefreshToken: false}},
  );
  const signIn = await client.auth.signInWithPassword({email, password: PASSWORD});
  if (signIn.error) throw signIn.error;

  return {id: data.user!.id, client, email};
}

async function main() {
  const admin = createAdminClient();

  const analysis = letterAnalysisSchema.parse({
    ...JSON.parse(
      readFileSync("tests/fixtures/analysis/de-jobcenter-request.json", "utf8"),
    ).analysis,
    // Guarantee a deadline 7 days out so the reminder query has something.
    deadline_date: new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10),
  });

  const alice = await signedIn(admin, `verify-a-${stamp}@example.test`);
  const bob = await signedIn(admin, `verify-b-${stamp}@example.test`);

  try {
    console.log("\nprofile bootstrap");
    const {data: profile} = await admin
      .from("users")
      .select("id, email")
      .eq("id", alice.id)
      .single();
    check("a profile row exists for a new auth user", profile?.email === alice.email);

    console.log("\nsaving a letter");
    const {id: letterId} = await persistLetter(alice.client, {
      userId: alice.id,
      analysis,
      letterTypeKey: "buergergeld_mitwirkung",
      language: "de",
    });
    check("letter saved", Boolean(letterId));

    const {data: saved} = await alice.client
      .from("letters")
      .select("id, sender, reference_code, grounded, analysis, original_text, deadlines(id, due_on)")
      .eq("id", letterId)
      .single();
    check("sender stored", saved?.sender === analysis.sender);
    check("reference stored", saved?.reference_code === analysis.reference_number);
    check("analysis stored whole", Boolean(saved?.analysis?.summary));
    check(
      "deadline row created",
      Array.isArray(saved?.deadlines) && saved.deadlines.length === 1,
    );

    console.log("\narchive search");
    const bySender = await listLetters(alice.client, {search: "Jobcenter"});
    check("finds the letter by sender", bySender.some((l) => l.id === letterId));

    const byReference = await listLetters(alice.client, {
      search: analysis.reference_number ?? "",
    });
    check("finds the letter by reference number", byReference.some((l) => l.id === letterId));

    const nonsense = await listLetters(alice.client, {search: "Schokoladenkuchen"});
    check("an unrelated search finds nothing", nonsense.length === 0);

    const groups = groupBySender(await listLetters(alice.client), "Unknown");
    check(
      "grouped under the sender",
      groups.some((g) => g.sender === analysis.sender),
    );

    console.log("\nisolation");
    const bobsView = await listLetters(bob.client);
    check("another user sees no letters", bobsView.length === 0);

    const {data: bobDirect} = await bob.client
      .from("letters")
      .select("id")
      .eq("id", letterId);
    check("another user cannot read it by id", (bobDirect ?? []).length === 0);

    const bobDelete = await bob.client
      .from("letters")
      .delete()
      .eq("id", letterId)
      .select("id");
    check("another user cannot delete it", (bobDelete.data ?? []).length === 0);

    console.log("\nfollow-up chat");
    const {error: messageError} = await alice.client.from("letter_messages").insert([
      {letter_id: letterId, role: "user", content: "Was passiert, wenn ich die Frist verpasse?", citations: []},
      {letter_id: letterId, role: "assistant", content: "Die Leistung kann gekürzt werden.", citations: ["https://www.gesetze-im-internet.de/sgb_1/__66.html"]},
    ]);
    check("messages insert", !messageError, messageError?.message);

    const {data: aliceMessages} = await alice.client
      .from("letter_messages")
      .select("id, user_id")
      .eq("letter_id", letterId);
    check("two messages stored", (aliceMessages ?? []).length === 2);
    check(
      "user_id derived by trigger",
      (aliceMessages ?? []).every((m) => m.user_id === alice.id),
    );

    const {data: bobMessages} = await bob.client
      .from("letter_messages")
      .select("id")
      .eq("letter_id", letterId);
    check("another user sees no messages", (bobMessages ?? []).length === 0);

    const hijack = await bob.client
      .from("letter_messages")
      .insert({letter_id: letterId, role: "user", content: "mine now"});
    check("another user cannot post to it", hijack.error?.code === "42501");

    console.log("\nreminder query");
    const dueDate = analysis.deadline_date!;
    const {data: due} = await admin
      .from("deadlines")
      .select("id, due_on, letters(sender), users(email, preferred_locale)")
      .eq("due_on", dueDate)
      .eq("status", "open");
    const mine = (due ?? []).filter(
      (d) => (d.users as {email?: string} | null)?.email === alice.email,
    );
    check("the 7-day query finds the deadline", mine.length === 1);
    check(
      "it carries the email and locale needed to send",
      Boolean((mine[0]?.users as {email?: string} | null)?.email),
    );

    const deadlineId = mine[0]?.id;
    const first = await admin
      .from("deadline_reminders")
      .insert({deadline_id: deadlineId, days_before: 7});
    check("recording a reminder", !first.error, first.error?.message);

    const duplicate = await admin
      .from("deadline_reminders")
      .insert({deadline_id: deadlineId, days_before: 7});
    check(
      "the same reminder cannot be recorded twice",
      duplicate.error?.code === "23505",
      duplicate.error?.code,
    );

    console.log("\ndeleting the letter");
    const deleted = await alice.client
      .from("letters")
      .delete()
      .eq("id", letterId)
      .select("id");
    check("owner can delete it", (deleted.data ?? []).length === 1);

    const {data: deadlinesAfter} = await admin
      .from("deadlines")
      .select("id")
      .eq("id", deadlineId);
    check("its deadline is gone", (deadlinesAfter ?? []).length === 0);

    const {data: messagesAfter} = await admin
      .from("letter_messages")
      .select("id")
      .eq("letter_id", letterId);
    check("its messages are gone", (messagesAfter ?? []).length === 0);

    const {data: remindersAfter} = await admin
      .from("deadline_reminders")
      .select("id")
      .eq("deadline_id", deadlineId);
    check("its pending reminders are gone", (remindersAfter ?? []).length === 0);

    console.log("\ndeleting the account");
    await persistLetter(alice.client, {
      userId: alice.id,
      analysis,
      letterTypeKey: "buergergeld_mitwirkung",
      language: "de",
    });

    const {error: deleteUserError} = await admin.auth.admin.deleteUser(alice.id);
    check("auth user deleted", !deleteUserError, deleteUserError?.message);

    const {data: profileAfter} = await admin
      .from("users")
      .select("id")
      .eq("id", alice.id);
    check("the profile row is gone", (profileAfter ?? []).length === 0);

    const {data: lettersAfter} = await admin
      .from("letters")
      .select("id")
      .eq("user_id", alice.id);
    check("every letter is gone", (lettersAfter ?? []).length === 0);
  } finally {
    // Clean up whatever survived, including on failure.
    await admin.auth.admin.deleteUser(alice.id).catch(() => {});
    await admin.auth.admin.deleteUser(bob.id).catch(() => {});
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
