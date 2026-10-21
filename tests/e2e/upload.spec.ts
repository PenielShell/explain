import {join} from "node:path";
import {expect, test} from "@playwright/test";

const PDF = join(process.cwd(), "tests/fixtures/documents/de-jobcenter-request.pdf");

// Deliberately never clicks "Explain this letter" with a valid file: that would
// call Claude and bill every pull request. The paid path is covered by the
// integration tests, which replay recorded responses.
test.describe("upload page", () => {
  test("offers a camera capture and a file picker in English", async ({page}) => {
    await page.goto("/en/letters/new");

    await expect(
      page.getByRole("heading", {name: "Explain a letter"}),
    ).toBeVisible();
    await expect(page.getByRole("button", {name: "Take a photo"})).toBeVisible();
    await expect(page.getByRole("button", {name: "Choose a file"})).toBeVisible();
    await expect(page.getByText("up to 10 MB")).toBeVisible();
  });

  test("is translated into German", async ({page}) => {
    await page.goto("/de/letters/new");

    await expect(
      page.getByRole("heading", {name: "Brief erklären"}),
    ).toBeVisible();
    await expect(page.getByRole("button", {name: "Foto aufnehmen"})).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });

  test("asks the camera for the rear lens on a phone", async ({page}) => {
    await page.goto("/en/letters/new");

    const camera = page.locator('input[type="file"][capture]');
    await expect(camera).toHaveAttribute("capture", "environment");
    await expect(camera).toHaveAttribute("accept", "image/*");
  });

  test("accepts only the formats the server can read", async ({page}) => {
    await page.goto("/en/letters/new");

    const picker = page.locator('input[type="file"]:not([capture])');
    await expect(picker).toHaveAttribute(
      "accept",
      "image/jpeg,image/png,image/webp,application/pdf",
    );
  });

  test("shows the chosen file and only then offers to explain it", async ({page}) => {
    await page.goto("/en/letters/new");

    await expect(
      page.getByRole("button", {name: "Explain this letter"}),
    ).toHaveCount(0);

    await page.locator('input[type="file"]:not([capture])').setInputFiles(PDF);

    await expect(page.getByText("de-jobcenter-request.pdf")).toBeVisible();
    await expect(
      page.getByRole("button", {name: "Explain this letter"}),
    ).toBeVisible();
  });

  test("lets the reader remove a chosen file", async ({page}) => {
    await page.goto("/en/letters/new");
    await page.locator('input[type="file"]:not([capture])').setInputFiles(PDF);

    await page.getByRole("button", {name: "Remove"}).click();

    await expect(page.getByText("de-jobcenter-request.pdf")).toHaveCount(0);
  });

  test("refuses a file type it cannot read, before any upload", async ({page}) => {
    await page.goto("/en/letters/new");

    // `accept` only filters the OS dialog, so the validation behind it has to
    // hold on its own.
    await page.locator('input[type="file"]:not([capture])').setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not a letter"),
    });

    await expect(page.locator('main [role="alert"]')).toContainText(
      "JPEG, PNG, WebP and PDF",
    );
  });

  test("refuses an oversized file, before any upload", async ({page}) => {
    await page.goto("/en/letters/new");

    await page.locator('input[type="file"]:not([capture])').setInputFiles({
      name: "huge.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
    });

    await expect(page.locator('main [role="alert"]')).toContainText("10 MB");
  });

  test("offers a way back to the start page", async ({page}) => {
    await page.goto("/en/letters/new");

    await page.getByRole("link", {name: "Back to start"}).click();

    await expect(page).toHaveURL(/\/en$/);
    await expect(
      page.getByRole("heading", {name: "Make hard things easy to read"}),
    ).toBeVisible();
  });

  test("the way back keeps the reader's language", async ({page}) => {
    await page.goto("/de/letters/new");

    await page.getByRole("link", {name: "Zurück zum Start"}).click();

    await expect(page).toHaveURL(/\/de$/);
  });

  test("get started and back makes a round trip", async ({page}) => {
    // The actual journey the button exists for.
    await page.goto("/en");
    await page.getByRole("link", {name: "Get started"}).click();
    await expect(page).toHaveURL(/\/en\/letters\/new$/);

    await page.getByRole("link", {name: "Back to start"}).click();
    await expect(page).toHaveURL(/\/en$/);
  });

  test("is reachable from the home page call to action", async ({page}) => {
    await page.goto("/en");

    await page.getByRole("link", {name: "Get started"}).click();

    await expect(page).toHaveURL(/\/en\/letters\/new$/);
  });

  test("keeps the locale when arriving from the German home page", async ({page}) => {
    await page.goto("/de");

    await page.getByRole("link", {name: "Jetzt starten"}).click();

    await expect(page).toHaveURL(/\/de\/letters\/new$/);
  });
});
