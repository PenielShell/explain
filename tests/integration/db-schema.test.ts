import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {beforeAll, describe, expect, it} from "vitest";
import {databasePrerequisites, isCI} from "../support/prerequisites";

const {env, missing} = databasePrerequisites();

// Skips rather than fails when a prerequisite is absent, so a developer without
// Docker can still run the rest of the suite.
const describeDb = missing.length === 0 ? describe : describe.skip;

// ...but in CI a silent skip would mean a green run that tested no database at
// all, so say so loudly instead.
if (missing.length > 0 && isCI) {
  describe("database test prerequisites", () => {
    it("are present in CI", () => {
      expect.fail(
        `The database tests cannot run in CI:\n- ${missing.join("\n- ")}`,
      );
    });
  });
}

const PASSWORD = "test-password-123456";
const suffix = Date.now();

describeDb("database schema and row-level security", () => {
  let admin: SupabaseClient;
  let anon: SupabaseClient;

  const emailA = `a-${suffix}@example.test`;
  const emailB = `b-${suffix}@example.test`;
  let userA: {id: string; client: SupabaseClient};
  let userB: {id: string; client: SupabaseClient};
  let letterId: string;

  async function signedInUser(email: string) {
    const {data, error} = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;

    const client = createClient(env!.url, env!.anonKey, {
      auth: {persistSession: false, autoRefreshToken: false},
    });
    const signIn = await client.auth.signInWithPassword({
      email,
      password: PASSWORD,
    });
    if (signIn.error) throw signIn.error;

    return {id: data.user!.id, client};
  }

  beforeAll(async () => {
    admin = createClient(env!.url, env!.serviceRoleKey, {
      auth: {persistSession: false, autoRefreshToken: false},
    });
    anon = createClient(env!.url, env!.anonKey, {
      auth: {persistSession: false, autoRefreshToken: false},
    });

    userA = await signedInUser(emailA);
    userB = await signedInUser(emailB);

    const insert = await userA.client
      .from("letters")
      .insert({user_id: userA.id, country_code: "DE", title: "Test letter"})
      .select("id")
      .single();
    if (insert.error) throw insert.error;
    letterId = insert.data.id;
  });

  describe("countries reference data", () => {
    it("is readable without signing in", async () => {
      const {data, error} = await anon.from("countries").select("code");

      expect(error).toBeNull();
      expect(data).toHaveLength(28);
    });

    it("has Germany live and every other EU country staged", async () => {
      const {data} = await anon.from("countries").select("code, is_active");
      const active = (data ?? []).filter((row) => row.is_active);

      expect(active.map((row) => row.code)).toEqual(["DE"]);
    });

    it("carries the EU row for Union-wide sources", async () => {
      const {data} = await anon
        .from("countries")
        .select("code, is_active")
        .eq("code", "EU")
        .single();

      expect(data).toMatchObject({code: "EU", is_active: false});
    });

    it("cannot be written by an anonymous client", async () => {
      const {error} = await anon
        .from("countries")
        .insert({code: "ZZ", name_en: "Nowhere", default_locale: "en"});

      // 42501 = insufficient_privilege, i.e. the RLS policy refused it.
      expect(error?.code).toBe("42501");
    });
  });

  describe("profile bootstrap", () => {
    it("creates a public.users row when an auth user signs up", async () => {
      const {data, error} = await admin
        .from("users")
        .select("id, email")
        .eq("id", userA.id)
        .single();

      expect(error).toBeNull();
      expect(data).toMatchObject({id: userA.id, email: emailA});
    });
  });

  describe("letters", () => {
    it("lets the owner read their own letter", async () => {
      const {data} = await userA.client.from("letters").select("id");

      expect(data?.map((row) => row.id)).toContain(letterId);
    });

    it("hides a letter from a different signed-in user", async () => {
      const {data, error} = await userB.client.from("letters").select("id");

      // RLS filters rather than errors, so this is an empty list.
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("hides letters from anonymous clients", async () => {
      const {data} = await anon.from("letters").select("id");

      expect(data).toEqual([]);
    });

    it("refuses a letter attributed to someone else", async () => {
      const {error} = await userB.client
        .from("letters")
        .insert({user_id: userA.id, country_code: "DE", title: "Not mine"});

      expect(error?.code).toBe("42501");
    });

    it("requires a country", async () => {
      const {error} = await userA.client
        .from("letters")
        // Deliberately omits country_code, which the schema requires.
        .insert({user_id: userA.id, title: "No country"});

      // 23502 = not_null_violation
      expect(error?.code).toBe("23502");
    });
  });

  describe("deadlines", () => {
    it("derives user_id from the parent letter", async () => {
      // The client never sends user_id; the BEFORE INSERT trigger fills it.
      const {data, error} = await userA.client
        .from("deadlines")
        .insert({
          letter_id: letterId,
          title: "Send income proof",
          due_on: "2026-10-28",
          kind: "submission",
        })
        .select("id, user_id")
        .single();

      expect(error).toBeNull();
      expect(data?.user_id).toBe(userA.id);
    });

    it("refuses a deadline on someone else's letter", async () => {
      // The trigger stamps the letter owner's id, then the WITH CHECK rejects
      // it because that id isn't the caller's.
      const {error} = await userB.client.from("deadlines").insert({
        letter_id: letterId,
        title: "Hijacked",
        due_on: "2026-10-28",
      });

      expect(error?.code).toBe("42501");
    });

    it("keeps deadlines private to the owner", async () => {
      const {data} = await userB.client.from("deadlines").select("id");

      expect(data).toEqual([]);
    });
  });

  describe("sources", () => {
    it("is readable by anyone but writable by no client", async () => {
      const read = await anon.from("sources").select("id");
      expect(read.error).toBeNull();

      const write = await userA.client
        .from("sources")
        .insert({country_code: "DE", title: "Made up"});
      expect(write.error?.code).toBe("42501");
    });
  });
});

describeDb("saved letters, chat and reminders", () => {
  const PASSWORD2 = "test-password-7890123";
  let admin: SupabaseClient;
  let owner: {id: string; email: string; client: SupabaseClient};
  let other: {id: string; client: SupabaseClient};
  let letterId: string;
  let deadlineId: string;

  const dueOn = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

  async function signedIn(email: string) {
    const {data, error} = await admin.auth.admin.createUser({
      email,
      password: PASSWORD2,
      email_confirm: true,
    });
    if (error) throw error;

    const client = createClient(env!.url, env!.anonKey, {
      auth: {persistSession: false, autoRefreshToken: false},
    });
    const signIn = await client.auth.signInWithPassword({
      email,
      password: PASSWORD2,
    });
    if (signIn.error) throw signIn.error;

    return {id: data.user!.id, email, client};
  }

  beforeAll(async () => {
    admin = createClient(env!.url, env!.serviceRoleKey, {
      auth: {persistSession: false, autoRefreshToken: false},
    });

    owner = await signedIn(`saved-a-${suffix}@example.test`);
    other = await signedIn(`saved-b-${suffix}@example.test`);

    const letter = await owner.client
      .from("letters")
      .insert({
        user_id: owner.id,
        country_code: "DE",
        sender: "Jobcenter Musterstadt",
        title: "Aufforderung zur Mitwirkung",
        reference_code: "1234/567890",
        letter_type_key: "buergergeld_mitwirkung",
        explanation: "Es fehlen Einkommensnachweise.",
        original_text: "Sehr geehrte Frau Muster, gemäß § 60 SGB I ...",
        analysis: {summary: "Es fehlen Einkommensnachweise."},
        grounded: true,
        status: "explained",
      })
      .select("id")
      .single();
    if (letter.error) throw letter.error;
    letterId = letter.data.id;

    const deadline = await owner.client
      .from("deadlines")
      .insert({letter_id: letterId, title: "Nachweise einreichen", due_on: dueOn})
      .select("id")
      .single();
    if (deadline.error) throw deadline.error;
    deadlineId = deadline.data.id;
  });

  describe("archive search", () => {
    it("matches on the sender", async () => {
      const {data} = await owner.client
        .from("letters")
        .select("id")
        .textSearch("search_vector", "Jobcenter", {
          config: "german",
          type: "websearch",
        });

      expect(data?.map((row) => row.id)).toContain(letterId);
    });

    it("matches on words from the letter's own text", async () => {
      // The whole reason the search vector was rebuilt: a reader searches for
      // a phrase they remember reading, not for metadata.
      const {data} = await owner.client
        .from("letters")
        .select("id")
        .textSearch("search_vector", "Einkommensnachweise", {
          config: "german",
          type: "websearch",
        });

      expect(data?.map((row) => row.id)).toContain(letterId);
    });

    it("does not match something unrelated", async () => {
      const {data} = await owner.client
        .from("letters")
        .select("id")
        .textSearch("search_vector", "Schokoladenkuchen", {
          config: "german",
          type: "websearch",
        });

      expect(data).toEqual([]);
    });

    it("never returns another user's letters", async () => {
      const {data} = await other.client
        .from("letters")
        .select("id")
        .textSearch("search_vector", "Jobcenter", {
          config: "german",
          type: "websearch",
        });

      expect(data).toEqual([]);
    });
  });

  describe("follow-up messages", () => {
    it("accepts a question and answer inserted together", async () => {
      // Regression test. PostgREST normalises the column list across a bulk
      // insert, so a row omitting `citations` while a sibling supplies it was
      // sent as an explicit NULL and rejected by the NOT NULL - which broke
      // every chat message, and no mocked test would have caught it.
      const {error} = await owner.client.from("letter_messages").insert([
        {letter_id: letterId, role: "user", content: "Frist?", citations: []},
        {
          letter_id: letterId,
          role: "assistant",
          content: "Bis zum 28.10.2026.",
          citations: ["https://www.gesetze-im-internet.de/sgb_1/__66.html"],
        },
      ]);

      expect(error).toBeNull();
    });

    it("stamps the owner from the parent letter", async () => {
      const {data} = await owner.client
        .from("letter_messages")
        .select("user_id")
        .eq("letter_id", letterId);

      expect(data?.length).toBeGreaterThan(0);
      expect(data?.every((row) => row.user_id === owner.id)).toBe(true);
    });

    it("hides them from another user", async () => {
      const {data} = await other.client
        .from("letter_messages")
        .select("id")
        .eq("letter_id", letterId);

      expect(data).toEqual([]);
    });

    it("refuses a message on someone else's letter", async () => {
      const {error} = await other.client
        .from("letter_messages")
        .insert({letter_id: letterId, role: "user", content: "mine", citations: []});

      expect(error?.code).toBe("42501");
    });
  });

  describe("reminder bookkeeping", () => {
    it("finds a deadline by its due date with the address to mail", async () => {
      const {data} = await admin
        .from("deadlines")
        .select("id, users(email)")
        .eq("due_on", dueOn)
        .eq("status", "open");

      const mine = (data ?? []).filter(
        (row) => (row.users as {email?: string} | null)?.email === owner.email,
      );
      expect(mine).toHaveLength(1);
    });

    it("records a reminder once and refuses a duplicate", async () => {
      // This unique constraint is the only thing stopping a re-run of the
      // daily job emailing the same person twice.
      const first = await admin
        .from("deadline_reminders")
        .insert({deadline_id: deadlineId, days_before: 2});
      expect(first.error).toBeNull();

      const again = await admin
        .from("deadline_reminders")
        .insert({deadline_id: deadlineId, days_before: 2});
      expect(again.error?.code).toBe("23505");
    });

    it("allows a different lead time for the same deadline", async () => {
      const {error} = await admin
        .from("deadline_reminders")
        .insert({deadline_id: deadlineId, days_before: 7});

      expect(error).toBeNull();
    });
  });

  describe("deleting a letter", () => {
    it("takes its deadlines, messages and reminders with it", async () => {
      const deleted = await owner.client
        .from("letters")
        .delete()
        .eq("id", letterId)
        .select("id");
      expect(deleted.data).toHaveLength(1);

      for (const table of ["deadlines", "letter_messages"] as const) {
        const {data} = await admin
          .from(table)
          .select("id")
          .eq(table === "deadlines" ? "id" : "letter_id", table === "deadlines" ? deadlineId : letterId);
        expect(data, `${table} should be empty`).toEqual([]);
      }

      const {data: reminders} = await admin
        .from("deadline_reminders")
        .select("id")
        .eq("deadline_id", deadlineId);
      expect(reminders).toEqual([]);
    });
  });

  describe("deleting an account", () => {
    it("removes the profile and every letter", async () => {
      await other.client.from("letters").insert({
        user_id: other.id,
        country_code: "DE",
        sender: "Finanzamt",
        status: "explained",
      });

      const {error} = await admin.auth.admin.deleteUser(other.id);
      expect(error).toBeNull();

      const {data: profile} = await admin
        .from("users")
        .select("id")
        .eq("id", other.id);
      expect(profile).toEqual([]);

      const {data: letters} = await admin
        .from("letters")
        .select("id")
        .eq("user_id", other.id);
      expect(letters).toEqual([]);
    });
  });
});
