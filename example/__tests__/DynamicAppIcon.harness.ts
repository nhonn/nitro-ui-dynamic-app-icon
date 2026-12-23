import { DynamicAppIcon } from 'nitro-ui-dynamic-app-icon'
import { Application, Platform } from 'nitro-ui-core'
import { describe, expect, it } from 'nitro-ui-harness'

// Runs inside the example app against the native module. Name platform-only files `*.ios.harness.ts` or `*.android.harness.ts`.
// These tests expect a fresh install and never change the icon, so they are safe to automate.
describe('DynamicAppIcon', () => {
  it('is supported', () => {
    expect(DynamicAppIcon.isSupported).toBe(true)
  })

  it('returns the same sorted alternate icons on every platform', () => {
    expect(DynamicAppIcon.getAvailableIcons()).toEqual(['Dark', 'Mono', 'Sunset'])
  })

  it('has no current alternate icon on a fresh install', () => {
    expect(DynamicAppIcon.getCurrentIcon()).toBeUndefined()
  })

  it('rejects an unknown icon name', async () => {
    await expect(DynamicAppIcon.setIcon('nonexistent-icon')).rejects.toThrow()
  })

  it('rejects an empty icon name', async () => {
    await expect(DynamicAppIcon.setIcon('')).rejects.toThrow()
  })

  it('resolves when resetting while the default icon is active', async () => {
    await DynamicAppIcon.resetIcon()
    expect(DynamicAppIcon.getCurrentIcon()).toBeUndefined()
  })
})

/** Resolves once the app has moved to the background and become active again. */
function waitForBackgroundTrip(): Promise<void> {
  return new Promise((resolve) => {
    let wasInBackground = false
    const subscription = Application.addOnStateChangedListener((state) => {
      if (state === 'background') {
        wasInBackground = true
      } else if (state === 'active' && wasInBackground) {
        subscription.remove()
        resolve()
      }
    })
  })
}

// Skipped by default: these tests change the launcher icon and need someone at the device.
// To run them, remove `.skip` and follow the steps above each test.
// If a test fails halfway, uninstall the app before the next run, because the tests above expect a fresh install.
describe.skip('icon switching round-trip (manual)', () => {
  // Android only, because iOS never defers a change. The harness cannot move the app to the background, so do it by hand:
  // 1. Press Home. The launcher must show the Dark icon. Open the app again.
  // 2. Press Home again. The launcher must show the default icon. Open the app again.
  // Only the launcher proves that the change was applied: `getCurrentIcon()` returns the same name for a
  // pending change, so this test also passes if the change is never applied.
  if (Platform.OS === 'android') {
    it('applies deferred changes when the app moves to the background', async () => {
      await DynamicAppIcon.setIcon('Dark')
      expect(DynamicAppIcon.getCurrentIcon()).toBe('Dark')
      await waitForBackgroundTrip()
      expect(DynamicAppIcon.getCurrentIcon()).toBe('Dark')

      await DynamicAppIcon.resetIcon()
      expect(DynamicAppIcon.getCurrentIcon()).toBeUndefined()
      await waitForBackgroundTrip()
      expect(DynamicAppIcon.getCurrentIcon()).toBeUndefined()
    }, 120_000)
  }

  // On iOS, dismiss the alert after each of the two changes.
  // On Android, nothing is pending after an immediate change, so `getCurrentIcon()` reads the enabled launcher
  // alias. Android 10 and later can close the app here, which the harness reports as a disconnect.
  it('applies changes immediately with `applyImmediately`', async () => {
    try {
      await DynamicAppIcon.setIcon('Dark', { applyImmediately: true })
      expect(DynamicAppIcon.getCurrentIcon()).toBe('Dark')
    } finally {
      await DynamicAppIcon.resetIcon({ applyImmediately: true })
    }
    expect(DynamicAppIcon.getCurrentIcon()).toBeUndefined()
  }, 60_000)
})
