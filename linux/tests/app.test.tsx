import * as Gtk from "@gtkx/gi/gtk";
import { rootElement } from "@gtkx/react";
import { render, screen } from "@gtkx/testing";
import { describe, expect, it } from "vitest";
import App from "../src/app";

describe("Bulwark Linux App", () => {
    it("renders the sign-in screen with demo mode option", async () => {
        await render(<App />, { container: rootElement });
        const demoBtn = await screen.findByRole(Gtk.AccessibleRole.BUTTON, { name: "Explore with Demo Mailbox" });
        expect(demoBtn).toBeDefined();
    });
});
