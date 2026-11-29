import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const dataRoot = process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
const storagePath = join(dataRoot, "bulwark-desktop", "async-storage.json");

let cache: Record<string, string> | null = null;

function load(): Record<string, string> {
    if (cache) return cache;
    try {
        if (existsSync(storagePath)) {
            const parsed = JSON.parse(readFileSync(storagePath, "utf8"));
            if (typeof parsed === "object" && parsed !== null) {
                cache = parsed;
                return cache!;
            }
        }
    } catch {
        // Ignore corrupt file; start fresh.
    }
    cache = {};
    return cache;
}

function flush(): void {
    if (!cache) return;
    mkdirSync(dirname(storagePath), { recursive: true, mode: 0o700 });
    writeFileSync(storagePath, JSON.stringify(cache, null, 2), { encoding: "utf8", mode: 0o600 });
}

const AsyncStorage = {
    async getItem(key: string): Promise<string | null> {
        const data = load();
        return Object.hasOwn(data, key) ? data[key] : null;
    },
    async setItem(key: string, value: string): Promise<void> {
        const data = load();
        data[key] = value;
        flush();
    },
    async removeItem(key: string): Promise<void> {
        const data = load();
        if (Object.hasOwn(data, key)) {
            delete data[key];
            flush();
        }
    },
    async clear(): Promise<void> {
        cache = {};
        flush();
    },
    async getAllKeys(): Promise<string[]> {
        return Object.keys(load());
    },
    async multiGet(keys: readonly string[]): Promise<[string, string | null][]> {
        const data = load();
        return keys.map((k) => [k, Object.hasOwn(data, k) ? data[k] : null]);
    },
    async multiSet(pairs: readonly [string, string][]): Promise<void> {
        const data = load();
        for (const [k, v] of pairs) data[k] = v;
        flush();
    },
    async multiRemove(keys: readonly string[]): Promise<void> {
        const data = load();
        for (const k of keys) delete data[k];
        flush();
    },
};

export default AsyncStorage;
