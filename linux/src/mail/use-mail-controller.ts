import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    archiveEmails,
    deleteEmail,
    destroyEmails,
    getEmails,
    getFullEmail,
    getIdentities,
    getMailboxes,
    jmapClient,
    patchKeywordsForEmails,
    queryEmailPage,
    searchEmails,
    sendEmail,
    TotpRequiredError,
    type Email,
    type Identity,
    type Mailbox,
    type OutgoingEmail,
} from "./bulwark-core";
import { createDemoEmails, createDemoMailboxes, DEMO_IDENTITY } from "./demo-data";
import { parseRecipientInput } from "./render-body";

export type AppMode = "booting" | "signed_out" | "demo" | "live";

const ROLE_ORDER: Record<string, number> = {
    inbox: 0,
    drafts: 1,
    sent: 2,
    archive: 3,
    junk: 4,
    trash: 5,
};

export function sortMailboxes(list: Mailbox[]): Mailbox[] {
    return [...list].sort((a, b) => {
        const ra = a.role ? (ROLE_ORDER[a.role] ?? 50) : 100;
        const rb = b.role ? (ROLE_ORDER[b.role] ?? 50) : 100;
        if (ra !== rb) return ra - rb;
        const sa = a.sortOrder ?? 999;
        const sb = b.sortOrder ?? 999;
        if (sa !== sb) return sa - sb;
        return a.name.localeCompare(b.name);
    });
}

export interface ComposeDraft {
    to: string;
    cc: string;
    subject: string;
    body: string;
    inReplyTo?: string[];
    references?: string[];
}

export interface MailController {
    mode: AppMode;
    accountLabel: string;
    mailboxes: Mailbox[];
    selectedMailboxId: string | null;
    emails: Email[];
    selectedEmailId: string | null;
    selectedEmail: Email | null;
    identities: Identity[];
    searchQuery: string;
    isLoadingList: boolean;
    isLoadingBody: boolean;
    isSigningIn: boolean;
    authError: string | null;
    needsTotp: boolean;
    statusMessage: string | null;
    clearStatus: () => void;
    signInPassword: (serverUrl: string, username: string, password: string, totp?: string) => Promise<boolean>;
    signInToken: (serverUrl: string, token: string) => Promise<boolean>;
    enterDemoMode: () => void;
    openSignIn: () => void;
    signOut: () => Promise<void>;
    selectMailbox: (mailboxId: string) => void;
    selectEmail: (emailId: string) => void;
    setSearchQuery: (query: string) => void;
    refresh: () => Promise<void>;
    toggleRead: (email: Email) => Promise<void>;
    toggleFlagged: (email: Email) => Promise<void>;
    archiveEmail: (email: Email) => Promise<void>;
    trashEmail: (email: Email) => Promise<void>;
    sendNewEmail: (draft: ComposeDraft) => Promise<boolean>;
}

function recomputeDemoMailboxes(mailboxes: Mailbox[], allEmails: Email[]): Mailbox[] {
    return mailboxes.map((mb) => {
        const inside = allEmails.filter((e) => e.mailboxIds[mb.id]);
        const unread = inside.filter((e) => !e.keywords.$seen).length;
        return {
            ...mb,
            totalEmails: inside.length,
            unreadEmails: unread,
            totalThreads: inside.length,
            unreadThreads: unread,
        };
    });
}

export function useMailController(): MailController {
    const [mode, setMode] = useState<AppMode>("booting");
    const [accountLabel, setAccountLabel] = useState("");
    const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
    const [selectedMailboxId, setSelectedMailboxId] = useState<string | null>(null);
    const [emails, setEmails] = useState<Email[]>([]);
    const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
    const [fullEmailCache, setFullEmailCache] = useState<Record<string, Email>>({});
    const [identities, setIdentities] = useState<Identity[]>([]);
    const [searchQuery, setSearchQueryState] = useState("");
    const [isLoadingList, setIsLoadingList] = useState(false);
    const [isLoadingBody, setIsLoadingBody] = useState(false);
    const [isSigningIn, setIsSigningIn] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);
    const [needsTotp, setNeedsTotp] = useState(false);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);

    // Backing store for Demo Mode so every action mutates state cleanly.
    const demoEmailsRef = useRef<Email[]>([]);
    const demoMailboxesRef = useRef<Mailbox[]>([]);

    const showStatus = useCallback((msg: string) => {
        setStatusMessage(msg);
    }, []);

    const clearStatus = useCallback(() => {
        setStatusMessage(null);
    }, []);

    const loadLiveMailboxList = useCallback(async (mailboxId: string, query: string) => {
        setIsLoadingList(true);
        try {
            let list: Email[];
            const trimmed = query.trim();
            if (trimmed.length > 0) {
                const ids = await searchEmails(trimmed, mailboxId, 50);
                list = ids.length > 0 ? await getEmails(ids) : [];
            } else {
                const page = await queryEmailPage(mailboxId, { limit: 50 });
                list = page.list;
            }
            setEmails(list);
            setSelectedEmailId((prev) => (prev && list.some((e) => e.id === prev) ? prev : (list[0]?.id ?? null)));
        } catch (err) {
            showStatus(`Failed to load messages: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            setIsLoadingList(false);
        }
    }, [showStatus]);

    const bootstrapLiveSession = useCallback(async () => {
        const [mbs, ids] = await Promise.all([
            getMailboxes(),
            getIdentities().catch(() => [] as Identity[]),
        ]);
        const sorted = sortMailboxes(mbs);
        setMailboxes(sorted);
        setIdentities(ids);
        const label =
            jmapClient.currentSession?.username
            || jmapClient.username
            || ids[0]?.email
            || jmapClient.serverUrl
            || "JMAP Account";
        setAccountLabel(label);
        setMode("live");

        const inbox = sorted.find((m) => m.role === "inbox") ?? sorted[0] ?? null;
        if (inbox) {
            setSelectedMailboxId(inbox.id);
            await loadLiveMailboxList(inbox.id, "");
        } else {
            setSelectedMailboxId(null);
            setEmails([]);
        }
    }, [loadLiveMailboxList]);

    // Try restoring a previously saved JMAP session on startup.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const restored = await jmapClient.restoreSession();
                if (cancelled) return;
                if (restored) {
                    await bootstrapLiveSession();
                    return;
                }
            } catch {
                // Saved session expired or unreachable; fall through to sign-in screen.
            }
            if (!cancelled) {
                setMode("signed_out");
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [bootstrapLiveSession]);

    const applyDemoFilter = useCallback((mailboxId: string, query: string) => {
        const trimmed = query.trim().toLowerCase();
        const filtered = demoEmailsRef.current
            .filter((e) => e.mailboxIds[mailboxId])
            .filter((e) => {
                if (!trimmed) return true;
                const hay = [
                    e.subject ?? "",
                    e.preview ?? "",
                    ...(e.from ?? []).map((a) => `${a.name ?? ""} ${a.email}`),
                ]
                    .join(" ")
                    .toLowerCase();
                return hay.includes(trimmed);
            })
            .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());

        setMailboxes(recomputeDemoMailboxes(demoMailboxesRef.current, demoEmailsRef.current));
        setEmails(filtered);
        setSelectedEmailId((prev) => (prev && filtered.some((e) => e.id === prev) ? prev : (filtered[0]?.id ?? null)));
    }, []);

    const enterDemoMode = useCallback(() => {
        const demoMbs = createDemoMailboxes();
        const demoEmails = createDemoEmails();
        demoMailboxesRef.current = demoMbs;
        demoEmailsRef.current = demoEmails;
        setAuthError(null);
        setNeedsTotp(false);
        setAccountLabel("alex@bulwark.example (Demo)");
        setIdentities([DEMO_IDENTITY]);
        setSearchQueryState("");
        setFullEmailCache(Object.fromEntries(demoEmails.map((e) => [e.id, e])));
        setSelectedMailboxId("mb-inbox");
        setMode("demo");
        applyDemoFilter("mb-inbox", "");
    }, [applyDemoFilter]);

    const openSignIn = useCallback(() => {
        setAuthError(null);
        setNeedsTotp(false);
        setMode("signed_out");
    }, []);

    const signInPassword = useCallback(
        async (serverUrl: string, username: string, password: string, totp?: string): Promise<boolean> => {
            setIsSigningIn(true);
            setAuthError(null);
            try {
                await jmapClient.connect(serverUrl.trim(), username.trim(), password, totp?.trim() || undefined);
                setNeedsTotp(false);
                setFullEmailCache({});
                await bootstrapLiveSession();
                showStatus("Connected to JMAP server");
                return true;
            } catch (err) {
                if (err instanceof TotpRequiredError) {
                    setNeedsTotp(true);
                    setAuthError("Two-factor authentication code required.");
                } else {
                    setAuthError(err instanceof Error ? err.message : String(err));
                }
                return false;
            } finally {
                setIsSigningIn(false);
            }
        },
        [bootstrapLiveSession, showStatus],
    );

    const signInToken = useCallback(
        async (serverUrl: string, token: string): Promise<boolean> => {
            setIsSigningIn(true);
            setAuthError(null);
            try {
                await jmapClient.connectWithToken(serverUrl.trim(), token.trim());
                setNeedsTotp(false);
                setFullEmailCache({});
                await bootstrapLiveSession();
                showStatus("Connected with JMAP API token");
                return true;
            } catch (err) {
                setAuthError(err instanceof Error ? err.message : String(err));
                return false;
            } finally {
                setIsSigningIn(false);
            }
        },
        [bootstrapLiveSession, showStatus],
    );

    const signOut = useCallback(async () => {
        if (mode === "live") {
            try {
                await jmapClient.logout();
            } catch {
                // Best effort logout.
            }
        }
        setMailboxes([]);
        setEmails([]);
        setSelectedMailboxId(null);
        setSelectedEmailId(null);
        setFullEmailCache({});
        setAccountLabel("");
        setSearchQueryState("");
        setStatusMessage(null);
        setMode("signed_out");
    }, [mode]);

    const selectMailbox = useCallback(
        (mailboxId: string) => {
            setSelectedMailboxId(mailboxId);
            setSearchQueryState("");
            if (mode === "demo") {
                applyDemoFilter(mailboxId, "");
            } else if (mode === "live") {
                void loadLiveMailboxList(mailboxId, "");
            }
        },
        [applyDemoFilter, loadLiveMailboxList, mode],
    );

    const selectEmail = useCallback(
        (emailId: string) => {
            setSelectedEmailId(emailId);
            const target = emails.find((e) => e.id === emailId);

            if (mode === "demo") {
                if (target && !target.keywords.$seen) {
                    demoEmailsRef.current = demoEmailsRef.current.map((e) =>
                        e.id === emailId ? { ...e, keywords: { ...e.keywords, $seen: true } } : e,
                    );
                    const updated = demoEmailsRef.current.find((e) => e.id === emailId);
                    if (updated) {
                        setFullEmailCache((prev) => ({ ...prev, [emailId]: updated }));
                    }
                    if (selectedMailboxId) applyDemoFilter(selectedMailboxId, searchQuery);
                }
                return;
            }

            if (mode === "live") {
                if (!fullEmailCache[emailId]) {
                    setIsLoadingBody(true);
                    void getFullEmail(emailId)
                        .then((full) => {
                            setFullEmailCache((prev) => ({ ...prev, [emailId]: full }));
                        })
                        .catch((err) => {
                            showStatus(`Failed to load message: ${err instanceof Error ? err.message : String(err)}`);
                        })
                        .finally(() => setIsLoadingBody(false));
                }
                if (target && !target.keywords.$seen) {
                    setEmails((prev) =>
                        prev.map((e) => (e.id === emailId ? { ...e, keywords: { ...e.keywords, $seen: true } } : e)),
                    );
                    void patchKeywordsForEmails([emailId], { $seen: true })
                        .then(() => getMailboxes())
                        .then((mbs) => setMailboxes(sortMailboxes(mbs)))
                        .catch(() => undefined);
                }
            }
        },
        [applyDemoFilter, emails, fullEmailCache, mode, searchQuery, selectedMailboxId, showStatus],
    );

    // Ensure the initially selected email in live mode fetches its full body automatically.
    useEffect(() => {
        if (mode !== "live" || !selectedEmailId || fullEmailCache[selectedEmailId]) return;
        let cancelled = false;
        setIsLoadingBody(true);
        getFullEmail(selectedEmailId)
            .then((full) => {
                if (!cancelled) {
                    setFullEmailCache((prev) => ({ ...prev, [selectedEmailId]: full }));
                }
            })
            .catch(() => undefined)
            .finally(() => {
                if (!cancelled) setIsLoadingBody(false);
            });
        return () => {
            cancelled = true;
        };
    }, [fullEmailCache, mode, selectedEmailId]);

    const setSearchQuery = useCallback(
        (query: string) => {
            setSearchQueryState(query);
            if (!selectedMailboxId) return;
            if (mode === "demo") {
                applyDemoFilter(selectedMailboxId, query);
            } else if (mode === "live") {
                void loadLiveMailboxList(selectedMailboxId, query);
            }
        },
        [applyDemoFilter, loadLiveMailboxList, mode, selectedMailboxId],
    );

    const refresh = useCallback(async () => {
        if (mode === "demo") {
            if (selectedMailboxId) applyDemoFilter(selectedMailboxId, searchQuery);
            showStatus("Demo mailbox refreshed");
            return;
        }
        if (mode !== "live") return;
        try {
            const mbs = sortMailboxes(await getMailboxes());
            setMailboxes(mbs);
            if (selectedMailboxId) {
                await loadLiveMailboxList(selectedMailboxId, searchQuery);
            }
            showStatus("Mailbox synced");
        } catch (err) {
            showStatus(`Refresh failed: ${err instanceof Error ? err.message : String(err)}`);
        }
    }, [applyDemoFilter, loadLiveMailboxList, mode, searchQuery, selectedMailboxId, showStatus]);

    const toggleRead = useCallback(
        async (email: Email) => {
            const nextSeen = !email.keywords.$seen;
            if (mode === "demo") {
                demoEmailsRef.current = demoEmailsRef.current.map((e) => {
                    if (e.id !== email.id) return e;
                    const kw = { ...e.keywords };
                    if (nextSeen) kw.$seen = true;
                    else delete kw.$seen;
                    return { ...e, keywords: kw };
                });
                const updated = demoEmailsRef.current.find((e) => e.id === email.id);
                if (updated) setFullEmailCache((prev) => ({ ...prev, [email.id]: updated }));
                if (selectedMailboxId) applyDemoFilter(selectedMailboxId, searchQuery);
                return;
            }
            try {
                await patchKeywordsForEmails([email.id], { $seen: nextSeen ? true : null });
                const patchLocal = (e: Email): Email => {
                    const kw = { ...e.keywords };
                    if (nextSeen) kw.$seen = true;
                    else delete kw.$seen;
                    return { ...e, keywords: kw };
                };
                setEmails((prev) => prev.map((e) => (e.id === email.id ? patchLocal(e) : e)));
                setFullEmailCache((prev) => (prev[email.id] ? { ...prev, [email.id]: patchLocal(prev[email.id]) } : prev));
                setMailboxes(sortMailboxes(await getMailboxes()));
            } catch (err) {
                showStatus(`Could not update read state: ${err instanceof Error ? err.message : String(err)}`);
            }
        },
        [applyDemoFilter, mode, searchQuery, selectedMailboxId, showStatus],
    );

    const toggleFlagged = useCallback(
        async (email: Email) => {
            const nextFlag = !email.keywords.$flagged;
            if (mode === "demo") {
                demoEmailsRef.current = demoEmailsRef.current.map((e) => {
                    if (e.id !== email.id) return e;
                    const kw = { ...e.keywords };
                    if (nextFlag) kw.$flagged = true;
                    else delete kw.$flagged;
                    return { ...e, keywords: kw };
                });
                const updated = demoEmailsRef.current.find((e) => e.id === email.id);
                if (updated) setFullEmailCache((prev) => ({ ...prev, [email.id]: updated }));
                if (selectedMailboxId) applyDemoFilter(selectedMailboxId, searchQuery);
                return;
            }
            try {
                await patchKeywordsForEmails([email.id], { $flagged: nextFlag ? true : null });
                const patchLocal = (e: Email): Email => {
                    const kw = { ...e.keywords };
                    if (nextFlag) kw.$flagged = true;
                    else delete kw.$flagged;
                    return { ...e, keywords: kw };
                };
                setEmails((prev) => prev.map((e) => (e.id === email.id ? patchLocal(e) : e)));
                setFullEmailCache((prev) => (prev[email.id] ? { ...prev, [email.id]: patchLocal(prev[email.id]) } : prev));
            } catch (err) {
                showStatus(`Could not update star: ${err instanceof Error ? err.message : String(err)}`);
            }
        },
        [applyDemoFilter, mode, searchQuery, selectedMailboxId, showStatus],
    );

    const archiveEmail = useCallback(
        async (email: Email) => {
            const archiveMb = mailboxes.find((m) => m.role === "archive");
            if (!archiveMb) {
                showStatus("No Archive mailbox found on server");
                return;
            }
            if (mode === "demo") {
                demoEmailsRef.current = demoEmailsRef.current.map((e) =>
                    e.id === email.id ? { ...e, mailboxIds: { [archiveMb.id]: true } } : e,
                );
                if (selectedMailboxId) applyDemoFilter(selectedMailboxId, searchQuery);
                showStatus("Message archived");
                return;
            }
            try {
                await archiveEmails([{ id: email.id, receivedAt: email.receivedAt }], archiveMb.id, "single", mailboxes);
                setEmails((prev) => prev.filter((e) => e.id !== email.id));
                setSelectedEmailId((prev) => (prev === email.id ? null : prev));
                setMailboxes(sortMailboxes(await getMailboxes()));
                showStatus("Message archived");
            } catch (err) {
                showStatus(`Archive failed: ${err instanceof Error ? err.message : String(err)}`);
            }
        },
        [applyDemoFilter, mailboxes, mode, searchQuery, selectedMailboxId, showStatus],
    );

    const trashEmail = useCallback(
        async (email: Email) => {
            const trashMb = mailboxes.find((m) => m.role === "trash");
            const inTrash = trashMb && selectedMailboxId === trashMb.id;

            if (mode === "demo") {
                if (inTrash || !trashMb) {
                    demoEmailsRef.current = demoEmailsRef.current.filter((e) => e.id !== email.id);
                    showStatus("Message permanently deleted");
                } else {
                    demoEmailsRef.current = demoEmailsRef.current.map((e) =>
                        e.id === email.id ? { ...e, mailboxIds: { [trashMb.id]: true } } : e,
                    );
                    showStatus("Moved to Trash");
                }
                if (selectedMailboxId) applyDemoFilter(selectedMailboxId, searchQuery);
                return;
            }

            try {
                if (inTrash || !trashMb) {
                    await destroyEmails([email.id]);
                    showStatus("Message permanently deleted");
                } else if (selectedMailboxId) {
                    await deleteEmail(email.id, trashMb.id, selectedMailboxId);
                    showStatus("Moved to Trash");
                }
                setEmails((prev) => prev.filter((e) => e.id !== email.id));
                setSelectedEmailId((prev) => (prev === email.id ? null : prev));
                setMailboxes(sortMailboxes(await getMailboxes()));
            } catch (err) {
                showStatus(`Delete failed: ${err instanceof Error ? err.message : String(err)}`);
            }
        },
        [applyDemoFilter, mailboxes, mode, searchQuery, selectedMailboxId, showStatus],
    );

    const sendNewEmail = useCallback(
        async (draft: ComposeDraft): Promise<boolean> => {
            const to = parseRecipientInput(draft.to);
            const cc = parseRecipientInput(draft.cc);
            if (to.length === 0) {
                showStatus("Please enter at least one recipient.");
                return false;
            }

            if (mode === "demo") {
                const sentMb = mailboxes.find((m) => m.role === "sent");
                const newMsg: Email = {
                    id: `demo-sent-${Date.now()}`,
                    threadId: `t-sent-${Date.now()}`,
                    mailboxIds: { [sentMb?.id ?? "mb-sent"]: true },
                    keywords: { $seen: true },
                    size: draft.body.length,
                    receivedAt: new Date().toISOString(),
                    from: [{ name: DEMO_IDENTITY.name, email: DEMO_IDENTITY.email }],
                    to,
                    cc: cc.length > 0 ? cc : undefined,
                    subject: draft.subject.trim() || "(No subject)",
                    preview: draft.body.slice(0, 140),
                    hasAttachment: false,
                    textBody: [{ partId: "1", type: "text/plain" }],
                    bodyValues: { "1": { value: draft.body } },
                };
                demoEmailsRef.current = [newMsg, ...demoEmailsRef.current];
                setFullEmailCache((prev) => ({ ...prev, [newMsg.id]: newMsg }));
                if (selectedMailboxId) applyDemoFilter(selectedMailboxId, searchQuery);
                showStatus("Message sent (Demo Mode)");
                return true;
            }

            const identity = identities[0];
            const sentMb = mailboxes.find((m) => m.role === "sent") ?? mailboxes[0];
            const draftsMb = mailboxes.find((m) => m.role === "drafts");
            if (!identity || !sentMb) {
                showStatus("No sender identity or Sent mailbox available.");
                return false;
            }

            const outgoing: OutgoingEmail = {
                from: [{ name: identity.name, email: identity.email }],
                to,
                cc: cc.length > 0 ? cc : undefined,
                subject: draft.subject.trim() || "(No subject)",
                textBody: draft.body,
                inReplyTo: draft.inReplyTo,
                references: draft.references,
            };

            try {
                await sendEmail(outgoing, identity.id, sentMb.id, 0, {
                    draftsMailboxId: draftsMb?.id,
                });
                showStatus("Message sent");
                void refresh();
                return true;
            } catch (err) {
                showStatus(`Send failed: ${err instanceof Error ? err.message : String(err)}`);
                return false;
            }
        },
        [applyDemoFilter, identities, mailboxes, mode, refresh, searchQuery, selectedMailboxId, showStatus],
    );

    const selectedEmail = useMemo(() => {
        if (!selectedEmailId) return null;
        return fullEmailCache[selectedEmailId] ?? emails.find((e) => e.id === selectedEmailId) ?? null;
    }, [emails, fullEmailCache, selectedEmailId]);

    return {
        mode,
        accountLabel,
        mailboxes,
        selectedMailboxId,
        emails,
        selectedEmailId,
        selectedEmail,
        identities,
        searchQuery,
        isLoadingList,
        isLoadingBody,
        isSigningIn,
        authError,
        needsTotp,
        statusMessage,
        clearStatus,
        signInPassword,
        signInToken,
        enterDemoMode,
        openSignIn,
        signOut,
        selectMailbox,
        selectEmail,
        setSearchQuery,
        refresh,
        toggleRead,
        toggleFlagged,
        archiveEmail,
        trashEmail,
        sendNewEmail,
    };
}
