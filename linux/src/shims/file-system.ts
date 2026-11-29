import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const cacheRoot = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "bulwark-desktop");
const dataRoot = join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "bulwark-desktop");

function toPath(uri: string): string {
    if (uri.startsWith("file://")) return fileURLToPath(uri);
    return uri;
}

export class File {
    constructor(public uri: string) {}
    async bytes(): Promise<Uint8Array> {
        return new Uint8Array(readFileSync(toPath(this.uri)));
    }
    async text(): Promise<string> {
        return readFileSync(toPath(this.uri), "utf8");
    }
}

export class Directory {
    constructor(public uri: string) {}
}

export const Paths = {
    cache: { uri: pathToFileURL(cacheRoot).href + "/" },
    document: { uri: pathToFileURL(dataRoot).href + "/" },
};

export const cacheDirectory = Paths.cache.uri;
export const documentDirectory = Paths.document.uri;
export const FileSystemUploadType = { BINARY_CONTENT: 0 };

export interface FileSystemUploadResult {
    status: number;
    body: string;
    headers: Record<string, string>;
}

export interface UploadProgressData {
    totalBytesSent: number;
    totalBytesExpectedToSend: number;
}

export async function getInfoAsync(uri: string): Promise<{ exists: boolean; size?: number; isDirectory?: boolean }> {
    const p = toPath(uri);
    if (!existsSync(p)) return { exists: false };
    const st = statSync(p);
    return { exists: true, size: st.size, isDirectory: st.isDirectory() };
}

export async function deleteAsync(uri: string, _options?: { idempotent?: boolean }): Promise<void> {
    rmSync(toPath(uri), { recursive: true, force: true });
}

export async function copyAsync(options: { from: string; to: string }): Promise<void> {
    const dst = toPath(options.to);
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(toPath(options.from), dst);
}

export async function readDirectoryAsync(uri: string): Promise<string[]> {
    const p = toPath(uri);
    return existsSync(p) ? readdirSync(p) : [];
}

export async function writeAsStringAsync(uri: string, content: string): Promise<void> {
    const p = toPath(uri);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content, "utf8");
}

export async function readAsStringAsync(uri: string): Promise<string> {
    return readFileSync(toPath(uri), "utf8");
}

export async function uploadAsync(
    url: string,
    fileUri: string,
    options?: { headers?: Record<string, string>; httpMethod?: string; uploadType?: number },
): Promise<FileSystemUploadResult> {
    const bytes = readFileSync(toPath(fileUri));
    const resp = await fetch(url, {
        method: options?.httpMethod ?? "POST",
        headers: options?.headers,
        body: bytes,
    });
    const headers: Record<string, string> = {};
    resp.headers.forEach((v, k) => {
        headers[k] = v;
    });
    return { status: resp.status, body: await resp.text(), headers };
}

export function createUploadTask(
    url: string,
    fileUri: string,
    options?: { headers?: Record<string, string>; httpMethod?: string; uploadType?: number },
    callback?: (data: UploadProgressData) => void,
) {
    const controller = new AbortController();
    return {
        async uploadAsync(): Promise<FileSystemUploadResult | undefined> {
            const bytes = readFileSync(toPath(fileUri));
            const resp = await fetch(url, {
                method: options?.httpMethod ?? "POST",
                headers: options?.headers,
                body: bytes,
                signal: controller.signal,
            });
            callback?.({ totalBytesSent: bytes.byteLength, totalBytesExpectedToSend: bytes.byteLength });
            const headers: Record<string, string> = {};
            resp.headers.forEach((v, k) => {
                headers[k] = v;
            });
            return { status: resp.status, body: await resp.text(), headers };
        },
        async cancelAsync(): Promise<void> {
            controller.abort();
        },
    };
}
