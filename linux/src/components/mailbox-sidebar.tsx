import * as Adw from "@gtkx/gi/adw";
import * as Gtk from "@gtkx/gi/gtk";
import * as Pango from "@gtkx/gi/pango";
import { AdwHeaderBar, AdwToolbarView, AdwWindowTitle } from "@gtkx/jsx/adw";
import { GtkBox, GtkButton, GtkImage, GtkLabel, GtkListBox, GtkListBoxRow, GtkScrolledWindow } from "@gtkx/jsx/gtk";
import type { Mailbox } from "../mail/bulwark-core";

interface MailboxSidebarProps {
    accountLabel: string;
    mailboxes: Mailbox[];
    selectedMailboxId: string | null;
    isDemo: boolean;
    onSelectMailbox: (mailboxId: string) => void;
    onCompose: () => void;
    onRefresh: () => void;
    onSignOut: () => void;
}

function iconForRole(role?: string | null): string {
    switch (role) {
        case "inbox":
            return "mail-inbox-symbolic";
        case "drafts":
            return "document-edit-symbolic";
        case "sent":
            return "mail-send-symbolic";
        case "archive":
            return "folder-download-symbolic";
        case "junk":
            return "mail-mark-junk-symbolic";
        case "trash":
            return "user-trash-symbolic";
        case "important":
        case "flagged":
            return "starred-symbolic";
        default:
            return "folder-symbolic";
    }
}

export const MailboxSidebar = ({
    accountLabel,
    mailboxes,
    selectedMailboxId,
    isDemo,
    onSelectMailbox,
    onCompose,
    onRefresh,
    onSignOut,
}: MailboxSidebarProps) => {
    const selectedIndex = mailboxes.findIndex((m) => m.id === selectedMailboxId);

    return (
        <AdwToolbarView
            topBarStyle={Adw.ToolbarStyle.FLAT}
            topBar={
                <AdwHeaderBar
                    showEndTitleButtons={false}
                    titleWidget={<AdwWindowTitle title="Bulwark" subtitle={isDemo ? "Demo Mode" : "JMAP"} />}
                    start={
                        <GtkButton
                            iconName="mail-message-new-symbolic"
                            tooltipText="Compose new message"
                            cssClasses={["suggested-action"]}
                            onClicked={onCompose}
                        />
                    }
                    end={
                        <GtkButton
                            iconName="view-refresh-symbolic"
                            tooltipText="Sync mailboxes"
                            onClicked={onRefresh}
                        />
                    }
                />
            }
            bottomBar={
                <GtkBox
                    orientation={Gtk.Orientation.HORIZONTAL}
                    spacing={8}
                    marginStart={12}
                    marginEnd={12}
                    marginTop={8}
                    marginBottom={10}
                >
                    <GtkLabel
                        label={accountLabel}
                        hexpand
                        xalign={0}
                        ellipsize={Pango.EllipsizeMode.END}
                        cssClasses={["caption", "dim-label"]}
                    />
                    <GtkButton
                        iconName="system-log-out-symbolic"
                        tooltipText={isDemo ? "Sign in to a JMAP server" : "Sign out"}
                        cssClasses={["flat"]}
                        onClicked={onSignOut}
                    />
                </GtkBox>
            }
        >
            <GtkScrolledWindow vexpand hexpand hscrollbarPolicy={Gtk.PolicyType.NEVER}>
                <GtkListBox
                    cssClasses={["navigation-sidebar"]}
                    selectionMode={Gtk.SelectionMode.SINGLE}
                    selectedIndex={selectedIndex}
                    onRowActivated={(row) => {
                        const mb = mailboxes[row.getIndex()];
                        if (mb) onSelectMailbox(mb.id);
                    }}
                >
                    {mailboxes.map((mb) => (
                        <GtkListBoxRow key={mb.id}>
                            <GtkBox
                                orientation={Gtk.Orientation.HORIZONTAL}
                                spacing={10}
                                marginStart={6}
                                marginEnd={6}
                                marginTop={6}
                                marginBottom={6}
                            >
                                <GtkImage iconName={iconForRole(mb.role)} />
                                <GtkLabel
                                    label={mb.name}
                                    hexpand
                                    xalign={0}
                                    ellipsize={Pango.EllipsizeMode.END}
                                    cssClasses={mb.unreadEmails > 0 ? ["heading"] : undefined}
                                />
                                {mb.unreadEmails > 0 ? (
                                    <GtkLabel
                                        label={String(mb.unreadEmails)}
                                        cssClasses={["caption-heading", "numeric"]}
                                        style={{
                                            paddingLeft: "7px",
                                            paddingRight: "7px",
                                            paddingTop: "1px",
                                            paddingBottom: "1px",
                                            borderRadius: "999px",
                                            backgroundColor: "alpha(@accent_bg_color, 0.22)",
                                            color: "@accent_color",
                                        }}
                                    />
                                ) : null}
                            </GtkBox>
                        </GtkListBoxRow>
                    ))}
                </GtkListBox>
            </GtkScrolledWindow>
        </AdwToolbarView>
    );
};
