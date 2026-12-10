import {createClient} from "@supabase/supabase-js";
import {expect, test} from "@playwright/test";

/**
 * Real-browser checks for the delete dialog.
 *
 * Needs a service-role key to mint a session, so it skips where that secret
 * isn't available (CI by default). The dialog's logic is covered by component
 * tests; what only a browser can confirm is that `showModal()` actually
 * presents it, with a backdrop, and that Esc and focus behave natively.
 */
const url = process.env.SUPABASE_URL;
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe(() => {
  test.skip(
    !url || !serviceRole,
    "needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to mint a session",
  );

  let userId: string;

  test.beforeEach(async ({page}) => {
    const admin = createClient(url!, serviceRole!, {
      auth: {persistSession: false, autoRefreshToken: false},
    });

    const email = `dialog-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    userId = created.data.user!.id;

    const link = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (link.error) throw link.error;

    // Going through the real callback leaves the browser holding a real
    // session, and exercises the callback at the same time.
    await page.goto(
      `/auth/confirm?token_hash=${link.data.properties!.hashed_token}&type=magiclink&locale=en&next=%2Faccount`,
    );
    await expect(page).toHaveURL(/\/en\/account/);
  });

  test.afterEach(async () => {
    const admin = createClient(url!, serviceRole!, {
      auth: {persistSession: false, autoRefreshToken: false},
    });
    await admin.auth.admin.deleteUser(userId).catch(() => {});
  });

  test("opens as a modal with a backdrop, and Esc closes it", async ({page}) => {
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeHidden();

    await page.getByRole("button", {name: "Delete my account permanently"}).click();

    await expect(dialog).toBeVisible();
    // `open` plus a non-null top layer is what distinguishes showModal() from
    // a plain `show()`, which would leave the page behind interactive.
    await expect(dialog).toHaveAttribute("open", "");
    expect(
      await dialog.evaluate((node: HTMLDialogElement) => node.matches(":modal")),
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("puts focus on Cancel, so Enter cannot delete the account", async ({page}) => {
    await page.getByRole("button", {name: "Delete my account permanently"}).click();

    await expect(page.getByRole("button", {name: "Cancel"})).toBeFocused();
  });

  test("requires the confirmation word before it will delete", async ({page}) => {
    await page.getByRole("button", {name: "Delete my account permanently"}).click();

    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", {
      name: "Delete my account permanently",
    });
    await expect(confirm).toBeDisabled();

    await dialog.getByRole("textbox").fill("DELETE");
    await expect(confirm).toBeEnabled();
  });

  test("cancelling leaves the account alone", async ({page}) => {
    await page.getByRole("button", {name: "Delete my account permanently"}).click();
    await page.getByRole("button", {name: "Cancel"}).click();

    await expect(page.getByRole("dialog")).toBeHidden();
    // Still signed in and still on the account page.
    await expect(page).toHaveURL(/\/en\/account/);
  });

  test("confirming really deletes the account", async ({page}) => {
    await page.getByRole("button", {name: "Delete my account permanently"}).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill("DELETE");
    await dialog
      .getByRole("button", {name: "Delete my account permanently"})
      .click();

    // Sent home, and the archive is no longer reachable.
    await expect(page).toHaveURL(/\/en$/);
    await page.goto("/en/letters");
    await expect(page).toHaveURL(/\/en\/sign-in/);
  });

  // A nested block so the context is created at phone size. Resizing after
  // the page has loaded left the trigger unclickable.
  test.describe(() => {
    test.use({viewport: {width: 390, height: 780}});

    test("is a bottom sheet on a phone, not a floating box", async ({page}) => {
      // The component used to carry .sheet. A class beats an element
      // selector, so its 22px radius and position:relative overrode the
      // overlay rules and the sheet rendered as a rounded box. A bare
      // <dialog> in a fixture would not have caught that - only the real
      // component does.
      await page
        .getByRole("button", {name: "Delete my account permanently"})
        .click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await page.waitForTimeout(700);

      const shape = await dialog.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
          onBottomEdge: Math.abs(r.bottom - window.innerHeight) < 2,
          fullWidth: Math.abs(r.width - window.innerWidth) < 2,
          bottomLeftRadius: cs.borderBottomLeftRadius,
          topLeftRadius: cs.borderTopLeftRadius,
          position: cs.position,
        };
      });

      expect(shape.onBottomEdge, "not flush to the bottom edge").toBe(true);
      expect(shape.fullWidth, "not full width").toBe(true);
      // Square at the bottom, rounded at the top: that is what makes it read
      // as rising from the edge rather than floating.
      expect(shape.bottomLeftRadius).toBe("0px");
      expect(shape.topLeftRadius).not.toBe("0px");
      expect(shape.position).toBe("fixed");
    });
  });
});
