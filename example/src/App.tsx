import { useEffect, useRef, useState } from 'react'
import { DynamicAppIcon } from 'nitro-ui-dynamic-app-icon'
import { Application, Platform } from 'nitro-ui-core'
import {
  ScrollView,
  ScrollViewContent,
  Text,
  useColorScheme,
  useSafeAreaInsets,
  View,
} from 'nitro-ui-renderer'

import { Button } from './Button'
import { IconOption } from './IconOption'

const isAndroid = Platform.OS === 'android'

const themes = {
  light: {
    canvas: '#F5F6FB',
    surface: '#FFFFFF',
    border: '#E6E8F2',
    text: '#171A31',
    secondary: '#59607A',
    accent: '#4544DA',
    onAccent: '#FFFFFF',
    tint: '#EBEBFF',
    track: '#9299B0',
    success: '#107453',
    error: '#B4273C',
  },
  dark: {
    canvas: '#10111B',
    surface: '#1B1D2C',
    border: '#2A2D40',
    text: '#F6F6FF',
    secondary: '#B4B9D0',
    accent: '#B2B2FF',
    onAccent: '#17183B',
    tint: '#292949',
    track: '#555972',
    success: '#61DDB1',
    error: '#FF9BA8',
  },
}

interface Feedback {
  message: string
  error: boolean
}

export function App() {
  const insets = useSafeAreaInsets()
  const colors = themes[useColorScheme()]
  const supported = DynamicAppIcon.isSupported
  const [icons] = useState(() => ['Default', ...DynamicAppIcon.getAvailableIcons()])
  const [current, setCurrent] = useState(() => DynamicAppIcon.getCurrentIcon() ?? 'Default')
  const [scheduled, setScheduled] = useState<string>()
  const selected = scheduled ?? current
  const [applyImmediately, setApplyImmediately] = useState(false)
  const [pending, setPending] = useState<string>()
  const [feedback, setFeedback] = useState<Feedback>()
  const switching = useRef(false)
  const disabled = !supported || pending !== undefined

  useEffect(() => {
    if (!isAndroid) return undefined

    // A dialog can make the app inactive without triggering the deferred write.
    let backgrounded = Application.state === 'background'
    const subscription = Application.addOnStateChangedListener((state) => {
      if (state === 'background') backgrounded = true
      if (state !== 'active' || !backgrounded) return
      backgrounded = false

      const active = DynamicAppIcon.getCurrentIcon() ?? 'Default'
      setCurrent(active)
      setScheduled(undefined)
      if (scheduled !== undefined && scheduled !== active) {
        setFeedback({
          message: `Couldn’t apply ${scheduled}. The current icon is ${active}.`,
          error: true,
        })
      } else if (scheduled !== undefined || current !== active) {
        setFeedback({ message: `App icon changed to ${active}.`, error: false })
      }
    })
    return subscription.remove
  }, [current, scheduled])

  async function switchIcon(name: string) {
    // A second tap can arrive before the disabled state renders.
    if (!supported || switching.current) return
    switching.current = true
    setPending(name)
    setFeedback(undefined)
    try {
      const options = isAndroid ? { applyImmediately: applyImmediately } : undefined
      if (name === 'Default') {
        await DynamicAppIcon.resetIcon(options)
      } else {
        await DynamicAppIcon.setIcon(name, options)
      }
      // Android reports the queued name even before the launcher has changed.
      if (isAndroid && !applyImmediately && name !== current) {
        setScheduled(name)
        setFeedback({ message: `${name} will apply when you leave the app.`, error: false })
      } else {
        const active = DynamicAppIcon.getCurrentIcon() ?? 'Default'
        setCurrent(active)
        setScheduled(undefined)
        const message =
          active === current ? `${active} is already active.` : `App icon changed to ${active}.`
        setFeedback({ message: message, error: false })
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      setFeedback({ message: `Couldn’t switch to ${name}. ${reason}`, error: true })
      if (isAndroid && applyImmediately) {
        // Android clears the queued change before attempting the immediate write.
        setScheduled(undefined)
        setCurrent(DynamicAppIcon.getCurrentIcon() ?? 'Default')
      }
    } finally {
      switching.current = false
      setPending(undefined)
    }
  }

  return (
    <ScrollView style={{ background: colors.canvas }} contentInsetAdjustmentBehavior="never">
      <ScrollViewContent
        layout={{
          paddingTop: insets.top + 28,
          paddingBottom: insets.bottom + 24,
          paddingLeft: insets.left + 20,
          paddingRight: insets.right + 20,
          alignItems: 'center',
        }}
      >
        <View layout={{ width: '100%', maxWidth: 500, gap: 18 }}>
          <View layout={{ gap: 10, marginBottom: 6 }}>
            <Text fontSize={30} fontWeight="bold" color={colors.text}>
              Dynamic App Icon
            </Text>
            <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text layout={{ flex: 1 }} fontSize={15} color={colors.secondary}>
                {scheduled !== undefined ? `Scheduled · ${scheduled}` : `Current icon · ${current}`}
              </Text>
              <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View
                  layout={{ width: 7, height: 7 }}
                  style={{ cornerRadius: 4, background: supported ? colors.success : colors.error }}
                />
                <Text
                  fontSize={13}
                  fontWeight="medium"
                  color={supported ? colors.success : colors.error}
                >
                  {supported ? 'Supported' : 'Unsupported'}
                </Text>
              </View>
            </View>
          </View>

          {!supported && (
            <View layout={{ padding: 16 }} style={{ background: colors.surface, cornerRadius: 16 }}>
              <Text fontSize={15} lineHeight={21} color={colors.error}>
                This device doesn’t support icon changes. You can still preview the icons below.
              </Text>
            </View>
          )}

          <View
            layout={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              rowGap: 14,
            }}
          >
            {icons.map((name) => (
              <IconOption
                key={name}
                name={name}
                selected={selected === name}
                disabled={disabled}
                onPress={() => switchIcon(name)}
                colors={colors}
              />
            ))}
          </View>

          {supported && (
            <Text
              fontSize={14}
              lineHeight={20}
              textAlign="center"
              color={feedback?.error ? colors.error : colors.secondary}
            >
              {pending !== undefined
                ? `Switching to ${pending}…`
                : (feedback?.message ?? 'Tap an icon to select it.')}
            </Text>
          )}

          {isAndroid && supported && (
            <Button
              disabled={disabled}
              onPress={() => setApplyImmediately((enabled) => !enabled)}
              layout={{ padding: 16, gap: 8 }}
              style={{ background: colors.surface, cornerRadius: 18 }}
            >
              <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text layout={{ flex: 1 }} fontSize={16} fontWeight="semibold" color={colors.text}>
                  Apply immediately
                </Text>
                <View
                  layout={{
                    width: 46,
                    padding: 3,
                    alignItems: applyImmediately ? 'flex-end' : 'flex-start',
                  }}
                  style={{
                    background: applyImmediately ? colors.accent : colors.track,
                    cornerRadius: 14,
                  }}
                >
                  <View
                    layout={{ width: 22, height: 22 }}
                    style={{
                      background: applyImmediately ? colors.onAccent : 'white',
                      cornerRadius: 11,
                    }}
                  />
                </View>
              </View>
              <Text fontSize={14} lineHeight={20} color={colors.secondary}>
                By default, Android changes the icon when you leave the app. Applying it immediately
                may close the app on Android 10+.
              </Text>
            </Button>
          )}

          {selected !== 'Default' && (
            <Button
              disabled={disabled}
              onPress={() => switchIcon('Default')}
              layout={{ alignItems: 'center', paddingVertical: 15 }}
              style={{ background: colors.tint, cornerRadius: 16 }}
            >
              <Text fontSize={16} fontWeight="semibold" color={colors.accent}>
                Reset to Default
              </Text>
            </Button>
          )}
        </View>
      </ScrollViewContent>
    </ScrollView>
  )
}
