import { describe, expect, it } from "vitest";
import {
    extractEmailBody,
    htmlToPangoMarkup,
    htmlToPlainText,
    parseRecipientInput,
    plainTextToPangoMarkup,
} from "../src/mail/render-body";
import { createDemoEmails } from "../src/mail/demo-data";

describe("Native HTML/Text -> Pango renderer (no WebView)", () => {
    it("strips scripts and styles and escapes unsafe XML entities", () => {
        const html = `<style>body{color:red}</style><script>alert(1)</script><p>2 < 3 & 4 > 1</p>`;
        const pango = htmlToPangoMarkup(html);
        expect(pango).not.toContain("alert(1)");
        expect(pango).not.toContain("color:red");
        expect(pango).toBe("2 &lt; 3 &amp; 4 &gt; 1");
    });

    it("preserves headings, bold, italic, links, and rejects javascript: URLs", () => {
        const html = `<h2>Hello</h2><p>Read <strong>this</strong> <a href="https://example.com">link</a> and <a href="javascript:evil()">bad</a>.</p>`;
        const pango = htmlToPangoMarkup(html);
        expect(pango).toContain('<span weight="bold" size="large">Hello</span>');
        expect(pango).toContain("<b>this</b>");
        expect(pango).toContain('<a href="https://example.com">link</a>');
        expect(pango).not.toContain("javascript:");
    });

    it("auto-links URLs and dims quoted lines in plain text", () => {
        const pango = plainTextToPangoMarkup("Check https://bulwarkmail.org\n> Quoted reply");
        expect(pango).toContain('<a href="https://bulwarkmail.org">https://bulwarkmail.org</a>');
        expect(pango).toContain('<span alpha="60%">&gt; Quoted reply</span>');
    });

    it("converts HTML email to clean plain text", () => {
        const plain = htmlToPlainText("<p>Hi <b>there</b></p><ul><li>One</li><li>Two</li></ul>");
        expect(plain).toContain("Hi there");
        expect(plain).toContain("• One");
        expect(plain).toContain("• Two");
    });

    it("extracts bodies for all demo emails without empty output", () => {
        for (const email of createDemoEmails()) {
            const body = extractEmailBody(email);
            expect(body.plain.length).toBeGreaterThan(0);
            expect(body.pangoMarkup.length).toBeGreaterThan(0);
        }
    });

    it("parses recipient lists with and without display names", () => {
        expect(parseRecipientInput('Alice <alice@example.com>, bob@example.com; "Carol" <carol@example.com>')).toEqual([
            { name: "Alice", email: "alice@example.com" },
            { email: "bob@example.com" },
            { name: "Carol", email: "carol@example.com" },
        ]);
    });
});
