# nitro-ui-dynamic-app-icon

Switch between alternate app icons at runtime on iOS and Android in [NitroUI](https://nitro-ui.com) apps. Built on Nitro 1.0 (`nitro-core`) with Swift and Kotlin implementations.

```ts
import { DynamicAppIcon } from 'nitro-ui-dynamic-app-icon'

await DynamicAppIcon.setIcon('Dark')
```

The icons ship inside the app: you declare them in the native projects, then switch between them by name. Icons can't be downloaded or generated at runtime.

## Install

```sh
bun add nitro-ui-dynamic-app-icon
bun run nitro-ui prepare
```

The NitroUI CLI finds the package through its `nitro.json`, generates its bindings with the app's Nitrogen, links its Swift package into the iOS build and its Kotlin sources and Gradle dependencies into the Android runtime library.

Then declare your icons for [iOS](#ios-setup) and [Android](#android-setup), and rebuild the app.

<details>
<summary>Matching the <code>nitro-core</code> version</summary>

The package depends on `nitro-core` `1.0.0-alpha.nightly.137.gd4793c40b8b8` exactly. The NitroUI CLI requires every module to resolve the same `nitro-core` as the SDK, which matches NitroUI 0.6.1 and 0.7.0. An app whose NitroUI release pins another nightly must override both packages in its `package.json`:

```json
"overrides": {
  "nitro-core": "<the nightly your NitroUI release pins>",
  "nitrogen": "<the nightly your NitroUI release pins>"
}
```

</details>

## iOS setup

1. Add an asset catalog, such as `Assets.xcassets`, to your app target if it doesn't have one.
2. Add one App Icon set for the default icon and one for each alternate. Each set needs a 1024x1024 opaque PNG. The set's name is the name you pass to `setIcon`:

   ```text
   Assets.xcassets
   ├── AppIcon.appiconset   default icon
   ├── Dark.appiconset      setIcon('Dark')
   └── Sunset.appiconset    setIcon('Sunset')
   ```

3. In the app target's build settings, set the default icon and list the alternates, separated by spaces:

   ```text
   ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon
   ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = Dark Sunset
   ```

   To include every App Icon set without listing them, set **Include All App Icon Assets** (`ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS`) to `YES` instead of the second setting.

Xcode writes the matching `CFBundleIcons` entries to the built `Info.plist`, so you don't need to edit it.

## Android setup

Android has no API for changing an icon. Instead, the app declares one launcher entry per icon and the module enables one at a time. Each entry is an exported `<activity-alias>` that opens `MainActivity`, the `NitroActivity` that hosts your app.

In `AndroidManifest.xml`, move the `MAIN`/`LAUNCHER` intent filter from `.MainActivity` to an enabled alias, and add a disabled alias for each alternate icon:

```xml
<application android:label="@string/app_name" android:theme="@style/NitroUITheme">
  <!-- No MAIN/LAUNCHER intent filter here. -->
  <activity
    android:name=".MainActivity"
    android:exported="true"
    android:launchMode="singleTask" />

  <!-- Default icon: the only alias that is enabled. -->
  <activity-alias
    android:name=".DefaultIcon"
    android:enabled="true"
    android:exported="true"
    android:icon="@mipmap/ic_launcher"
    android:targetActivity=".MainActivity">
    <intent-filter>
      <action android:name="android.intent.action.MAIN" />
      <category android:name="android.intent.category.LAUNCHER" />
    </intent-filter>
  </activity-alias>

  <!-- Alternate icon: setIcon('Dark') -->
  <activity-alias
    android:name=".DarkIcon"
    android:enabled="false"
    android:exported="true"
    android:icon="@mipmap/ic_launcher_dark"
    android:targetActivity=".MainActivity">
    <intent-filter>
      <action android:name="android.intent.action.MAIN" />
      <category android:name="android.intent.category.LAUNCHER" />
    </intent-filter>
    <meta-data android:name="nitro.dynamicAppIcon.name" android:value="Dark" />
  </activity-alias>
</application>
```

> [!IMPORTANT]
> Don't leave the `MAIN`/`LAUNCHER` intent filter on `.MainActivity`. The module only switches aliases, so the Activity would stay in the launcher as a second icon that never changes.

The module only finds aliases that meet these requirements:

- **Exported launcher alias:** each alias has `android:exported="true"` and a `MAIN`/`LAUNCHER` intent filter.
- **Same target:** `android:targetActivity` is the `NitroActivity` that hosts your app.

Within that group:

- **Default icon:** exactly one alias has `android:enabled="true"`.
- **Alternate icons:** every other alias has `android:enabled="false"`.
- **Names:** each alternate needs a unique name. The `nitro.dynamicAppIcon.name` metadata sets the name you pass to `setIcon`. Without it, the name is the alias's simple class name, `DarkIcon` in this example. Use the same names as your iOS icon sets so that one call works on both platforms.
- **Order:** declare each alias after the `<activity>` it targets.

Keep other intent filters, such as deep links, on `.MainActivity`.

## Usage

```ts
import { DynamicAppIcon } from 'nitro-ui-dynamic-app-icon'

if (DynamicAppIcon.isSupported) {
  DynamicAppIcon.getAvailableIcons() // ['Dark', 'Sunset']

  await DynamicAppIcon.setIcon('Dark')
  DynamicAppIcon.getCurrentIcon() // 'Dark'

  await DynamicAppIcon.resetIcon()
  DynamicAppIcon.getCurrentIcon() // undefined
}
```

The default icon has no name. It isn't in `getAvailableIcons()`, `getCurrentIcon()` returns `undefined` while it is active, and `resetIcon()` restores it.

`setIcon` rejects if no alternate icon has the given name:

```ts
try {
  await DynamicAppIcon.setIcon('Missing')
} catch (error) {
  console.error(error)
}
```

## API

| Member                                   | Type                  | Description                                                                                              |
| ---------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------- |
| `DynamicAppIcon.isSupported`             | `boolean`             | Whether the icon can be changed. On Android, the manifest must declare a default and an alternate alias. |
| `DynamicAppIcon.getAvailableIcons()`     | `string[]`            | The sorted names of all alternate icons.                                                                 |
| `DynamicAppIcon.getCurrentIcon()`        | `string \| undefined` | The active alternate icon, or `undefined` for the default icon. Includes a pending change on Android.    |
| `DynamicAppIcon.setIcon(name, options?)` | `Promise<void>`       | Switches to an alternate icon. Rejects if the name is unknown or `isSupported` is `false`.               |
| `DynamicAppIcon.resetIcon(options?)`     | `Promise<void>`       | Restores the default icon. Rejects if `isSupported` is `false`.                                          |

### `SetIconOptions`

| Option              | Type      | Default | Description                                                                                 |
| ------------------- | --------- | ------- | ------------------------------------------------------------------------------------------- |
| `applyImmediately?` | `boolean` | `false` | Android only. Switches right away instead of waiting until the app moves to the background. |

## Platform behavior

### iOS

- The icon changes immediately, and iOS shows an alert telling the user about it. The module only uses the public UIKit API, which has no way to hide the alert.
- `applyImmediately` has no effect.

### Android

- **Changes wait for the background.** Switching launcher entries can close the running app on Android 10 and later, so by default the change is applied when the app moves to the background. The Promise resolves once the change is scheduled. A new call replaces a pending change. A pending change is stored, so if the process ends first, it is applied the next time the app moves to the background.
- **`applyImmediately: true` can close or restart the app.** Save the user's state before you use it:

  ```ts
  await DynamicAppIcon.setIcon('Dark', { applyImmediately: true })
  ```

- **The app can disappear from Recents** after a switch, because its task was started from an entry that is now disabled.
- **The launcher can take a few seconds to refresh.** Some launchers also move the app's icon or remove its home screen shortcut.
- **Only your icon aliases change.** Switching enables the selected alias and disables the other icon aliases of the host Activity. Other launcher entries in the app, such as ones that debug tools add, are left alone.

## License

MIT
