import { spawn } from "node:child_process";

export type WebBrowserAuthSessionResult =
    | { type: "success"; url: string }
    | { type: "cancel" }
    | { type: "dismiss" }
    | { type: "locked" };

export async function openAuthSessionAsync(
    url: string,
    _redirectUrl?: string,
    _options?: { preferEphemeralSession?: boolean },
): Promise<WebBrowserAuthSessionResult> {
    const child = spawn("xdg-open", [url], { detached: true, stdio: "ignore" });
    child.unref();
    return { type: "cancel" };
}

export async function openBrowserAsync(url: string): Promise<{ type: "opened" }> {
    const child = spawn("xdg-open", [url], { detached: true, stdio: "ignore" });
    child.unref();
    return { type: "opened" };
}

export function maybeCompleteAuthSession(): void {}
