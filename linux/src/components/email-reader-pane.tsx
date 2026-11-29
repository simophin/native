import * as Adw from "@gtkx/gi/adw";
import * as Gtk from "@gtkx/gi/gtk";
import * as Pango from "@gtkx/gi/pango";
import { AdwAvatar, AdwBanner, AdwHeaderBar, AdwSpinner, AdwStatusPage, AdwToolbarView } from "@gtkx/jsx/adw";
import {
    GtkBox,
    GtkButton,
    GtkImage,
    GtkLabel,
    GtkScrolledWindow,
    GtkSeparator,
    GtkToggleButton,
} from "@gtkx/jsx/gtk";
import { useMemo, useState } from "react";
import type { Email } from "../mail/bulwark-core";
import {
    extractEmailBody,
    formatAddressList,
    formatByteSize,
    formatFullDate,
    formatSenderShort,
} from "../mail/render-body";
import { Linking } from "../shims/react-native";

interface EmailReaderPaneProps {
    email: Email | null;
    isLoadingBody: boolean;
    bannerText?: string;
    bannerButtonLabel?: string;
    onBannerAction?: () => void;
    onReply: (email: Email) => void;
    onToggleRead: (email: Email) => void;
    onToggleFlagged: (email: Email) => void;
    onArchive: (email: Email) => void;
    onDelete: (email: Email) => void;
}

export const EmailReaderPane = ({
    email,
    isLoadingBody,
    bannerText,
    bannerButtonLabel,
    onBannerAction,
    onReply,
    onToggleRead,
    onToggleFlagged,
    onArchive,
    onDelete,
}: EmailReaderPaneProps) => {
    const [plainMode, setPlainMode] = useState(false);

    const extracted = useMemo(() => (email ? extractEmailBody(email) : null), [email]);

    if (!email) {
        return (
            <AdwToolbarView
                topBarStyle={Adw.ToolbarStyle.FLAT}
                topBar={
                    <GtkBox orientation={Gtk.Orientation.VERTICAL}>
                        <AdwHeaderBar showStartTitleButtons={false} titleWidget={<GtkBox />} />
                        <AdwBanner
                            title={bannerText ?? ""}
                            revealed={Boolean(bannerText)}
                            buttonLabel={bannerButtonLabel}
                            onButtonClicked={onBannerAction}
                        />
                    </GtkBox>
                }
            >
                <AdwStatusPage
                    iconName="mail-message-new-symbolic"
                    title="Select a Message"
                    description="Choose a conversation from the list to read it natively in GTK 4."
                />
            </AdwToolbarView>
        );
    }

    const isUnread = !email.keywords.$seen;
    const isFlagged = Boolean(email.keywords.$flagged);
    const senderShort = formatSenderShort(email.from);
    const fromFull = formatAddressList(email.from);
    const toFull = formatAddressList(email.to);
    const ccFull = formatAddressList(email.cc);

    return (
        <AdwToolbarView
            topBarStyle={Adw.ToolbarStyle.FLAT}
            topBar={
                <GtkBox orientation={Gtk.Orientation.VERTICAL}>
                    <AdwHeaderBar
                        showStartTitleButtons={false}
                        titleWidget={<GtkBox />}
                        start={
                            <GtkBox orientation={Gtk.Orientation.HORIZONTAL} spacing={4}>
                                <GtkButton
                                    iconName="mail-reply-sender-symbolic"
                                    tooltipText="Reply"
                                    onClicked={() => onReply(email)}
                                />
                                <GtkButton
                                    iconName={isUnread ? "mail-read-symbolic" : "mail-unread-symbolic"}
                                    tooltipText={isUnread ? "Mark as read" : "Mark as unread"}
                                    onClicked={() => onToggleRead(email)}
                                />
                                <GtkButton
                                    iconName={isFlagged ? "starred-symbolic" : "non-starred-symbolic"}
                                    tooltipText={isFlagged ? "Remove star" : "Star message"}
                                    onClicked={() => onToggleFlagged(email)}
                                />
                                <GtkButton
                                    iconName="folder-download-symbolic"
                                    tooltipText="Archive"
                                    onClicked={() => onArchive(email)}
                                />
                                <GtkButton
                                    iconName="user-trash-symbolic"
                                    tooltipText="Delete"
                                    cssClasses={["destructive-action"]}
                                    onClicked={() => onDelete(email)}
                                />
                            </GtkBox>
                        }
                        end={
                            <GtkToggleButton
                                label={plainMode ? "Plain text" : "Formatted"}
                                tooltipText="Toggle native Pango formatted view vs raw plain text"
                                active={plainMode}
                                cssClasses={["flat"]}
                                onToggled={(self) => setPlainMode(self.getActive())}
                            />
                        }
                    />
                    <GtkSeparator orientation={Gtk.Orientation.HORIZONTAL} />
                    <AdwBanner
                        title={bannerText ?? ""}
                        revealed={Boolean(bannerText)}
                        buttonLabel={bannerButtonLabel}
                        onButtonClicked={onBannerAction}
                    />
                </GtkBox>
            }
        >
            <GtkScrolledWindow vexpand hexpand hscrollbarPolicy={Gtk.PolicyType.NEVER}>
                <GtkBox
                    orientation={Gtk.Orientation.VERTICAL}
                    spacing={16}
                    marginStart={24}
                    marginEnd={24}
                    marginTop={20}
                    marginBottom={28}
                >
                    {/* Subject */}
                    <GtkLabel
                        label={email.subject?.trim() || "(No subject)"}
                        xalign={0}
                        wrap
                        wrapMode={Pango.WrapMode.WORD_CHAR}
                        selectable
                        cssClasses={["title-2"]}
                    />

                    {/* Sender & Metadata Card */}
                    <GtkBox
                        orientation={Gtk.Orientation.HORIZONTAL}
                        spacing={12}
                        cssClasses={["card"]}
                        style={{ padding: "14px" }}
                    >
                        <AdwAvatar text={senderShort} size={42} showInitials />
                        <GtkBox orientation={Gtk.Orientation.VERTICAL} spacing={3} hexpand>
                            <GtkBox orientation={Gtk.Orientation.HORIZONTAL} spacing={8}>
                                <GtkLabel
                                    label={fromFull || senderShort}
                                    hexpand
                                    xalign={0}
                                    selectable
                                    ellipsize={Pango.EllipsizeMode.END}
                                    cssClasses={["heading"]}
                                />
                                <GtkLabel
                                    label={formatFullDate(email.receivedAt)}
                                    cssClasses={["caption", "dim-label", "numeric"]}
                                />
                            </GtkBox>
                            {toFull ? (
                                <GtkLabel
                                    label={`To: ${toFull}`}
                                    xalign={0}
                                    selectable
                                    wrap
                                    wrapMode={Pango.WrapMode.WORD_CHAR}
                                    cssClasses={["caption", "dim-label"]}
                                />
                            ) : null}
                            {ccFull ? (
                                <GtkLabel
                                    label={`Cc: ${ccFull}`}
                                    xalign={0}
                                    selectable
                                    wrap
                                    wrapMode={Pango.WrapMode.WORD_CHAR}
                                    cssClasses={["caption", "dim-label"]}
                                />
                            ) : null}
                        </GtkBox>
                    </GtkBox>

                    {/* Attachments */}
                    {email.attachments && email.attachments.length > 0 ? (
                        <GtkBox orientation={Gtk.Orientation.HORIZONTAL} spacing={8}>
                            {email.attachments.map((att, idx) => (
                                <GtkBox
                                    key={`${att.blobId}-${idx}`}
                                    orientation={Gtk.Orientation.HORIZONTAL}
                                    spacing={6}
                                    cssClasses={["card"]}
                                    style={{ padding: "6px 10px" }}
                                >
                                    <GtkImage iconName="mail-attachment-symbolic" pixelSize={14} />
                                    <GtkLabel
                                        label={
                                            att.size
                                                ? `${att.name || att.type} (${formatByteSize(att.size)})`
                                                : (att.name || att.type)
                                        }
                                        cssClasses={["caption"]}
                                    />
                                </GtkBox>
                            ))}
                        </GtkBox>
                    ) : null}

                    <GtkSeparator orientation={Gtk.Orientation.HORIZONTAL} />

                    {/* Message Body — 100% Native GTK 4 Pango Text (No WebView!) */}
                    {isLoadingBody ? (
                        <GtkBox
                            orientation={Gtk.Orientation.HORIZONTAL}
                            spacing={10}
                            halign={Gtk.Align.CENTER}
                            marginTop={24}
                        >
                            <AdwSpinner />
                            <GtkLabel label="Loading full message body…" cssClasses={["dim-label"]} />
                        </GtkBox>
                    ) : extracted ? (
                        plainMode ? (
                            <GtkLabel
                                label={extracted.plain}
                                xalign={0}
                                yalign={0}
                                wrap
                                wrapMode={Pango.WrapMode.WORD_CHAR}
                                selectable
                                cssClasses={["monospace"]}
                            />
                        ) : (
                            <GtkLabel
                                label={extracted.pangoMarkup}
                                useMarkup
                                xalign={0}
                                yalign={0}
                                wrap
                                wrapMode={Pango.WrapMode.WORD_CHAR}
                                selectable
                                onActivateLink={(uri) => {
                                    void Linking.openURL(uri);
                                    return true;
                                }}
                                style={{ lineHeight: "1.45" }}
                            />
                        )
                    ) : null}
                </GtkBox>
            </GtkScrolledWindow>
        </AdwToolbarView>
    );
};
