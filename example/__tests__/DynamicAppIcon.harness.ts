import { DynamicAppIcon } from 'nitro-dynamic-app-icon'
import { describe, expect, it } from 'nitro-ui-harness'

// Runs inside the example app against the native module. Name platform-only files `*.ios.harness.ts` or `*.android.harness.ts`.
describe('DynamicAppIcon', () => {
  it('adds synchronously', () => {
    expect(DynamicAppIcon.add(2, 3)).toBe(5)
  })

  it('greets asynchronously', async () => {
    expect(await DynamicAppIcon.greet('Ada')).toBe('Hi, Ada!')
  })
})
