import { spawn } from "node:child_process";

export const Platform: {
    OS: string;
    Version: number;
    select<T>(spec: { default?: T; linux?: T; web?: T; android?: T; ios?: T }): T | undefined;
} = {
    OS: "linux",
    Version: 1,
    select<T>(spec: { default?: T; linux?: T; web?: T; android?: T; ios?: T }): T | undefined {
        return spec.linux ?? spec.default ?? spec.web ?? spec.android ?? spec.ios;
    },
};

export const NativeModules: Record<string, unknown> = {};

export class NativeEventEmitter {
    addListener() {
        return { remove: () => undefined };
    }
    removeAllListeners() {}
}

export const AppState = {
    currentState: "active" as const,
    addEventListener(_type: string, _listener: (state: string) => void) {
        return { remove: () => undefined };
    },
};

export const Appearance = {
    getColorScheme: () => "dark" as const,
    addChangeListener: () => ({ remove: () => undefined }),
};

export const I18nManager = {
    isRTL: false,
    allowRTL: () => undefined,
    forceRTL: () => undefined,
};

export const Linking = {
    async openURL(url: string): Promise<void> {
        const child = spawn("xdg-open", [url], { detached: true, stdio: "ignore" });
        child.unref();
    },
    async canOpenURL(): Promise<boolean> {
        return true;
    },
};
