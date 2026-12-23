import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DynamicAppIcon'

/**
 * Options for {@linkcode DynamicAppIcon.setIcon} and {@linkcode DynamicAppIcon.resetIcon}.
 */
export interface SetIconOptions {
  /**
   * Whether to switch the icon right away instead of waiting until the app moves to the background.
   *
   * Switching the icon in the foreground on Android 10 and later can close the running app, so the
   * change is deferred by default.
   *
   * Android only. Ignored on iOS, where the icon always changes immediately.
   *
   * @default false
   */
  applyImmediately?: boolean
}

/**
 * Switches the app's launcher icon between the default icon and the alternate icons declared in the
 * native project.
 *
 * @example
 * ```ts
 * if (DynamicAppIcon.isSupported) {
 *   await DynamicAppIcon.setIcon('Dark')
 * }
 * ```
 */
@iOS({ language: 'swift', implementation: { className: 'HybridDynamicAppIcon' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridDynamicAppIcon' } })
export declare class DynamicAppIcon extends HybridObject {
  /**
   * Whether the app icon can be changed.
   *
   * On iOS, this reports whether the system allows alternate icons for this app. On Android, it is
   * `true` if the manifest declares exactly one enabled default launcher alias and at least one disabled
   * alternate with a unique name for the host Activity.
   */
  static readonly isSupported: boolean

  /**
   * Returns the sorted names of all alternate icons declared in the native project.
   *
   * The default icon is not included. Use {@linkcode DynamicAppIcon.resetIcon} to restore it.
   */
  static getAvailableIcons(): string[]

  /**
   * Returns the name of the active alternate icon, or `undefined` if the default icon is active.
   *
   * On Android, a deferred change that is still waiting for the app to move to the background is
   * already reflected here.
   */
  static getCurrentIcon(): string | undefined

  /**
   * Switches to the alternate icon with the given name.
   *
   * On Android, the Promise resolves once the change is scheduled, unless
   * {@linkcode SetIconOptions.applyImmediately} is `true`.
   *
   * @param name One of the names returned by {@linkcode DynamicAppIcon.getAvailableIcons}.
   * @throws Rejects if no alternate icon has this name, or if {@linkcode DynamicAppIcon.isSupported} is `false`.
   */
  static setIcon(name: string, options?: SetIconOptions): Promise<void>

  /**
   * Restores the default app icon.
   *
   * On Android, the Promise resolves once the change is scheduled, unless
   * {@linkcode SetIconOptions.applyImmediately} is `true`.
   *
   * @throws Rejects if {@linkcode DynamicAppIcon.isSupported} is `false`.
   */
  static resetIcon(options?: SetIconOptions): Promise<void>
}
