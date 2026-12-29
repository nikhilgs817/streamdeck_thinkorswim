# Changelog

## 2.1.1 — 2026-12-29

- **Functional reliability:** trading keys bring the verified thinkorswim window to the front before sending a hotkey, and a press is kept for 2 seconds instead of 200 ms so a normal Stream Deck press is not dropped.
- **App matching:** `java` / `javaw` is accepted only with a thinkorswim install path, command line or window title. Stream Deck no longer monitors every Java process.
- **Shortcuts:** Positions and Orders open Monitor › Activity and Positions with Ctrl+1 Alt+1. Chart zoom in is Ctrl++, and Redo is Ctrl+Shift+Z. Level 2 and Time & Sales open Trade with Ctrl+2.
- **Honest SETUP keys:** OTOCO, Watchlist and Hot-key setup no longer claim a Java menu fallback that Windows cannot run. Buy and Sell still require an explicit hotkey and now suggest Alt+B / Alt+S.
- thinkorswim hotkeys such as Alt+B, Alt+[ and Ctrl+Shift+Z are accepted by the trading-chord checker.

## 2.1.0 — 2026-11-25

- **Design System 4**, shared with Windows Toolkit 3.1: new **Glass** look (now the default) and **Mono** look, alongside the app's own Dark and Light looks, Vivid, Neon (formerly Colourful) and Pro.
- Custom two-colour keys, Full / Glow only / Icon only / Still animation at four speeds, glow strength, a press ripple, label case and labels up to 18 letters.
- **Use this look on all keys** restyles every key of the plugin at once; keys changed afterwards keep their own look.
- Keys go still while Windows **Animation effects** is off (optional).
- README images show the new looks.

## 2.0.0

- **Renamed for Windows Toolkit:** the plugin ID is now `com.windowstoolkit.thinkorswim` (was `com.dailyops.thinkorswim.v1`). The installer backs up and removes the old plugin; keys made with it need to be added again (the bundled profile covers the standard layout).
- Works with **Windows Toolkit 3.0** (bundled) for automatic app switching.
- Key animations now loop every 12 seconds (slower, calmer movement).

## 1.2.2

- **Back fixed:** moving between pages (More, Main and the other page keys) no longer replaces your main keys as the place Back returns to. Back, and switching away from the app or minimizing it, now return to your Default profile.
- Back and page presses are now written to the plugin log for troubleshooting.

## 1.2.1

- **Back** now returns to your previous profile even when these keys were opened directly in Stream Deck (not through Windows Toolkit).
- Shared runtime and artwork updates.

## 1.2.0

- **New look:** thinkorswim Dark (default) with black terminal keys, teal accent, bold Segoe UI labels and an animated icon for every key; Buy green and Sell red in every style. thinkorswim Light, Colourful, Vivid and Pro share the icons.
- **Safety:** Custom shortcut and other non-trading keys refuse Enter and multi-key sequences in this trading app. Buy and Sell keep single-tap immediate behaviour (Flatten and Cancel orders still need a 1-second hold).
- **Fixed:** after a trading-worker error the next press no longer fails with "starting".
- Non-trading shortcut keys use the faster background helper, which checks thinkorswim is in front before each step.
- Installer: asks before installing Stream Deck, waits up to 60 s for startup, works when WMI is restricted, independent rollback steps, pinned package checksum.
- `npm test` now also runs the trading-input checks. Added a trading-risk notice.

## 1.1.2

- Restored the original Unicode label separators and broker notes.
- Reject invalid UTF-8 in app configuration during builds.

## 1.1.1

- Added a double-click Windows installer with prerequisite checks, package verification, local backups, preserved profiles/settings and automatic rollback.
- Included the pinned Windows Toolkit dependency for automatic app switching. Compatible or newer installed versions are kept.
- Added a connected-runtime startup receipt and isolated installer tests.
- Added installation, update, troubleshooting and recovery documentation.
- Switched the development bundler to official Rollup WASM for restricted Windows environments.
