import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { defineConfig, transformWithOxc, type Plugin } from "vite";

const shimsDir = resolve(import.meta.dirname, "src/shims");
const parentSrcDir = resolve(import.meta.dirname, "../src");
const VIRTUAL_PREFIX = "\0bulwark-core:";

function resolveParentTs(baseDir: string, specifier: string): string | null {
    const candidate = resolve(baseDir, specifier);
    const tries = candidate.endsWith(".ts")
        ? [candidate]
        : [candidate + ".ts", resolve(candidate, "index.ts")];
    for (const file of tries) {
        if (file.startsWith(parentSrcDir + "/") && existsSync(file)) {
            return file;
        }
    }
    return null;
}

/**
 * Loads TypeScript modules from the parent React Native repo (`../src/`) as
 * pre-transformed `.mjs` virtual modules so Vite/Rolldown does not traverse
 * up into the mobile `../tsconfig.json` (`expo/tsconfig.base`).
 */
function parentBulwarkCorePlugin(): Plugin {
    return {
        name: "bulwark-parent-ts",
        enforce: "pre",
        resolveId(source, importer) {
            if (!source.startsWith(".") || !importer) return null;
            const realImporter = importer.startsWith(VIRTUAL_PREFIX)
                ? importer.slice(VIRTUAL_PREFIX.length, -4)
                : importer.split("?", 1)[0];
            const resolved = resolveParentTs(dirname(realImporter), source);
            if (!resolved) return null;
            return `${VIRTUAL_PREFIX}${resolved}.mjs`;
        },
        async load(id) {
            if (!id.startsWith(VIRTUAL_PREFIX)) return null;
            const realFile = id.slice(VIRTUAL_PREFIX.length, -4);
            const raw = readFileSync(realFile, "utf8");
            const virtualTsPath = resolve(import.meta.dirname, "src/.bulwark-core", relative(parentSrcDir, realFile));
            const res = await transformWithOxc(raw, virtualTsPath, {
                lang: "ts",
                tsconfig: false,
            });
            return {
                code: res.code,
                map: res.map,
                moduleType: "js",
            };
        },
    };
}

export default defineConfig({
    plugins: [parentBulwarkCorePlugin()],
    define: {
        __DEV__: "false",
    },
    resolve: {
        alias: {
            "expo-secure-store": resolve(shimsDir, "secure-store.ts"),
            "@react-native-async-storage/async-storage": resolve(shimsDir, "async-storage.ts"),
            "react-native": resolve(shimsDir, "react-native.ts"),
            "expo-crypto": resolve(shimsDir, "crypto.ts"),
            "expo-file-system/legacy": resolve(shimsDir, "file-system.ts"),
            "expo-file-system": resolve(shimsDir, "file-system.ts"),
            "expo-constants": resolve(shimsDir, "constants.ts"),
            "expo-web-browser": resolve(shimsDir, "web-browser.ts"),
            "expo-localization": resolve(shimsDir, "localization.ts"),
            "@react-native-community/netinfo": resolve(shimsDir, "netinfo.ts"),
            "react-native-sse": resolve(shimsDir, "sse.ts"),
        },
    },
});
