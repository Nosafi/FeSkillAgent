import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import { inventoryItems } from "../../src/inventory";

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/?mode=normal&lang=en");
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockImplementation(async () => {
      return new Response(JSON.stringify({ items: inventoryItems }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("inventory demo", () => {
  it("equips an item and switches the interface to Russian", async () => {
    const user = userEvent.setup();
    render(<App />);

    const equipButton = await screen.findByTestId("equip-toggle");
    await user.click(equipButton);
    expect(screen.getByTestId("equipped-state")).toHaveTextContent("Equipped");

    await user.click(screen.getByRole("button", { name: "Switch language" }));
    expect(
      screen.getByRole("heading", { name: "Полевой инвентарь" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("equipped-state")).toHaveTextContent(
      "Экипирован",
    );
  });

  it("rejects an invalid transfer in normal mode", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId("item-starlight-vial"));
    const amount = screen.getByTestId("transfer-amount");
    await user.clear(amount);
    await user.type(amount, "99");
    await user.click(screen.getByRole("button", { name: "Transfer" }));

    expect(screen.getByTestId("transfer-error")).toHaveTextContent(
      "from 1 to 6",
    );
  });

  it("marks the seeded validation defect explicitly", async () => {
    window.history.replaceState({}, "", "/?mode=validation_bug&lang=en");
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId("item-starlight-vial"));
    const amount = screen.getByTestId("transfer-amount");
    await user.clear(amount);
    await user.type(amount, "99");
    await user.click(screen.getByRole("button", { name: "Transfer" }));

    expect(screen.getByTestId("transfer-defect")).toHaveAttribute(
      "data-defect-id",
      "validation.transfer.bounds",
    );
  });
});
