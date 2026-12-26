import { describe, it, expect } from "vitest";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  mergeLocalAndRemote,
  normalizeConfirmSingleEpisodeDownload,
  normalizeNotificationSettings,
  type LocalStorageState,
  type RemotePullResponse,
} from "@kurotv/common/sync";
import {
  CUSTOM_THEME_PRESETS,
  CUSTOM_THEME_PRESET_IDS,
  THEME_TOKEN_KEYS,
  THEME_TOKEN_META,
  createCustomThemeEntry,
  deriveAccentTokens,
  getContrastBadge,
  getContrastRatio,
  getContrastTextColor,
  normalizeThemeSettings,
  parseThemePaletteJson,
  resolveThemeColors,
  sanitizeCustomThemeColors,
  sanitizeCustomThemes,
  serializeThemePaletteJson,
  type ThemeSettings,
} from "@kurotv/common/themes";

function makeLocal(sharedSettings: Record<string, any> = {}): LocalStorageState {
  return {
    favorites: [],
    continueWatching: [],
    watchHistory: [],
    watchProgress: [],
    sharedSettings,
    searchHistory: [],
    malAuth: null,
  };
}

function makeRemote(sharedSettings: Record<string, any> = {}): RemotePullResponse {
  return {
    serverTime: 9000,
    profile: { id: "prof-1", name: "Main" },
    deltas: {
      favorites: [],
      continueWatching: [],
      watchHistory: [],
      watchProgress: [],
      sharedSettings,
      searchHistory: [],
      malAuth: null,
    },
    tombstones: [],
  };
}

describe("Client SDK: Theme Presets, Color Utils, Notifications & Downloads", () => {
  it("exposes exact 12 curated presets and 19 theme tokens with alpha allowed only on focusGlow and overlay", () => {
    expect(CUSTOM_THEME_PRESETS).toHaveLength(12);
    expect(CUSTOM_THEME_PRESET_IDS).toEqual(
      expect.arrayContaining([
        "tokyo-night",
        "catppuccin-mocha",
        "nord-dark",
        "cyberpunk",
        "emerald",
        "dracula",
        "gruvbox",
        "sunset-amber",
        "paper-warm",
        "nord-light",
        "sakura-light",
        "mint-daylight",
      ])
    );

    expect(THEME_TOKEN_KEYS).toHaveLength(19);
    const alphaTokens = THEME_TOKEN_META.filter((m) => m.allowAlpha).map((m) => m.key);
    expect(alphaTokens.sort()).toEqual(["focusGlow", "overlay"]);
  });

  it("sanitizeCustomThemeColors accepts only known tokens and rejects alpha on the 17 opaque tokens", () => {
    const sanitized = sanitizeCustomThemeColors({
      primary: "#abc",
      background: "rgb(10, 14, 23)",
      text: "rgba(255, 255, 255, 0.5)", // alpha < 1 on opaque token -> rejected
      card: "#11223380", // hex8 alpha < 1 on opaque token -> rejected
      surface: "transparent", // alpha 0 on opaque token -> rejected
      focusGlow: "rgba(122, 162, 247, 0.25)", // allowed
      overlay: "transparent", // allowed
      unknownToken: "#FF0000", // unknown -> rejected
      border: 12345 as any, // non-string -> rejected
    });

    expect(sanitized).toEqual({
      primary: "#AABBCC",
      background: "#0A0E17",
      focusGlow: "rgba(122, 162, 247, 0.25)",
      overlay: "transparent",
    });
  });

  it("normalizeThemeSettings maps legacy 'default' -> 'oled', validates presetId whitelist, and keeps single-mode presets locked", () => {
    const legacy = normalizeThemeSettings({
      family: "default",
      mode: "light",
      presetId: "not-a-real-preset",
    });
    expect(legacy.family).toBe("oled");
    expect(legacy.mode).toBe("light");
    expect(legacy.presetId).toBeNull();
    expect(legacy.modes.oled).toBe("light");

    // Single-mode dark preset requested with mode='light' MUST stay dark and NOT reset to oled
    const darkLocked = normalizeThemeSettings({
      family: "oled",
      mode: "light",
      presetId: "tokyo-night",
      modes: { oled: "light", pikachu: "dark", orchid: "light", rainbow: "dark", custom: "dark" },
    });
    expect(darkLocked.family).toBe("oled");
    expect(darkLocked.presetId).toBe("tokyo-night");
    expect(darkLocked.mode).toBe("dark");
    expect(darkLocked.modes.oled).toBe("light");
    expect(darkLocked.modes.orchid).toBe("light");

    // Single-mode light preset requested with mode='dark' MUST stay light
    const lightLocked = normalizeThemeSettings({
      family: "oled",
      mode: "dark",
      presetId: "paper-warm",
    });
    expect(lightLocked.presetId).toBe("paper-warm");
    expect(lightLocked.mode).toBe("light");

    // Custom family ALWAYS forces presetId = null
    const customForced = normalizeThemeSettings({
      family: "custom",
      mode: "dark",
      presetId: "tokyo-night",
      customPalettes: {
        dark: { primary: "#7aa2f7", text: "rgba(255,255,255,0.2)" },
        light: { primary: "#2563eb", overlay: "rgba(0,0,0,0.4)" },
      },
    });
    expect(customForced.family).toBe("custom");
    expect(customForced.presetId).toBeNull();
    expect(customForced.customPalettes.dark).toEqual({ primary: "#7AA2F7" });
    expect(customForced.customPalettes.light).toEqual({
      primary: "#2563EB",
      overlay: "rgba(0, 0, 0, 0.4)",
    });

    const resolvedTokyo = resolveThemeColors(darkLocked);
    expect(resolvedTokyo.primary).toBe("#7AA2F7");
    expect(resolvedTokyo.background).toBe("#0A0E17");
  });

  it("supports accent derivation, WCAG badges, YIQ contrast ink, and JSON import/export formats", () => {
    const derived = deriveAccentTokens("#7AA2F7", "dark");
    expect(derived.primary).toBe("#7AA2F7");
    expect(derived.accent).toBe("#7AA2F7");
    expect(derived.borderActive).toBe("#7AA2F7");
    expect(derived.focusGlow).toMatch(/^rgba\(122, 162, 247, 0\.28\)$/);

    expect(getContrastBadge(getContrastRatio("#FFFFFF", "#000000")).level).toBe("AAA");
    expect(getContrastBadge(5.0).level).toBe("AA");
    expect(getContrastBadge(3.5).level).toBe("AA*");
    expect(getContrastBadge(2.1).level).toBe("BASSO");

    expect(getContrastTextColor("#FAD61D")).toBe("#000000");
    expect(getContrastTextColor("#0A0E17")).toBe("#FFFFFF");

    // Envelope JSON format
    const singleJson = serializeThemePaletteJson({
      kind: "single",
      mode: "light",
      colors: resolveThemeColors(normalizeThemeSettings({ presetId: "nord-light" })),
    });
    const parsedEnvelope = parseThemePaletteJson(singleJson, "dark");
    expect(parsedEnvelope.ok).toBe(true);
    if (parsedEnvelope.ok && parsedEnvelope.kind === "single") {
      expect(parsedEnvelope.mode).toBe("light");
      expect(parsedEnvelope.tokenCount).toBe(19);
      expect(parsedEnvelope.colors.primary).toBe("#3B6EA5");
    }

    // Flat JSON format
    const parsedFlat = parseThemePaletteJson('{"primary":"#10b981","overlay":"transparent"}', "dark");
    expect(parsedFlat.ok).toBe(true);
    if (parsedFlat.ok && parsedFlat.kind === "single") {
      expect(parsedFlat.mode).toBe("dark");
      expect(parsedFlat.colors).toEqual({ primary: "#10B981", overlay: "transparent" });
    }

    // Dual-mode JSON format
    const dualJson = serializeThemePaletteJson({
      kind: "dual",
      customPalettes: {
        dark: { primary: "#FF79C6" },
        light: { primary: "#C2185B" },
      },
    });
    const parsedDual = parseThemePaletteJson(dualJson, "dark");
    expect(parsedDual.ok).toBe(true);
    if (parsedDual.ok && parsedDual.kind === "dual") {
      expect(parsedDual.darkCount).toBe(1);
      expect(parsedDual.lightCount).toBe(1);
      expect(parsedDual.customPalettes.dark).toEqual({ primary: "#FF79C6" });
      expect(parsedDual.customPalettes.light).toEqual({ primary: "#C2185B" });
    }

    // Invalid JSON / empty token map
    expect(parseThemePaletteJson("{broken", "dark").ok).toBe(false);
    expect(parseThemePaletteJson("[]", "dark").ok).toBe(false);
    expect(parseThemePaletteJson('{"foo":"bar"}', "dark").ok).toBe(false);
    expect(parseThemePaletteJson('{"text":"rgba(255,255,255,0.2)"}', "dark").ok).toBe(false);
  });

  it("normalizeNotificationSettings preserves false booleans and whitelists intervals", () => {
    expect(normalizeNotificationSettings(undefined)).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    expect(
      normalizeNotificationSettings({
        enabled: false,
        episodesEnabled: false,
        includeFavorites: true,
        episodeCheckIntervalMinutes: 15,
        updatesEnabled: false,
        updateCheckIntervalMinutes: 4320,
      })
    ).toEqual({
      enabled: false,
      episodesEnabled: false,
      includeFavorites: true,
      episodeCheckIntervalMinutes: 15,
      updatesEnabled: false,
      updateCheckIntervalMinutes: 4320,
    });

    // Invalid intervals fall back cleanly without clobbering false booleans
    expect(
      normalizeNotificationSettings({
        enabled: false,
        episodeCheckIntervalMinutes: 999 as any,
        updateCheckIntervalMinutes: -5 as any,
      })
    ).toEqual({
      enabled: false,
      episodesEnabled: true,
      includeFavorites: false,
      episodeCheckIntervalMinutes: 60,
      updatesEnabled: true,
      updateCheckIntervalMinutes: 720,
    });
  });

  it("normalizeConfirmSingleEpisodeDownload preserves false and defaults non-booleans to false", () => {
    expect(normalizeConfirmSingleEpisodeDownload(true)).toBe(true);
    expect(normalizeConfirmSingleEpisodeDownload(false)).toBe(false);
    expect(normalizeConfirmSingleEpisodeDownload("true")).toBe(false);
    expect(normalizeConfirmSingleEpisodeDownload(1)).toBe(false);
    expect(normalizeConfirmSingleEpisodeDownload(null)).toBe(false);
    expect(normalizeConfirmSingleEpisodeDownload(undefined)).toBe(false);
  });

  it("mergeLocalAndRemote preserves legacy absence, merges partial theme palettes & modes, and preserves false values", () => {
    // 1. Legacy payloads do not fabricate the new keys
    const legacy = mergeLocalAndRemote(
      makeLocal({ preferredQuality: "1080p" }),
      makeRemote({ autoplayNext: false })
    );
    expect("themeSettings" in legacy.state.sharedSettings).toBe(false);
    expect("notificationSettings" in legacy.state.sharedSettings).toBe(false);
    expect("confirmSingleEpisodeDownload" in legacy.state.sharedSettings).toBe(false);

    // 2. Partial customPalettes.light preserves existing customPalettes.dark and modes
    const partialTheme = mergeLocalAndRemote(
      makeLocal({
        themeSettings: {
          family: "custom",
          mode: "dark",
          presetId: null,
          modes: { oled: "light", pikachu: "light", orchid: "dark", rainbow: "dark", custom: "dark" },
          customPalettes: {
            dark: { primary: "#FF79C6" },
            light: { primary: "#2563EB" },
          },
        },
        notificationSettings: {
          enabled: false,
          episodesEnabled: false,
          includeFavorites: true,
          episodeCheckIntervalMinutes: 30,
          updatesEnabled: false,
          updateCheckIntervalMinutes: 1440,
        },
        confirmSingleEpisodeDownload: true,
      }),
      makeRemote({
        themeSettings: {
          modes: { orchid: "light" },
          customPalettes: {
            light: { primary: "#047857" },
          },
        },
        notificationSettings: {
          includeFavorites: false,
        },
        confirmSingleEpisodeDownload: false,
      })
    );

    expect(partialTheme.state.sharedSettings.themeSettings).toEqual({
      family: "custom",
      mode: "dark",
      presetId: null,
      modes: { oled: "light", pikachu: "light", orchid: "light", rainbow: "dark", custom: "dark" },
      customPalettes: {
        dark: { primary: "#FF79C6" },
        light: { primary: "#047857" },
      },
      customThemes: [],
    });
    expect(partialTheme.state.sharedSettings.notificationSettings).toEqual({
      enabled: false,
      episodesEnabled: false,
      includeFavorites: false,
      episodeCheckIntervalMinutes: 30,
      updatesEnabled: false,
      updateCheckIntervalMinutes: 1440,
    });
    expect(partialTheme.state.sharedSettings.confirmSingleEpisodeDownload).toBe(false);

    // 3. Explicit empty palette reset propagates cleanly
    const resetDark = mergeLocalAndRemote(
      makeLocal({
        themeSettings: {
          family: "custom",
          mode: "dark",
          presetId: null,
          customPalettes: { dark: { primary: "#FF79C6" }, light: { primary: "#047857" } },
        },
      }),
      makeRemote({
        themeSettings: {
          customPalettes: { dark: {} },
        },
      })
    );
    expect((resetDark.state.sharedSettings.themeSettings as ThemeSettings).customPalettes).toEqual({
      dark: {},
      light: { primary: "#047857" },
    });
  });

  it("sanitizes, activates, resolves, merges, and deletes user-created customThemes cleanly", () => {
    const entry = createCustomThemeEntry({
      id: "user-gold-1",
      name: "  midnight   gold  ",
      mode: "dark",
      colors: { primary: "#f59e0b", text: "rgba(255,255,255,0.2)" }, // alpha rejected on opaque token
      createdAt: 1000,
      updatedAt: 2000,
    });
    expect(entry.name).toBe("MIDNIGHT GOLD");
    expect(entry.colors.primary).toBe("#F59E0B");
    expect(entry.colors.text).toBe("#FFFFFF"); // filled from base dark default

    // Curated preset ID collision & invalid entries must be dropped
    const sanitized = sanitizeCustomThemes([
      entry,
      { id: "tokyo-night", name: "FAKE TOKYO", mode: "dark", colors: { primary: "#111111" } },
      { id: "bad id!", name: "INVALID ID", mode: "dark", colors: { primary: "#222222" } },
      { id: "user-empty-name", name: "   ", mode: "light", colors: { primary: "#333333" } },
    ]);
    expect(sanitized).toHaveLength(1);
    expect(sanitized[0].id).toBe("user-gold-1");

    // Activating a user-created theme locks mode to entry.mode and resolves its 19 tokens
    const normalized = normalizeThemeSettings({
      family: "oled",
      mode: "light",
      presetId: "user-gold-1",
      customThemes: sanitized,
    });
    expect(normalized.presetId).toBe("user-gold-1");
    expect(normalized.mode).toBe("dark");
    expect(resolveThemeColors(normalized).primary).toBe("#F59E0B");

    // Partial remote update omitting customThemes preserves local entries
    const keepLocalThemes = mergeLocalAndRemote(
      makeLocal({ themeSettings: normalized }),
      makeRemote({ themeSettings: { mode: "light", presetId: null } })
    );
    expect(
      (keepLocalThemes.state.sharedSettings.themeSettings as ThemeSettings).customThemes
    ).toHaveLength(1);

    // Explicit empty customThemes array propagates deletion across devices and clears deleted presetId
    const deletedAll = mergeLocalAndRemote(
      makeLocal({ themeSettings: normalized }),
      makeRemote({ themeSettings: { customThemes: [] } })
    );
    const deletedAllTheme = deletedAll.state.sharedSettings.themeSettings as ThemeSettings;
    expect(deletedAllTheme.customThemes).toEqual([]);
    expect(deletedAllTheme.presetId).toBeNull();
  });
});
