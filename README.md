# nitro-ui-dynamic-app-icon

[![CI](https://github.com/nhonn/nitro-ui-dynamic-app-icon/actions/workflows/ci.yml/badge.svg)](https://github.com/nhonn/nitro-ui-dynamic-app-icon/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/nitro-ui-dynamic-app-icon)](https://www.npmjs.com/package/nitro-ui-dynamic-app-icon)

Switch between alternate app icons at runtime on iOS and Android in [NitroUI](https://nitro-ui.com) apps. Built with Nitro 1.0 (`nitro-core` `1.0.0-alpha.nightly.137`).

```sh
bun add nitro-ui-dynamic-app-icon
```

```ts
import { DynamicAppIcon } from 'nitro-ui-dynamic-app-icon'

await DynamicAppIcon.setIcon('Dark')
await DynamicAppIcon.resetIcon()
```

iOS uses the App Icon sets in your asset catalog, and Android uses `<activity-alias>` launcher entries. Both need a one-time native setup, described with the full API in the [package README](packages/nitro-ui-dynamic-app-icon/README.md).

Requires `nitro-ui-renderer` 0.6.1 or later.

| Path                                                                       | Contents                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`packages/nitro-ui-dynamic-app-icon`](packages/nitro-ui-dynamic-app-icon) | The published package: `DynamicAppIcon` spec, Swift and Kotlin implementations, Swift package and Gradle dependencies. See its [README](packages/nitro-ui-dynamic-app-icon/README.md).                                                                 |
| [`example`](example)                                                       | A NitroUI app that switches between the `Default`, `Dark`, `Sunset` and `Mono` icons, and the native harness tests.                                                                                                                                    |
| [`website`](website)                                                       | The documentation site, built with [Nimbus](https://nimbus-docs.com): `cd website && bun install && bun run dev`.                                                                                                                                      |
| [`.agents/skills`](.agents/skills)                                         | Nitro and NitroUI agent skills from [margelo/react-native-skills](https://github.com/margelo/react-native-skills/tree/main/skills) and [margelo/nitro-ui](https://github.com/margelo/nitro-ui/tree/main/.agents/skills), pinned in `skills-lock.json`. |

## Develop

```sh
bun install          # links the workspace and prepares the example
bun run specs        # regenerates nitrogen/generated after a spec change
bun run lint
bun run format       # or format:check in CI
bun run typecheck
bun run test         # TypeScript unit tests
bun run test:ios     # native harness tests in the example app, on a booted simulator
bun run test:android # native harness tests in the example app, on a running emulator or device
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the native tests and pull request checklist, and the [changelog](packages/nitro-ui-dynamic-app-icon/CHANGELOG.md) for releases.

The root `overrides` pin `nitro-core` and `nitrogen` to the same nightly for the whole workspace, including the NitroUI CLI that prepares the example.

## Run the example

```sh
cd example
bun run nitro-ui prepare
bun run ios --device <simulator-UDID>
bun run android --device <adb-serial>
```

Restore the skills on a fresh clone with `bunx skills install`.

## License

[MIT](LICENSE)
