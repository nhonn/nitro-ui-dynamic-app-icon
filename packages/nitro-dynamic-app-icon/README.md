# nitro-dynamic-app-icon

Nitro module for [NitroUI](https://nitro-ui.com) apps, built on Nitro 1.0 (`nitro-core`) with Swift and Kotlin implementations.

## Install

```sh
bun add nitro-dynamic-app-icon
bun run nitro-ui prepare
```

The NitroUI CLI finds the package through its `nitro.json`, generates its bindings with the app's Nitrogen, links its Swift package into the iOS build and its Kotlin sources and Gradle dependencies into the Android runtime library.

The package depends on `nitro-core` `1.0.0-alpha.nightly.137.gd4793c40b8b8` exactly. The NitroUI CLI requires every module to resolve the same `nitro-core` as the SDK, which matches NitroUI 0.6.1 and 0.7.0. An app whose NitroUI release pins another nightly must override both packages in its `package.json`:

```json
"overrides": {
  "nitro-core": "1.0.0-alpha.nightly.137.gd4793c40b8b8",
  "nitrogen": "1.0.0-alpha.nightly.137.gd4793c40b8b8"
}
```

## Usage

```ts
import { DynamicAppIcon } from 'nitro-dynamic-app-icon'

DynamicAppIcon.add(2, 3) // 5
await DynamicAppIcon.greet('Ada') // 'Hi, Ada!'
```

## API

| Method                       | Returns           | Description                                        |
| ---------------------------- | ----------------- | -------------------------------------------------- |
| `DynamicAppIcon.add(a, b)`   | `number`          | `a + b`, computed synchronously.                   |
| `DynamicAppIcon.greet(name)` | `Promise<string>` | A greeting for `name`, computed off the JS thread. |

## License

MIT
