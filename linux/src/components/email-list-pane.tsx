import * as Adw from "@gtkx/gi/adw";
import * as Gtk from "@gtkx/gi/gtk";
import * as Pango from "@gtkx/gi/pango";
import { AdwHeaderBar, AdwSpinner, AdwStatusPage, AdwToolbarView, AdwWindowTitle } from "@gtkx/jsx/adw";
import {
    GtkBox,
    GtkButton,
    GtkImage,
    GtkLabel,
    GtkListBox,
    GtkListBoxRow,
    GtkScrolledWindow,
    GtkSearchEntry,
    GtkSeparator,
} from "@gtkx/jsx/gtk";
import type { Email, Mailbox } from "../mail/bulwark-core";
import { formatRelativeDate, formatSenderShort } from "../mail/render-body";

interface EmailListPaneProps {
    mailbox: Mailbox | null;
    emails: Email[];
    selectedEmailId: string | null;
    searchQuery: string;
    isLoading: boolean;
    showSidebar: boolean;
    onToggleSidebar: () => void;
    onSearchChange: (q: string) => void;
    onSelectEmail: (emailId: string) => void;
}

export const EmailListPane = ({
    mailbox,
    emails,
    selectedEmailId,
    searchQuery,
    isLoading,
    showSidebar,
    onToggleSidebar,
    onSearchChange,
    onSelectEmail,
}: EmailListPaneProps) => {
    const selectedIndex = emails.findIndex((e) => e.id === selectedEmailId);
    const subtitle =
        mailbox && mailbox.unreadEmails > 0
            ? `${emails.length} messages · ${mailbox.unreadEmails} unread`
            : `${emails.length} messages`;

    return (
        <AdwToolbarView
            topBarStyle={Adw.ToolbarStyle.FLAT}
            topBar={
                <GtkBox orientation={Gtk.Orientation.VERTICAL}>
                    <AdwHeaderBar
                        showEndTitleButtons={false}
                        titleWidget={<AdwWindowTitle title={mailbox?.name ?? "Mail"} subtitle={subtitle} />}
                        start={
                            <GtkButton
                                iconName="sidebar-show-symbolic"
                                tooltipText={showSidebar ? "Hide folders" : "Show folders"}
                                onClicked={onToggleSidebar}
                            />
                        }
                        end={isLoading ? <AdwSpinner /> : null}
                    />
                    <GtkBox
                        orientation={Gtk.Orientation.HORIZONTAL}
                        marginStart={10}
                        marginEnd={10}
                        marginBottom={8}
                    >
                        <GtkSearchEntry
                            hexpand
                            placeholderText={`Search ${mailbox?.name ?? "mail"}…`}
                            text={searchQuery}
                            onSearchChanged={(self) => onSearchChange(self.getText())}
                        />
                    </GtkBox>
                    <GtkSeparator orientation={Gtk.Orientation.HORIZONTAL} />
                </GtkBox>
            }
        >
            {emails.length === 0 && !isLoading ? (
                <AdwStatusPage
                    iconName="mail-read-symbolic"
                    title={searchQuery.trim() ? "No Matching Messages" : "Folder is Empty"}
                    description={
                        searchQuery.trim()
                            ? `No messages matched “${searchQuery.trim()}”.`
                            : "Nothing here yet."
                    }
                />
            ) : (
                <GtkScrolledWindow vexpand hexpand hscrollbarPolicy={Gtk.PolicyType.NEVER}>
                    <GtkListBox
                        selectionMode={Gtk.SelectionMode.SINGLE}
                        showSeparators
                        selectedIndex={selectedIndex}
                        onRowActivated={(row) => {
                            const item = emails[row.getIndex()];
                            if (item) onSelectEmail(item.id);
                        }}
                    >
                        {emails.map((email) => {
                            const isUnread = !email.keywords.$seen;
                            const isFlagged = Boolean(email.keywords.$flagged);
                            const sender = formatSenderShort(email.from);
                            const dateStr = formatRelativeDate(email.receivedAt);

                            return (
                                <GtkListBoxRow key={email.id}>
                                    <GtkBox
                                        orientation={Gtk.Orientation.VERTICAL}
                                        spacing={3}
                                        marginStart={12}
                                        marginEnd={12}
                                        marginTop={10}
                                        marginBottom={10}
                                    >
                                        <GtkBox orientation={Gtk.Orientation.HORIZONTAL} spacing={6}>
                                            {isUnread ? (
                                                <GtkLabel
                                                    label="●"
                                                    style={{ color: "#db2d54", fontSize: "10px" }}
                                                />
                                            ) : null}
                                            <GtkLabel
                                                label={sender}
                                                hexpand
                                                xalign={0}
                                                ellipsize={Pango.EllipsizeMode.END}
                                                cssClasses={isUnread ? ["heading"] : undefined}
                                            />
                                            {isFlagged ? (
                                                <GtkImage
                                                    iconName="starred-symbolic"
                                                    pixelSize={14}
                                                    style={{ color: "#f5c211" }}
                                                />
                                            ) : null}
                                            {email.hasAttachment ? (
                                                <GtkImage
                                                    iconName="mail-attachment-symbolic"
                                                    pixelSize={14}
                                                    cssClasses={["dim-label"]}
                                                />
                                            ) : null}
                                            <GtkLabel
                                                label={dateStr}
                                                cssClasses={["caption", "dim-label", "numeric"]}
                                            />
                                        </GtkBox>

                                        <GtkLabel
                                            label={email.subject?.trim() || "(No subject)"}
                                            xalign={0}
                                            ellipsize={Pango.EllipsizeMode.END}
                                            cssClasses={isUnread ? ["body", "heading"] : ["body"]}
                                        />

                                        <GtkLabel
                                            label={email.preview?.trim() || ""}
                                            xalign={0}
                                            lines={2}
                                            wrap
                                            wrapMode={Pango.WrapMode.WORD_CHAR}
                                            ellipsize={Pango.EllipsizeMode.END}
                                            cssClasses={["caption", "dim-label"]}
                                        />
                                    </GtkBox>
                                </GtkListBoxRow>
                            );
                        })}
                    </GtkListBox>
                </GtkScrolledWindow>
            )}
        </AdwToolbarView>
    );
};
