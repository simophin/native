import * as Gtk from "@gtkx/gi/gtk";
import {
    AdwBanner,
    AdwClamp,
    AdwEntryRow,
    AdwHeaderBar,
    AdwPasswordEntryRow,
    AdwPreferencesGroup,
    AdwSpinner,
    AdwToolbarView,
    AdwWindowTitle,
} from "@gtkx/jsx/adw";
import { GtkBox, GtkButton, GtkImage, GtkLabel, GtkScrolledWindow, GtkToggleButton } from "@gtkx/jsx/gtk";
import { useState } from "react";

interface SignInViewProps {
    isSigningIn: boolean;
    authError: string | null;
    needsTotp: boolean;
    onSignInPassword: (serverUrl: string, username: string, password: string, totp?: string) => Promise<boolean>;
    onSignInToken: (serverUrl: string, token: string) => Promise<boolean>;
    onEnterDemo: () => void;
}

export const SignInView = ({
    isSigningIn,
    authError,
    needsTotp,
    onSignInPassword,
    onSignInToken,
    onEnterDemo,
}: SignInViewProps) => {
    const [authKind, setAuthKind] = useState<"password" | "token">("password");
    const [serverUrl, setServerUrl] = useState("https://");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [totp, setTotp] = useState("");
    const [token, setToken] = useState("");

    const canSubmit =
        !isSigningIn
        && serverUrl.trim().length > 8
        && (authKind === "password" ? username.trim().length > 0 && password.length > 0 : token.trim().length > 0);

    const handleSubmit = () => {
        if (!canSubmit) return;
        if (authKind === "password") {
            void onSignInPassword(serverUrl, username, password, totp || undefined);
        } else {
            void onSignInToken(serverUrl, token);
        }
    };

    return (
        <AdwToolbarView
            topBar={
                <AdwHeaderBar
                    titleWidget={<AdwWindowTitle title="Bulwark Mail" subtitle="Native Linux (GTK 4)" />}
                    end={
                        <GtkButton
                            label="Try Demo Mailbox"
                            cssClasses={["flat"]}
                            onClicked={onEnterDemo}
                        />
                    }
                />
            }
        >
            <GtkBox orientation={Gtk.Orientation.VERTICAL} hexpand vexpand>
                <AdwBanner
                    title={authError ?? ""}
                    revealed={Boolean(authError)}
                />
                <GtkScrolledWindow vexpand hexpand hscrollbarPolicy={Gtk.PolicyType.NEVER}>
                    <AdwClamp maximumSize={480} marginTop={32} marginBottom={32} marginStart={24} marginEnd={24}>
                        <GtkBox orientation={Gtk.Orientation.VERTICAL} spacing={20} valign={Gtk.Align.CENTER}>
                            <GtkBox orientation={Gtk.Orientation.VERTICAL} spacing={8} halign={Gtk.Align.CENTER}>
                                <GtkImage iconName="mail-unread-symbolic" pixelSize={64} cssClasses={["accent"]} />
                                <GtkLabel cssClasses={["title-1"]} label="Bulwark Mail" />
                                <GtkLabel
                                    cssClasses={["dim-label"]}
                                    wrap
                                    justify={Gtk.Justification.CENTER}
                                    label="Connect to any JMAP server (Stalwart, Fastmail, Cyrus) — rendered natively with GTK 4 & Libadwaita, zero WebView."
                                />
                            </GtkBox>

                            <GtkBox
                                orientation={Gtk.Orientation.HORIZONTAL}
                                halign={Gtk.Align.CENTER}
                                cssClasses={["linked"]}
                            >
                                <GtkToggleButton
                                    label="Password"
                                    active={authKind === "password"}
                                    onToggled={(self) => {
                                        if (self.getActive()) setAuthKind("password");
                                    }}
                                />
                                <GtkToggleButton
                                    label="API Token"
                                    active={authKind === "token"}
                                    onToggled={(self) => {
                                        if (self.getActive()) setAuthKind("token");
                                    }}
                                />
                            </GtkBox>

                            <AdwPreferencesGroup title="JMAP Server">
                                <AdwEntryRow
                                    title="Server URL (e.g. https://mail.example.com)"
                                    text={serverUrl}
                                    onChanged={(self) => setServerUrl(self.getText())}
                                    onEntryActivated={handleSubmit}
                                />
                                {authKind === "password" ? (
                                    <>
                                        <AdwEntryRow
                                            title="Username or email"
                                            text={username}
                                            onChanged={(self) => setUsername(self.getText())}
                                            onEntryActivated={handleSubmit}
                                        />
                                        <AdwPasswordEntryRow
                                            title="Password"
                                            text={password}
                                            onChanged={(self) => setPassword(self.getText())}
                                            onEntryActivated={handleSubmit}
                                        />
                                        {needsTotp ? (
                                            <AdwEntryRow
                                                title="2FA / TOTP code"
                                                text={totp}
                                                onChanged={(self) => setTotp(self.getText())}
                                                onEntryActivated={handleSubmit}
                                            />
                                        ) : null}
                                    </>
                                ) : (
                                    <AdwPasswordEntryRow
                                        title="Bearer API token"
                                        text={token}
                                        onChanged={(self) => setToken(self.getText())}
                                        onEntryActivated={handleSubmit}
                                    />
                                )}
                            </AdwPreferencesGroup>

                            <GtkBox orientation={Gtk.Orientation.VERTICAL} spacing={10}>
                                <GtkButton
                                    cssClasses={["suggested-action", "pill"]}
                                    sensitive={canSubmit}
                                    onClicked={handleSubmit}
                                >
                                    <GtkBox
                                        orientation={Gtk.Orientation.HORIZONTAL}
                                        spacing={8}
                                        halign={Gtk.Align.CENTER}
                                    >
                                        {isSigningIn ? <AdwSpinner /> : null}
                                        <GtkLabel label={isSigningIn ? "Connecting…" : "Sign In"} />
                                    </GtkBox>
                                </GtkButton>

                                <GtkButton
                                    label="Explore with Demo Mailbox"
                                    cssClasses={["pill"]}
                                    onClicked={onEnterDemo}
                                />
                            </GtkBox>
                        </GtkBox>
                    </AdwClamp>
                </GtkScrolledWindow>
            </GtkBox>
        </AdwToolbarView>
    );
};
