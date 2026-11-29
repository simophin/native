import * as Gtk from "@gtkx/gi/gtk";
import { AdwEntryRow, AdwHeaderBar, AdwPreferencesGroup, AdwToolbarView, AdwWindowTitle } from "@gtkx/jsx/adw";
import { GtkBox, GtkButton, GtkScrolledWindow, GtkTextView, GtkWindow } from "@gtkx/jsx/gtk";
import { useEffect, useRef, useState } from "react";
import type { ComposeDraft } from "../mail/use-mail-controller";

interface ComposeWindowProps {
    initialDraft: ComposeDraft;
    fromAddress: string;
    onSend: (draft: ComposeDraft) => Promise<boolean>;
    onClose: () => void;
}

export const ComposeWindow = ({ initialDraft, fromAddress, onSend, onClose }: ComposeWindowProps) => {
    const [to, setTo] = useState(initialDraft.to);
    const [cc, setCc] = useState(initialDraft.cc);
    const [subject, setSubject] = useState(initialDraft.subject);
    const [isSending, setIsSending] = useState(false);
    const textViewRef = useRef<Gtk.TextView | null>(null);

    useEffect(() => {
        const tv = textViewRef.current;
        if (!tv) return;
        const buf = tv.getBuffer();
        buf.setText(initialDraft.body, -1);
    }, [initialDraft.body]);

    const readBody = (): string => {
        const tv = textViewRef.current;
        if (!tv) return initialDraft.body;
        const buf = tv.getBuffer();
        const [start, end] = buf.getBounds();
        return buf.getText(start, end, false);
    };

    const handleSend = async () => {
        if (isSending) return;
        setIsSending(true);
        try {
            const ok = await onSend({
                ...initialDraft,
                to,
                cc,
                subject,
                body: readBody(),
            });
            if (ok) onClose();
        } finally {
            setIsSending(false);
        }
    };

    return (
        <GtkWindow
            title="New Message — Bulwark Mail"
            defaultWidth={680}
            defaultHeight={540}
            modal
            onCloseRequest={() => {
                onClose();
                return false;
            }}
        >
            <AdwToolbarView
                topBar={
                    <AdwHeaderBar
                        showEndTitleButtons={false}
                        titleWidget={<AdwWindowTitle title="Compose" subtitle={fromAddress} />}
                        start={
                            <GtkButton
                                label="Cancel"
                                onClicked={onClose}
                            />
                        }
                        end={
                            <GtkButton
                                label={isSending ? "Sending…" : "Send"}
                                cssClasses={["suggested-action"]}
                                sensitive={!isSending && to.trim().length > 0}
                                onClicked={() => void handleSend()}
                            />
                        }
                    />
                }
            >
                <GtkBox
                    orientation={Gtk.Orientation.VERTICAL}
                    spacing={12}
                    marginStart={16}
                    marginEnd={16}
                    marginTop={12}
                    marginBottom={16}
                    vexpand
                    hexpand
                >
                    <AdwPreferencesGroup>
                        <AdwEntryRow
                            title="To"
                            text={to}
                            onChanged={(self) => setTo(self.getText())}
                        />
                        <AdwEntryRow
                            title="Cc"
                            text={cc}
                            onChanged={(self) => setCc(self.getText())}
                        />
                        <AdwEntryRow
                            title="Subject"
                            text={subject}
                            onChanged={(self) => setSubject(self.getText())}
                        />
                    </AdwPreferencesGroup>

                    <GtkScrolledWindow
                        vexpand
                        hexpand
                        hasFrame
                        hscrollbarPolicy={Gtk.PolicyType.NEVER}
                    >
                        <GtkTextView
                            ref={textViewRef}
                            wrapMode={Gtk.WrapMode.WORD_CHAR}
                            leftMargin={12}
                            rightMargin={12}
                            topMargin={12}
                            bottomMargin={12}
                            vexpand
                            hexpand
                        />
                    </GtkScrolledWindow>
                </GtkBox>
            </AdwToolbarView>
        </GtkWindow>
    );
};
