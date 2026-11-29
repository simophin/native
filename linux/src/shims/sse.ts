// Minimal Node fetch-backed EventSource matching the subset of react-native-sse
// used by src/api/push-stream.ts for JMAP RFC 8620 EventSource push streams.

type Listener = (event: { type?: string; data?: string | null; message?: string; xhrStatus?: number }) => void;

export default class NodeEventSource {
    private controller = new AbortController();
    private listeners = new Map<string, Set<Listener>>();

    constructor(
        private url: string,
        private options?: { headers?: Record<string, string> },
    ) {
        void this.connect();
    }

    addEventListener(type: string, listener: Listener): void {
        let set = this.listeners.get(type);
        if (!set) {
            set = new Set();
            this.listeners.set(type, set);
        }
        set.add(listener);
    }

    removeAllEventListeners(): void {
        this.listeners.clear();
    }

    close(): void {
        this.controller.abort();
    }

    private emit(type: string, event: { type?: string; data?: string | null; message?: string; xhrStatus?: number }): void {
        const set = this.listeners.get(type);
        if (!set) return;
        for (const fn of set) fn(event);
    }

    private async connect(): Promise<void> {
        try {
            const resp = await fetch(this.url, {
                headers: { Accept: "text/event-stream", ...(this.options?.headers ?? {}) },
                signal: this.controller.signal,
            });
            if (!resp.ok || !resp.body) {
                this.emit("error", { type: "error", message: `HTTP ${resp.status}`, xhrStatus: resp.status });
                return;
            }
            this.emit("open", { type: "open" });

            const reader = resp.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let eventType = "message";
            let dataLines: string[] = [];

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split(/\r?\n/);
                buffer = lines.pop() ?? "";
                for (const line of lines) {
                    if (line === "") {
                        if (dataLines.length > 0) {
                            this.emit(eventType, { type: eventType, data: dataLines.join("\n") });
                        }
                        eventType = "message";
                        dataLines = [];
                    } else if (line.startsWith("event:")) {
                        eventType = line.slice(6).trim();
                    } else if (line.startsWith("data:")) {
                        dataLines.push(line.slice(5).trimStart());
                    }
                }
            }
            this.emit("close", { type: "close" });
        } catch (err) {
            if (this.controller.signal.aborted) return;
            this.emit("error", {
                type: "error",
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }
}
