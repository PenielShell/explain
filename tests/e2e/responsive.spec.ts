import {expect, test} from "@playwright/test";

/**
 * Horizontal overflow is the defect that makes a page feel broken on a phone,
 * and it is invisible on a desktop. A rotated card, a long German compound, a
 * wide table: any of them can push the document past the viewport.
 *
 * Measuring scrollWidth against clientWidth catches all of those at once, and
 * reports which element is responsible so the failure is actionable.
 */
const WIDTHS = [320, 360, 390, 414, 768, 1024, 1280, 1536];
// Every locale's home page, because the masthead holds translated labels and
// the longest of them decides whether the row fits: "Iniciar sesión" is more
// than twice "Sign in". Checking only English would pass while Spanish broke.
const PAGES = [
  "/en",
  "/de",
  "/es",
  "/fr",
  "/en/letters/new",
  "/de/letters/new",
  "/en/sign-in",
  "/es/sign-in",
];

test("no page scrolls sideways at any width", async ({page}) => {
  const problems: string[] = [];

  for (const width of WIDTHS) {
    await page.setViewportSize({width, height: 900});

    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForTimeout(200);

      const result = await page.evaluate(() => {
        const doc = document.documentElement;
        const culprits: string[] = [];

        if (doc.scrollWidth > doc.clientWidth) {
          for (const element of Array.from(document.querySelectorAll("*"))) {
            const box = element.getBoundingClientRect();
            if (box.right > doc.clientWidth + 1 || box.left < -1) {
              const classes = (element.className || "")
                .toString()
                .split(" ")
                .slice(0, 3)
                .join(".");
              culprits.push(`${element.tagName.toLowerCase()}.${classes}`);
            }
          }
        }

        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          culprits: culprits.slice(0, 4),
        };
      });

      if (result.scrollWidth > result.clientWidth + 1) {
        problems.push(
          `${width}px ${path}: ${result.scrollWidth} > ${result.clientWidth} — ${result.culprits.join(", ")}`,
        );
      }
    }
  }

  expect(problems, problems.join("\n")).toEqual([]);
});

test("the phone layout keeps the hero and the actions reachable", async ({page}) => {
  await page.setViewportSize({width: 320, height: 720});
  await page.goto("/en");

  await expect(
    page.getByRole("heading", {name: "Make hard things easy to read"}),
  ).toBeVisible();
  await expect(page.getByRole("link", {name: "Get started"})).toBeVisible();
  // The language control must survive the narrowest layout.
  await expect(page.getByRole("combobox")).toBeVisible();
});

test("tap targets on the phone are big enough to hit", async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto("/en/letters/new");

  // Measure the resting state: the entrance animation scales the sheet very
  // slightly, and a target sitting exactly on the minimum would read as
  // failing for one frame.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );

  for (const name of ["Take a photo", "Choose a file"]) {
    const box = await page.getByRole("button", {name}).boundingBox();
    // 44px is the long-standing minimum for a reliable touch target.
    expect(box!.height, name).toBeGreaterThanOrEqual(44);
  }
});
