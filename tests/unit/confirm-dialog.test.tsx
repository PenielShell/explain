import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {NextIntlClientProvider} from "next-intl";
import {beforeEach, describe, expect, it, vi} from "vitest";
import ConfirmDialog from "@/components/confirm-dialog";
import en from "../../messages/en.json";

const onConfirm = vi.fn();
const onCancel = vi.fn();

function renderDialog(overrides: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ConfirmDialog
        open
        title="Delete this letter?"
        body="This cannot be undone."
        confirmLabel="Delete letter"
        onConfirm={onConfirm}
        onCancel={onCancel}
        {...overrides}
      />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  onConfirm.mockClear();
  onCancel.mockClear();
});

describe("ConfirmDialog", () => {
  it("renders nothing while closed", () => {
    renderDialog({open: false});

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the title, body and both actions", () => {
    renderDialog();

    expect(screen.getByText("Delete this letter?")).toBeTruthy();
    expect(screen.getByText("This cannot be undone.")).toBeTruthy();
    expect(screen.getByRole("button", {name: "Delete letter"})).toBeTruthy();
    expect(screen.getByRole("button", {name: "Cancel"})).toBeTruthy();
  });

  it("describes itself to assistive tech via its title and body", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog");

    const titleId = dialog.getAttribute("aria-labelledby");
    const bodyId = dialog.getAttribute("aria-describedby");

    expect(document.getElementById(titleId!)?.textContent).toBe(
      "Delete this letter?",
    );
    expect(document.getElementById(bodyId!)?.textContent).toBe(
      "This cannot be undone.",
    );
  });

  it("confirms when the destructive button is pressed", async () => {
    renderDialog();

    await userEvent.click(screen.getByRole("button", {name: "Delete letter"}));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("cancels from the cancel button", async () => {
    renderDialog();

    await userEvent.click(screen.getByRole("button", {name: "Cancel"}));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancels when the backdrop is clicked", async () => {
    renderDialog();

    // A click landing on the dialog element itself is the backdrop.
    await userEvent.click(screen.getByRole("dialog"));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("does not cancel when the panel itself is clicked", async () => {
    renderDialog();

    await userEvent.click(screen.getByText("This cannot be undone."));

    expect(onCancel).not.toHaveBeenCalled();
  });

  it("shows an error inside the dialog rather than closing it", () => {
    renderDialog({error: "Something went wrong."});

    expect(screen.getByRole("alert").textContent).toBe("Something went wrong.");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  describe("while the delete is in flight", () => {
    it("disables both actions so it cannot be fired twice", () => {
      renderDialog({busy: true});

      expect(
        screen.getByRole("button", {name: "Deleting…"}),
      ).toHaveProperty("disabled", true);
      expect(screen.getByRole("button", {name: "Cancel"})).toHaveProperty(
        "disabled",
        true,
      );
    });

    it("ignores a backdrop click", async () => {
      renderDialog({busy: true});

      await userEvent.click(screen.getByRole("dialog"));

      expect(onCancel).not.toHaveBeenCalled();
    });
  });

  describe("type-to-confirm", () => {
    it("keeps the destructive button disabled until the word is typed", async () => {
      renderDialog({requireWord: "DELETE"});

      const confirm = screen.getByRole("button", {name: "Delete letter"});
      expect(confirm).toHaveProperty("disabled", true);

      await userEvent.type(screen.getByRole("textbox"), "DELETE");

      expect(confirm).toHaveProperty("disabled", false);
    });

    it("is not fooled by a near miss", async () => {
      renderDialog({requireWord: "DELETE"});

      await userEvent.type(screen.getByRole("textbox"), "DELET");

      expect(
        screen.getByRole("button", {name: "Delete letter"}),
      ).toHaveProperty("disabled", true);
    });

    it("accepts the word in any case, with stray spaces", async () => {
      // The word is a speed bump, not a spelling test.
      renderDialog({requireWord: "DELETE"});

      await userEvent.type(screen.getByRole("textbox"), "  delete ");

      expect(
        screen.getByRole("button", {name: "Delete letter"}),
      ).toHaveProperty("disabled", false);
    });

    it("prompts with the exact word required", () => {
      renderDialog({requireWord: "DELETE"});

      expect(screen.getByText("Type DELETE to confirm")).toBeTruthy();
    });

    it("starts empty each time it opens", async () => {
      const {rerender} = renderDialog({requireWord: "DELETE"});
      await userEvent.type(screen.getByRole("textbox"), "DELETE");

      // Close, then open again: a previously typed word must not carry over.
      const dialog = (open: boolean) => (
        <NextIntlClientProvider locale="en" messages={en}>
          <ConfirmDialog
            open={open}
            title="Delete this letter?"
            body="This cannot be undone."
            confirmLabel="Delete letter"
            requireWord="DELETE"
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        </NextIntlClientProvider>
      );

      rerender(dialog(false));
      rerender(dialog(true));

      expect(screen.getByRole("textbox")).toHaveProperty("value", "");
      expect(
        screen.getByRole("button", {name: "Delete letter"}),
      ).toHaveProperty("disabled", true);
    });
  });
});
