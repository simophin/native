import { defineConfig } from "@gtkx/config";

export default defineConfig({
    applicationId: "org.bulwarkmail.desktop",
    applicationIcon: "data/icons",
    girPath: ["/usr/share/gir-1.0", "./gir"],
    future: {
        v2ByteArrays: true,
        v2ValueReturns: true,
        v2FinishResults: true,
        v2InoutReturns: true,
        v2ResourceImports: true,
        v2DefaultLibraries: true,
        v2TreeShaking: true,
    },
    deploy: {
        name: "Bulwark Mail",
        summary: "Native Linux JMAP email client for Bulwark Mail",
        description: [
            "Bulwark Mail for Linux is a native GTK 4 and Libadwaita JMAP email client powered by "
            + "Bulwark's shared TypeScript JMAP core and rendered via GTKX without any WebView.",
        ],
        categories: ["Network", "Email"],
    },
});
