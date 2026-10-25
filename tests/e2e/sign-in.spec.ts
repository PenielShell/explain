import {expect, test} from "@playwright/test";

/**
 * The confirmation shown after a sign-in link is sent.
 *
 * Worth its own test because this state is only reachable once an email has
 * actually gone out, so nothing else exercises it - and a message missing one
 * of its parameters does not throw. next-intl renders the key path instead, so
 * the reader is shown the literal text "Auth.sentDetail" and everything else
 * on the page looks perfectly normal.
 *
 * The request is intercepted, so no email is sent and no rate limit is spent.
 */
test.describe("after asking for a sign-in link", () => {
  const SENT = {
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({sent: true}),
  };

  test("confirms it in real words, not a message key", async ({page}) => {
    await page.route("**/api/auth/magic-link", (route) => route.fulfill(SENT));
    await page.goto("/en/sign-in");
    // The page opens on the password form; this is the other method.
    await page.getByRole("button", {name: /with an email link/i}).click();

    await page.getByLabel(/email/i).fill("reader@example.org");
    await page.getByRole("button", {name: /email me a link/i}).click();

    const status = page.getByRole("status");
    await expect(status).toBeVisible();

    const text = (await status.innerText()).trim();

    // The failure this guards against: a key path rendered as body copy.
    expect(text).not.toMatch(/^[A-Z][A-Za-z]*\.[a-z][A-Za-z]*$/);
    expect(text).not.toContain("sentDetail");

    // Every placeholder in the message has to have been filled.
    expect(text).not.toMatch(/\{[a-z]+\}/i);
    await expect(status).toContainText("reader@example.org");
    await expect(status).toContainText(/\d+ minutes/);
  });

  test("confirms it in German too", async ({page}) => {
    await page.route("**/api/auth/magic-link", (route) => route.fulfill(SENT));
    await page.goto("/de/sign-in");
    await page.getByRole("button", {name: /mit e-mail-link/i}).click();

    await page.getByLabel(/e-mail/i).fill("leser@example.org");
    // Exact name: /link/i would also match the "Mit E-Mail-Link" method
    // toggle, and .first() picked that instead of submitting.
    await page.getByRole("button", {name: "Link per E-Mail senden"}).click();

    const status = page.getByRole("status");
    await expect(status).toBeVisible();

    expect((await status.innerText()).trim()).not.toContain("sentDetail");
    await expect(status).toContainText("leser@example.org");
    await expect(status).toContainText(/\d+ Minuten/);
  });
});
