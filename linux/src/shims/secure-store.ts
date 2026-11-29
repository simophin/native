import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 1;

export interface SecureStoreOptions {
    accessGroup?: string;
    keychainAccessible?: number;
}

const configRoot = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
const credentialsPath = join(configRoot, "bulwark-desktop", "credentials.json");

let secretToolAvailable: boolean | null = null;

function hasSecretTool(): boolean {
    if (secretToolAvailable !== null) return secretToolAvailable;
    if (!process.env.DBUS_SESSION_BUS_ADDRESS) {
        secretToolAvailable = false;
        return false;
    }
    try {
        execFileSync("which", ["secret-tool"], { stdio: "ignore" });
        secretToolAvailable = true;
    } catch {
        secretToolAvailable = false;
    }
    return secretToolAvailable;
}

function readFallbackMap(): Record<string, string> {
    try {
        if (!existsSync(credentialsPath)) return {};
        const raw = readFileSync(credentialsPath, "utf8");
        const parsed = JSON.parse(raw);
        return typeof parsed === "object" && parsed !== null ? parsed : {};
    } catch {
        return {};
    }
}

function writeFallbackMap(map: Record<string, string>): void {
    const dir = dirname(credentialsPath);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(credentialsPath, JSON.stringify(map, null, 2), { encoding: "utf8", mode: 0o600 });
    try {
        chmodSync(credentialsPath, 0o600);
    } catch {
        // Ignore on filesystems that don't support chmod.
    }
}

export async function getItemAsync(key: string, _options?: SecureStoreOptions): Promise<string | null> {
    if (hasSecretTool()) {
        try {
            const out = execFileSync("secret-tool", ["lookup", "application", "org.bulwarkmail.desktop", "key", key], {
                encoding: "utf8",
                stdio: ["ignore", "pipe", "ignore"],
                timeout: 2000,
            });
            if (out.length > 0) return out;
        } catch {
            // Fall back to 0600 file store if keyring is locked or item is absent.
        }
    }
    const map = readFallbackMap();
    return Object.hasOwn(map, key) ? map[key] : null;
}

export async function setItemAsync(key: string, value: string, _options?: SecureStoreOptions): Promise<void> {
    if (hasSecretTool()) {
        try {
            execFileSync(
                "secret-tool",
                ["store", "--label", `Bulwark Mail (${key})`, "application", "org.bulwarkmail.desktop", "key", key],
                {
                    input: value,
                    encoding: "utf8",
                    stdio: ["pipe", "ignore", "ignore"],
                    timeout: 2000,
                },
            );
            return;
        } catch {
            // Fall back to 0600 file store if keyring is unavailable.
        }
    }
    const map = readFallbackMap();
    map[key] = value;
    writeFallbackMap(map);
}

export async function deleteItemAsync(key: string, _options?: SecureStoreOptions): Promise<void> {
    if (hasSecretTool()) {
        try {
            execFileSync("secret-tool", ["clear", "application", "org.bulwarkmail.desktop", "key", key], {
                stdio: "ignore",
                timeout: 2000,
            });
        } catch {
            // Ignore keyring errors on delete.
        }
    }
    const map = readFallbackMap();
    if (Object.hasOwn(map, key)) {
        delete map[key];
        writeFallbackMap(map);
    }
}
