import { randomUUID as nodeRandomUUID, webcrypto } from "node:crypto";

export function getRandomValues<T extends ArrayBufferView>(array: T): T {
    return webcrypto.getRandomValues(
        array as unknown as Parameters<typeof webcrypto.getRandomValues>[0],
    ) as unknown as T;
}

export function randomUUID(): string {
    return nodeRandomUUID();
}
