import type { Email, EmailAddress } from "./bulwark-core";

export interface ExtractedBody {
    plain: string;
    pangoMarkup: string;
    sourceKind: "html" | "text" | "preview";
}

const NAMED_ENTITIES: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    mdash: "—",
    ndash: "–",
    hellip: "…",
    lsquo: "‘",
    rsquo: "’",
    ldquo: "“",
    rdquo: "”",
    bull: "•",
    copy: "©",
    reg: "®",
    trade: "™",
    rarr: "→",
    larr: "←",
};

export function escapePango(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function decodeHtmlEntities(input: string): string {
    return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
        if (entity.startsWith("#x") || entity.startsWith("#X")) {
            const cp = Number.parseInt(entity.slice(2), 16);
            return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
        }
        if (entity.startsWith("#")) {
            const cp = Number.parseInt(entity.slice(1), 10);
            return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
        }
        const key = entity.toLowerCase();
        return Object.hasOwn(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : match;
    });
}

function sanitizeHref(raw: string): string | null {
    const trimmed = decodeHtmlEntities(raw).trim();
    if (/^(https?:|mailto:)/i.test(trimmed)) {
        return trimmed;
    }
    return null;
}

/**
 * Converts HTML email markup into clean plain text (zero WebView).
 */
export function htmlToPlainText(html: string): string {
    let text = html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<(style|script|head|title|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|section|article|header|footer|tr|h[1-6]|blockquote|pre)>/gi, "\n\n")
        .replace(/<hr\b[^>]*\/?>/gi, "\n────────────────────────────────────────\n")
        .replace(/<li\b[^>]*>/gi, "\n  • ")
        .replace(/<\/li>/gi, "")
        .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => {
            const cleanLabel = label.replace(/<[^>]+>/g, "").trim();
            const safeHref = sanitizeHref(href);
            if (!safeHref || cleanLabel === safeHref) return cleanLabel || safeHref || "";
            return `${cleanLabel} (${safeHref})`;
        })
        .replace(/<[^>]+>/g, "");

    text = decodeHtmlEntities(text)
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

    return text;
}

/**
 * Converts HTML email markup into safe GTK Pango markup for native GtkLabel
 * rendering (supports headings, bold, italic, monospace code, links, lists,
 * and quoted replies without spawning a WebView).
 */
export function htmlToPangoMarkup(html: string): string {
    // Strip invisible/non-body blocks first.
    let src = html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<(style|script|head|title|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "");

    // Tokenize tags vs text so we only emit strictly balanced, valid Pango tags.
    const tokenRe = /<(\/?)([a-z0-9]+)\b([^>]*)>|([^<]+|<)/gi;
    const out: string[] = [];
    const stack: string[] = [];

    const openTag = (tag: string, attrs = "") => {
        stack.push(tag);
        out.push(attrs ? `<${tag} ${attrs}>` : `<${tag}>`);
    };

    const closeTag = (tag: string) => {
        const idx = stack.lastIndexOf(tag);
        if (idx === -1) return;
        // Close any unclosed inner tags cleanly first to guarantee valid XML.
        while (stack.length > idx) {
            const popped = stack.pop()!;
            out.push(`</${popped}>`);
        }
    };

    const closeAll = () => {
        while (stack.length > 0) {
            out.push(`</${stack.pop()!}>`);
        }
    };

    const appendNewlines = (count: number) => {
        // Close inline tags before paragraph breaks so markup stays valid.
        const trailing = out.join("").match(/\n+$/)?.[0].length ?? 0;
        if (trailing < count) {
            out.push("\n".repeat(count - trailing));
        }
    };

    let match: RegExpExecArray | null;
    while ((match = tokenRe.exec(src)) !== null) {
        const [, slash, rawTag, rawAttrs, textChunk] = match;
        if (textChunk !== undefined) {
            const decoded = decodeHtmlEntities(textChunk).replace(/\s+/g, " ");
            if (decoded === " " && (out.length === 0 || out[out.length - 1].endsWith("\n"))) {
                continue;
            }
            out.push(escapePango(decoded));
            continue;
        }

        const tag = rawTag.toLowerCase();
        const isClosing = slash === "/";

        if (tag === "br") {
            out.push("\n");
        } else if (tag === "hr") {
            closeAll();
            appendNewlines(2);
            out.push('<span alpha="40%">────────────────────────────────────────</span>');
            appendNewlines(2);
        } else if (tag === "p" || tag === "div" || tag === "section" || tag === "article" || tag === "tr") {
            if (isClosing) {
                closeAll();
                appendNewlines(2);
            } else if (out.length > 0) {
                closeAll();
                appendNewlines(1);
            }
        } else if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
            if (!isClosing) {
                closeAll();
                if (out.length > 0) appendNewlines(2);
                const size = tag === "h1" ? "x-large" : tag === "h2" ? "large" : "medium";
                openTag("span", `weight="bold" size="${size}"`);
            } else {
                closeTag("span");
                appendNewlines(2);
            }
        } else if (tag === "strong" || tag === "b") {
            if (!isClosing) openTag("b");
            else closeTag("b");
        } else if (tag === "em" || tag === "i") {
            if (!isClosing) openTag("i");
            else closeTag("i");
        } else if (tag === "u") {
            if (!isClosing) openTag("u");
            else closeTag("u");
        } else if (tag === "s" || tag === "del" || tag === "strike") {
            if (!isClosing) openTag("s");
            else closeTag("s");
        } else if (tag === "code" || tag === "pre") {
            if (!isClosing) {
                if (tag === "pre" && out.length > 0) appendNewlines(2);
                openTag("tt");
            } else {
                closeTag("tt");
                if (tag === "pre") appendNewlines(2);
            }
        } else if (tag === "blockquote") {
            if (!isClosing) {
                closeAll();
                if (out.length > 0) appendNewlines(2);
                openTag("span", 'alpha="65%" style="italic"');
                out.push("▎ ");
            } else {
                closeTag("span");
                appendNewlines(2);
            }
        } else if (tag === "li") {
            if (!isClosing) {
                closeAll();
                appendNewlines(1);
                out.push("  • ");
            } else {
                closeAll();
                appendNewlines(1);
            }
        } else if (tag === "a") {
            if (!isClosing) {
                const hrefMatch = rawAttrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
                const href = hrefMatch ? sanitizeHref(hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "") : null;
                if (href) {
                    openTag("a", `href="${escapePango(href)}"`);
                }
            } else {
                closeTag("a");
            }
        }
    }

    closeAll();
    return out
        .join("")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

/**
 * Formats plain text as Pango markup, highlighting quoted lines (`> ...`) and
 * auto-linking http(s) URLs.
 */
export function plainTextToPangoMarkup(text: string): string {
    const urlRe = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?"'])/g;
    return text
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => {
            const escapedLine = line.replace(urlRe, (url) => `\0LINK_START${url}\0LINK_END`);
            const parts = escapedLine.split(/\0LINK_START|\0LINK_END/);
            let rendered = "";
            for (let i = 0; i < parts.length; i++) {
                const seg = parts[i];
                if (i % 2 === 1) {
                    const safe = escapePango(seg);
                    rendered += `<a href="${safe}">${safe}</a>`;
                } else {
                    rendered += escapePango(seg);
                }
            }
            if (line.trimStart().startsWith(">")) {
                return `<span alpha="60%">${rendered}</span>`;
            }
            return rendered;
        })
        .join("\n");
}

export function extractEmailBody(email: Email): ExtractedBody {
    const values = email.bodyValues ?? {};

    const htmlParts = (email.htmlBody ?? [])
        .map((part) => (part.partId ? values[part.partId]?.value : undefined))
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0);

    const textParts = (email.textBody ?? [])
        .map((part) => (part.partId ? values[part.partId]?.value : undefined))
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0);

    if (htmlParts.length > 0) {
        const html = htmlParts.join("\n");
        const plain = textParts.length > 0 ? textParts.join("\n\n").trim() : htmlToPlainText(html);
        const pango = htmlToPangoMarkup(html) || plainTextToPangoMarkup(plain);
        return { plain, pangoMarkup: pango, sourceKind: "html" };
    }

    if (textParts.length > 0) {
        const plain = textParts.join("\n\n").trim();
        return { plain, pangoMarkup: plainTextToPangoMarkup(plain), sourceKind: "text" };
    }

    const fallback = email.preview?.trim() || "(No message body)";
    return {
        plain: fallback,
        pangoMarkup: plainTextToPangoMarkup(fallback),
        sourceKind: "preview",
    };
}

export function formatAddress(addr?: EmailAddress): string {
    if (!addr) return "Unknown";
    return addr.name?.trim() ? `${addr.name.trim()} <${addr.email}>` : addr.email;
}

export function formatSenderShort(addresses?: EmailAddress[]): string {
    const first = addresses?.[0];
    if (!first) return "Unknown sender";
    return first.name?.trim() || first.email;
}

export function formatAddressList(addresses?: EmailAddress[]): string {
    if (!addresses || addresses.length === 0) return "";
    return addresses.map(formatAddress).join(", ");
}

export function formatRelativeDate(iso?: string): string {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    const now = new Date();
    const sameDay =
        date.getFullYear() === now.getFullYear()
        && date.getMonth() === now.getMonth()
        && date.getDate() === now.getDate();

    if (sameDay) {
        return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    }
    const diffDays = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
    if (diffDays >= 0 && diffDays < 7) {
        return date.toLocaleDateString(undefined, { weekday: "short" });
    }
    if (date.getFullYear() === now.getFullYear()) {
        return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    }
    return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatFullDate(iso?: string): string {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function formatByteSize(bytes?: number): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parseRecipientInput(raw: string): EmailAddress[] {
    return raw
        .split(/[,;]+/)
        .map((chunk) => chunk.trim())
        .filter(Boolean)
        .map((chunk) => {
            const angle = chunk.match(/^(.*)<([^>]+)>$/);
            if (angle) {
                return { name: angle[1].trim().replace(/^"|"$/g, ""), email: angle[2].trim() };
            }
            return { email: chunk };
        });
}
