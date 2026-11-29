import type { Email, Identity, Mailbox } from "./bulwark-core";

const DEFAULT_RIGHTS = {
    mayReadItems: true,
    mayAddItems: true,
    mayRemoveItems: true,
    maySetSeen: true,
    maySetKeywords: true,
    mayCreateChild: true,
    mayRename: true,
    mayDelete: true,
    maySubmit: true,
};

export const DEMO_IDENTITY: Identity = {
    id: "demo-identity",
    name: "Alex Rivera",
    email: "alex@bulwark.example",
    mayDelete: false,
};

export function createDemoMailboxes(): Mailbox[] {
    return [
        {
            id: "mb-inbox",
            name: "Inbox",
            role: "inbox",
            sortOrder: 1,
            totalEmails: 4,
            unreadEmails: 2,
            totalThreads: 4,
            unreadThreads: 2,
            myRights: DEFAULT_RIGHTS,
        },
        {
            id: "mb-drafts",
            name: "Drafts",
            role: "drafts",
            sortOrder: 2,
            totalEmails: 1,
            unreadEmails: 0,
            totalThreads: 1,
            unreadThreads: 0,
            myRights: DEFAULT_RIGHTS,
        },
        {
            id: "mb-sent",
            name: "Sent",
            role: "sent",
            sortOrder: 3,
            totalEmails: 1,
            unreadEmails: 0,
            totalThreads: 1,
            unreadThreads: 0,
            myRights: DEFAULT_RIGHTS,
        },
        {
            id: "mb-archive",
            name: "Archive",
            role: "archive",
            sortOrder: 4,
            totalEmails: 1,
            unreadEmails: 0,
            totalThreads: 1,
            unreadThreads: 0,
            myRights: DEFAULT_RIGHTS,
        },
        {
            id: "mb-junk",
            name: "Junk",
            role: "junk",
            sortOrder: 5,
            totalEmails: 0,
            unreadEmails: 0,
            totalThreads: 0,
            unreadThreads: 0,
            myRights: DEFAULT_RIGHTS,
        },
        {
            id: "mb-trash",
            name: "Trash",
            role: "trash",
            sortOrder: 6,
            totalEmails: 0,
            unreadEmails: 0,
            totalThreads: 0,
            unreadThreads: 0,
            myRights: DEFAULT_RIGHTS,
        },
    ];
}

export function createDemoEmails(): Email[] {
    const now = Date.now();
    const mins = (m: number) => new Date(now - m * 60_000).toISOString();
    const hours = (h: number) => new Date(now - h * 3_600_000).toISOString();
    const days = (d: number) => new Date(now - d * 86_400_000).toISOString();

    return [
        {
            id: "demo-1",
            threadId: "t-1",
            mailboxIds: { "mb-inbox": true },
            keywords: { $flagged: true },
            size: 4820,
            receivedAt: mins(14),
            from: [{ name: "Bulwark Maintainers", email: "dev@bulwarkmail.org" }],
            to: [{ name: "Alex Rivera", email: "alex@bulwark.example" }],
            subject: "Welcome to Bulwark Mail on Linux (GTK 4 + Libadwaita)",
            preview: "Zero WebView, 100% native GTK 4 widgets powered by GTKX and Bulwark's shared TypeScript JMAP core.",
            hasAttachment: true,
            attachments: [
                { blobId: "b-1", name: "jmap-architecture.pdf", type: "application/pdf", size: 248_910 },
                { blobId: "b-2", name: "gtkx-notes.md", type: "text/markdown", size: 6_412 },
            ],
            htmlBody: [{ partId: "1", type: "text/html" }],
            bodyValues: {
                "1": {
                    value: `<h2>Native Linux Mail — No WebView Required</h2>
<p>This prototype renders directly with <strong>GTK 4</strong> and <strong>Libadwaita</strong> widgets via <code>@gtkx/react</code>, while importing Bulwark's actual JMAP client (<code>src/api/jmap-client.ts</code> and <code>src/api/email.ts</code>) from the mobile repo.</p>
<ul>
<li><strong>Zero Electron / Zero WebView:</strong> HTML email bodies are converted into safe native <em>Pango markup</em> inside a selectable <code>GtkLabel</code> with clickable links.</li>
<li><strong>Real JMAP protocol:</strong> Click <em>Sign In</em> in the banner above to connect to Stalwart, Fastmail, Cyrus, or any RFC 8620/8621 JMAP server.</li>
<li><strong>Desktop ergonomics:</strong> Adaptive 3-pane split view, live search, keyboard-friendly actions, and native compose dialog.</li>
</ul>
<blockquote>Tip: Try toggling between Formatted and Plain Text in the reader toolbar, or click Reply / Compose!</blockquote>
<p>Docs: <a href="https://github.com/bulwarkmail/native">Bulwark Native on GitHub</a> · <a href="https://gtkx.dev">GTKX Framework</a></p>`,
                },
            },
        },
        {
            id: "demo-2",
            threadId: "t-2",
            mailboxIds: { "mb-inbox": true },
            keywords: {},
            size: 2140,
            receivedAt: hours(2),
            from: [{ name: "Stalwart Server", email: "postmaster@mail.example" }],
            to: [{ name: "Alex Rivera", email: "alex@bulwark.example" }],
            subject: "JMAP RFC 8621 sync healthy on eu-west-1",
            preview: "Daily health report: EventSource push active, 0 queued bounces, TLS certificates valid for 64 days.",
            hasAttachment: false,
            textBody: [{ partId: "1", type: "text/plain" }],
            bodyValues: {
                "1": {
                    value: `Daily Stalwart Mail Server Summary
----------------------------------
Status:       Healthy
JMAP Core:    urn:ietf:params:jmap:core, urn:ietf:params:jmap:mail, urn:ietf:params:jmap:submission
Push Stream:  EventSource active (0 dropped pings)
TLS Cert:     Valid for 64 days

> Previous warning (2026-11-28):
> Elevated IMAP idle connections from legacy client — resolved after migrating to JMAP.

Dashboard: https://stalw.art/docs/jmap/overview/`,
                },
            },
        },
        {
            id: "demo-3",
            threadId: "t-3",
            mailboxIds: { "mb-inbox": true },
            keywords: { $seen: true },
            size: 3190,
            receivedAt: hours(7),
            from: [{ name: "Maya Lin", email: "maya@design.example" }],
            to: [{ name: "Alex Rivera", email: "alex@bulwark.example" }],
            cc: [{ name: "GNOME Design Guild", email: "hig@example.org" }],
            subject: "Re: Three-pane layout & GNOME HIG polish",
            preview: "The AdwOverlaySplitView + GtkPaned split feels super crisp. Let's keep unread badges pill-shaped.",
            hasAttachment: false,
            htmlBody: [{ partId: "1", type: "text/html" }],
            bodyValues: {
                "1": {
                    value: `<p>Hey Alex,</p>
<p>The <code>AdwOverlaySplitView</code> + <code>GtkPaned</code> three-pane layout feels right at home next to Geary and Evolution.</p>
<p>A couple of small GNOME HIG notes for the next iteration:</p>
<ul>
<li>Keep the sidebar at <strong>220–240px</strong> with symbolic icons and compact unread pills.</li>
<li>Use flat header bars in the sidebar and raised/flat separators between list and reading pane.</li>
<li>Keep compose in a clean modal <code>AdwDialog</code> or detached window.</li>
</ul>
<p>Cheers,<br/>Maya</p>`,
                },
            },
        },
        {
            id: "demo-4",
            threadId: "t-4",
            mailboxIds: { "mb-inbox": true },
            keywords: { $seen: true, $flagged: true },
            size: 1890,
            receivedAt: days(1),
            from: [{ name: "Linux Packaging Bot", email: "ci@flathub.example" }],
            to: [{ name: "Alex Rivera", email: "alex@bulwark.example" }],
            subject: "Flatpak manifest check passed (org.bulwarkmail.desktop)",
            preview: "All checks passed for org.gnome.Platform//49 runtime. Bundle size: 4.1 MB (no Chromium!).",
            hasAttachment: false,
            textBody: [{ partId: "1", type: "text/plain" }],
            bodyValues: {
                "1": {
                    value: `Build Report: org.bulwarkmail.desktop
Runtime: org.gnome.Platform//49 (GTK 4.24 + Libadwaita 1.10)
Status: PASSED

Artifact sizes:
- dist/bundle.mjs: ~2 MB
- dist/gtkx.node:  ~1.8 MB
- Embedded Chromium / WebKit: 0 MB

Next step: run \`npm run deploy\` to build Flatpak/AppImage/deb/rpm packages.`,
                },
            },
        },
        {
            id: "demo-5",
            threadId: "t-5",
            mailboxIds: { "mb-drafts": true },
            keywords: { $seen: true, $draft: true },
            size: 980,
            receivedAt: days(1),
            from: [{ name: "Alex Rivera", email: "alex@bulwark.example" }],
            to: [{ name: "Team", email: "team@bulwark.example" }],
            subject: "Draft: Linux prototype roadmap (PGP, Calendar, Contacts)",
            preview: "Next milestones: wire src/stores/calendar-store.ts and src/stores/contacts-store.ts into an AdwViewStack.",
            hasAttachment: false,
            textBody: [{ partId: "1", type: "text/plain" }],
            bodyValues: {
                "1": {
                    value: `Next milestones for Bulwark Linux:
1. Live JMAP EventSource push notifications via libnotify / Gio.Notification
2. Wire src/api/calendar.ts and src/api/contacts.ts into top-level AdwViewSwitcher tabs
3. Native libsecret keyring integration + OpenPGP key management
4. Attachment download / save dialog via GtkFileDialog`,
                },
            },
        },
        {
            id: "demo-6",
            threadId: "t-6",
            mailboxIds: { "mb-sent": true },
            keywords: { $seen: true },
            size: 1120,
            receivedAt: days(2),
            from: [{ name: "Alex Rivera", email: "alex@bulwark.example" }],
            to: [{ name: "Maya Lin", email: "maya@design.example" }],
            subject: "Three-pane layout & GNOME HIG polish",
            preview: "Prototyping Bulwark Mail on Linux with GTKX — sharing our first Adwaita layout pass.",
            hasAttachment: false,
            textBody: [{ partId: "1", type: "text/plain" }],
            bodyValues: {
                "1": {
                    value: `Hi Maya,

We're prototyping a native Linux client for Bulwark Mail using GTKX (React -> GTK 4 + Libadwaita, zero WebView).
Would love your thoughts on the three-pane split and reading pane spacing!

Best,
Alex`,
                },
            },
        },
        {
            id: "demo-7",
            threadId: "t-7",
            mailboxIds: { "mb-archive": true },
            keywords: { $seen: true },
            size: 1450,
            receivedAt: days(5),
            from: [{ name: "IETF JMAP Working Group", email: "jmap@ietf.example" }],
            to: [{ name: "Alex Rivera", email: "alex@bulwark.example" }],
            subject: "RFC 8621 quick reference notes",
            preview: "Chained Email/query + Email/get calls reduce mailbox loading to a single HTTP round trip.",
            hasAttachment: false,
            textBody: [{ partId: "1", type: "text/plain" }],
            bodyValues: {
                "1": {
                    value: `JMAP makes desktop clients fast even over high-latency connections:
- Single POST batches Email/query + Email/get via #ids result references
- Email/changes + Mailbox/changes enable instant delta sync
- Standard JSON over HTTPS means no stateful IMAP connection gymnastics`,
                },
            },
        },
    ];
}
