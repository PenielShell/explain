import {expect, test} from "@playwright/test";

/**
 * Motion must never cost legibility.
 *
 * Scroll-driven reveals fail in one specific, nasty way: an element animating
 * from `opacity: 0` is left invisible when its timeline never advances. These
 * tests assert that every revealed element ends up actually painted, whether
 * it is above the fold, below it, or the reader has asked for less motion.
 */

async function opacities(page: import("@playwright/test").Page, selector: string) {
  return page.$$eval(selector, (nodes) =>
    nodes.map((node) => Number(getComputedStyle(node).opacity)),
  );
}

test("nothing is left invisible above the fold", async ({page}) => {
  await page.goto("/en");
  await page.waitForTimeout(1200);

  const hero = await opacities(page, ".settle");
  expect(hero.length).toBeGreaterThan(0);
  for (const value of hero) expect(value).toBeGreaterThan(0.99);
});

test("the entrance animation is actually wired, not just declared", async ({
  page,
}) => {
  // End-state assertions pass whether or not an animation ever ran, so check
  // the rule itself resolved: a typo in a class name would show up here.
  await page.goto("/en");

  const hero = await page.$eval(".settle", (node) => {
    const style = getComputedStyle(node);
    return {
      name: style.animationName,
      duration: Number.parseFloat(style.animationDuration),
      easing: style.animationTimingFunction,
    };
  });

  expect(hero.name).toBe("settle");
  expect(hero.duration).toBeGreaterThan(0.1);
  // The paper easing, not a browser default.
  expect(hero.easing).toContain("cubic-bezier");

  const stamp = await page.$eval(".stamp-press", (node) =>
    getComputedStyle(node).animationName,
  );
  expect(stamp).toBe("press-in");
});

test("the dialog has a real open and close transition", async ({page}) => {
  // `@starting-style` plus allow-discrete is what lets a display-toggling
  // element animate both ways without JavaScript holding it in the DOM.
  await page.goto("/en");

  const transition = await page.evaluate(() => {
    const dialog = document.createElement("dialog");
    document.body.append(dialog);
    const style = getComputedStyle(dialog);
    const result = {
      property: style.transitionProperty,
      duration: style.transitionDuration,
    };
    dialog.remove();
    return result;
  });

  expect(transition.property).toContain("opacity");
  expect(transition.property).toContain("display");
  expect(Number.parseFloat(transition.duration)).toBeGreaterThan(0.1);
});

test("revealed cards are painted once scrolled to", async ({page}) => {
  await page.goto("/en");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(900);

  const cards = await opacities(page, ".reveal");
  expect(cards.length).toBeGreaterThan(0);
  for (const value of cards) expect(value).toBeGreaterThan(0.9);
});

test("cards far below the fold are still reachable and readable", async ({page}) => {
  await page.goto("/en");

  // The last feature must be readable after scrolling, not stuck at zero.
  const last = page.getByText("Delete a letter or your whole account", {
    exact: false,
  });
  await last.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);

  await expect(last).toBeVisible();
  const opacity = await last.evaluate(
    (node) => getComputedStyle(node.closest(".reveal") ?? node).opacity,
  );
  expect(Number(opacity)).toBeGreaterThan(0.9);
});

test.describe("when the reader asks for less motion", () => {
  test.use({reducedMotion: "reduce"});

  test("content is shown immediately, with animation switched off", async ({page}) => {
    await page.goto("/en");

    // No waiting: with reduced motion everything should already be painted.
    const hero = await opacities(page, ".settle");
    for (const value of hero) expect(value).toBeGreaterThan(0.99);

    const durations = await page.$$eval(".settle, .reveal", (nodes) =>
      nodes.map((node) => getComputedStyle(node).animationDuration),
    );
    // The global reduced-motion rule collapses every duration.
    for (const duration of durations) {
      expect(Number.parseFloat(duration)).toBeLessThan(0.05);
    }
  });

  test("the feature cards are all readable", async ({page}) => {
    await page.goto("/en");
    const cards = await opacities(page, ".reveal");

    expect(cards.length).toBeGreaterThan(0);
    for (const value of cards) expect(value).toBeGreaterThan(0.99);
  });
});
