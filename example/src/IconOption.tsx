import { Image, Text, View } from 'nitro-ui-renderer'

import { Button } from './Button'
import darkIcon from './assets/icon-dark.png'
import defaultIcon from './assets/icon-default.png'
import monoIcon from './assets/icon-mono.png'
import sunsetIcon from './assets/icon-sunset.png'

const previews = new Map([
  ['Default', defaultIcon],
  ['Dark', darkIcon],
  ['Mono', monoIcon],
  ['Sunset', sunsetIcon],
])

interface IconOptionProps {
  name: string
  selected: boolean
  disabled: boolean
  onPress: () => void
  colors: {
    surface: string
    border: string
    text: string
    accent: string
    tint: string
    onAccent: string
  }
}

export function IconOption({ name, selected, disabled, onPress, colors }: IconOptionProps) {
  const preview = previews.get(name)
  const background = selected ? colors.tint : colors.surface

  return (
    <Button
      onPress={onPress}
      disabled={disabled}
      layout={{
        width: '48%',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 20,
        paddingHorizontal: 8,
        borderWidth: 2,
      }}
      style={{
        background: background,
        borderColor: selected ? colors.accent : colors.border,
        cornerRadius: 22,
      }}
    >
      <View>
        <View
          layout={{
            width: 84,
            height: 84,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          style={{ cornerRadius: 20, background: colors.accent }}
        >
          {preview ? (
            <Image image={preview} resizeMode="cover" layout={{ width: 84, height: 84 }} />
          ) : (
            <Text fontSize={34} fontWeight="bold" color={colors.onAccent}>
              {Array.from(name)[0]?.toUpperCase() ?? '?'}
            </Text>
          )}
        </View>
        {selected && (
          <View
            layout={{
              position: 'absolute',
              bottom: -6,
              right: -6,
              width: 28,
              height: 28,
              borderWidth: 3,
              alignItems: 'center',
              justifyContent: 'center',
            }}
            style={{ cornerRadius: 14, borderColor: background, background: colors.accent }}
          >
            <Text fontSize={15} fontWeight="bold" color={colors.onAccent}>
              ✓
            </Text>
          </View>
        )}
      </View>
      <Text
        fontSize={16}
        fontWeight="semibold"
        color={selected ? colors.accent : colors.text}
        textAlign="center"
      >
        {name}
      </Text>
    </Button>
  )
}
