export function getLocales() {
    const tag = Intl.DateTimeFormat().resolvedOptions().locale || "en-US";
    const [languageCode = "en", regionCode = "US"] = tag.split(/[-_]/);
    return [{ languageCode, regionCode, languageTag: tag, textDirection: "ltr" as const }];
}

export function getCalendars() {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    return [{ timeZone, firstWeekday: 1 }];
}
