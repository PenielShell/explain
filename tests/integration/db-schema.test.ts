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
