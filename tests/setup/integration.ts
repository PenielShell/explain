import {beforeAll} from "vitest";

beforeAll(() => {
  // The Anthropic SDK is mocked in these tests and recorded fixtures are
  // replayed, so no real key is needed. Setting a placeholder keeps the route's
  // "is it configured" branch deterministic and lets CI run without a secret.
  process.env.ANTHROPIC_API_KEY ??= "sk-ant-test-not-a-real-key";

  // Retrieval must be inert unless a test mocks it. Without this a developer
  // with real keys in their shell would get live embedding calls and a
  // different result than CI.
  delete process.env.VOYAGE_API_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
});
