import {expect, test} from "@playwright/test";

// Deliberately does not POST a real letter: that would call Claude and cost
// money on every pull request. The paid path is covered by the integration
// tests, which replay recorded fixtures.
test.describe("/api/explain", () => {
  test("reports that the server has a key configured", async ({request}) => {
    const response = await request.get("/api/explain");

    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      keyConfigured: true,
      model: "claude-opus-5-5",
    });
  });

  test("rejects a request with no text without calling Claude", async ({request}) => {
    const response = await request.post("/api/explain", {data: {}});

    expect(response.status()).toBe(400);
  });

  test("rejects text over the size limit", async ({request}) => {
    const response = await request.post("/api/explain", {
      data: {text: "x".repeat(20_001)},
    });

    expect(response.status()).toBe(413);
  });

  test("is not locale-prefixed by the proxy", async ({request}) => {
    // The proxy matcher excludes /api; if that broke, this would 404 or
    // redirect instead of answering.
    const response = await request.get("/api/explain", {maxRedirects: 0});

    expect(response.status()).toBe(200);
  });
});
