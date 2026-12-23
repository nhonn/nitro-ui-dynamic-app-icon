# Changelog

All notable changes to `nitro-ui-dynamic-app-icon` are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Until 1.0, minor versions may contain breaking changes.

## [Unreleased]

## [0.2.0] - 2026-12-23

### Added

- `nitro-ui-dynamic-app-icon` command that generates the native setup from a folder of PNG files: the iOS App Icon sets and build setting, and the Android launcher icons and `<activity-alias>` entries.
- Optional images per icon: dark and tinted variants for iOS 18 and later, and foreground, background and monochrome layers for Android adaptive icons.
- `--check` to fail in CI when the native projects don't match the icons folder, and `--allow-remove` to remove an icon that an earlier run declared on Android.

### Changed

- The example app generates its alternate icons from `example/app-icons` with `bun run icons`.

## [0.1.0] - 2026-12-23

First release.

### Added

- `DynamicAppIcon` API to switch the app icon at runtime: `isSupported`, `getAvailableIcons()`, `getCurrentIcon()`, `setIcon(name, options?)` and `resetIcon(options?)`.
- iOS implementation based on UIKit's alternate icons, using the App Icon sets in the app's asset catalog.
- Android implementation based on `<activity-alias>` launcher entries, named with `nitro.dynamicAppIcon.name` metadata. Changes wait until the app moves to the background, unless `applyImmediately` is `true`. A waiting change survives the end of the process.
- Example app with `Default`, `Dark`, `Sunset` and `Mono` icons.

[Unreleased]: https://github.com/nhonn/nitro-ui-dynamic-app-icon/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/nhonn/nitro-ui-dynamic-app-icon/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/nhonn/nitro-ui-dynamic-app-icon/releases/tag/v0.1.0
