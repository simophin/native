import * as Gtk from "@gtkx/gi/gtk";
import {
    AdwApplication,
    AdwApplicationWindow,
    AdwOverlaySplitView,
    AdwSpinner,
} from "@gtkx/jsx/adw";
import { GtkBox, GtkLabel, GtkPaned } from "@gtkx/jsx/gtk";
import { quit } from "@gtkx/react";
import { useEffect, useState } from "react";
import { ComposeWindow } from "./components/compose-window";
import { EmailListPane } from "./components/email-list-pane";
import { EmailReaderPane } from "./components/email-reader-pane";
import { MailboxSidebar } from "./components/mailbox-sidebar";
import { SignInView } from "./components/sign-in-view";
import type { Email } from "./mail/bulwark-core";
import { extractEmailBody, formatAddress } from "./mail/render-body";
import { useMailController, type ComposeDraft } from "./mail/use-mail-controller";

const MainWindow = () => {
    const mail = useMailController();
    const [showSidebar, setShowSidebar] = useState(true);
    const [composeDraft, setComposeDraft] = useState<ComposeDraft | null>(null);

    // Optional env / CLI flag to jump straight into Demo Mode for quick previews.
    useEffect(() => {
        if (mail.mode === "signed_out" && (process.env.BULWARK_DEMO === "1" || process.argv.includes("--demo"))) {
            mail.enterDemoMode();
        }
    }, [mail.mode, mail.enterDemoMode]);

    const currentMailbox = mail.mailboxes.find((m) => m.id === mail.selectedMailboxId) ?? null;

    const handleOpenCompose = () => {
        setComposeDraft({
            to: "",
            cc: "",
            subject: "",
            body: "",
        });
    };

    const handleReply = (email: Email) => {
        const replyAddr = email.replyTo?.[0] ?? email.from?.[0];
        const rawSubject = email.subject?.trim() || "";
        const subject = /^re:/i.test(rawSubject) ? rawSubject : `Re: ${rawSubject}`;
        const extracted = extractEmailBody(email);
        const quoted = extracted.plain
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n");

        setComposeDraft({
            to: replyAddr ? formatAddress(replyAddr) : "",
            cc: "",
            subject,
            body: `\n\nOn ${new Date(email.receivedAt).toLocaleString()}, ${formatAddress(replyAddr)} wrote:\n${quoted}`,
            inReplyTo: email.messageId ?? undefined,
            references: [...(email.references ?? []), ...(email.messageId ?? [])],
        });
    };

    const bannerText =
        mail.statusMessage
        ?? (mail.mode === "demo"
            ? "Demo Mode — exploring Bulwark Mail with sample messages (100% native GTK 4, zero WebView)."
            : "");

    const bannerButtonLabel = mail.statusMessage ? "Dismiss" : mail.mode === "demo" ? "Sign In" : undefined;

    const handleBannerAction = () => {
        if (mail.statusMessage) {
            mail.clearStatus();
        } else if (mail.mode === "demo") {
            mail.openSignIn();
        }
    };

    return (
        <>
            <AdwApplicationWindow
                title={currentMailbox ? `${currentMailbox.name} — Bulwark Mail` : "Bulwark Mail"}
                defaultWidth={1280}
                defaultHeight={820}
                onCloseRequest={() => {
                    quit();
                    return false;
                }}
            >
                {mail.mode === "booting" ? (
                    <GtkBox
                        orientation={Gtk.Orientation.VERTICAL}
                        spacing={12}
                        valign={Gtk.Align.CENTER}
                        halign={Gtk.Align.CENTER}
                    >
                        <AdwSpinner />
                        <GtkLabel label="Starting Bulwark Mail…" cssClasses={["dim-label"]} />
                    </GtkBox>
                ) : mail.mode === "signed_out" ? (
                    <SignInView
                        isSigningIn={mail.isSigningIn}
                        authError={mail.authError}
                        needsTotp={mail.needsTotp}
                        onSignInPassword={mail.signInPassword}
                        onSignInToken={mail.signInToken}
                        onEnterDemo={mail.enterDemoMode}
                    />
                ) : (
                    <AdwOverlaySplitView
                        hexpand
                        vexpand
                        showSidebar={showSidebar}
                        minSidebarWidth={210}
                        maxSidebarWidth={280}
                        sidebarWidthFraction={0.2}
                        onNotifyShowSidebar={(shown) => {
                            if (typeof shown === "boolean") setShowSidebar(shown);
                        }}
                        sidebar={
                            <MailboxSidebar
                                accountLabel={mail.accountLabel}
                                mailboxes={mail.mailboxes}
                                selectedMailboxId={mail.selectedMailboxId}
                                isDemo={mail.mode === "demo"}
                                onSelectMailbox={mail.selectMailbox}
                                onCompose={handleOpenCompose}
                                onRefresh={() => void mail.refresh()}
                                onSignOut={() => void mail.signOut()}
                            />
                        }
                    >
                        <GtkPaned
                            orientation={Gtk.Orientation.HORIZONTAL}
                            position={370}
                            shrinkStartChild={false}
                            shrinkEndChild={false}
                            resizeStartChild={false}
                            resizeEndChild
                            hexpand
                            vexpand
                            startChild={
                                <EmailListPane
                                    mailbox={currentMailbox}
                                    emails={mail.emails}
                                    selectedEmailId={mail.selectedEmailId}
                                    searchQuery={mail.searchQuery}
                                    isLoading={mail.isLoadingList}
                                    showSidebar={showSidebar}
                                    onToggleSidebar={() => setShowSidebar((v) => !v)}
                                    onSearchChange={mail.setSearchQuery}
                                    onSelectEmail={mail.selectEmail}
                                />
                            }
                            endChild={
                                <EmailReaderPane
                                    email={mail.selectedEmail}
                                    isLoadingBody={mail.isLoadingBody}
                                    bannerText={bannerText}
                                    bannerButtonLabel={bannerButtonLabel}
                                    onBannerAction={handleBannerAction}
                                    onReply={handleReply}
                                    onToggleRead={(e) => void mail.toggleRead(e)}
                                    onToggleFlagged={(e) => void mail.toggleFlagged(e)}
                                    onArchive={(e) => void mail.archiveEmail(e)}
                                    onDelete={(e) => void mail.trashEmail(e)}
                                />
                            }
                        />
                    </AdwOverlaySplitView>
                )}
            </AdwApplicationWindow>

            {composeDraft ? (
                <ComposeWindow
                    initialDraft={composeDraft}
                    fromAddress={mail.identities[0]?.email || mail.accountLabel}
                    onSend={mail.sendNewEmail}
                    onClose={() => setComposeDraft(null)}
                />
            ) : null}
        </>
    );
};

export const App = () => (
    <AdwApplication>
        <MainWindow />
    </AdwApplication>
);

export default App;
