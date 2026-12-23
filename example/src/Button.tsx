import { useMemo } from 'react'
import {
  AnimationCurve,
  GestureRecognizerState,
  LongPressGestureRecognizer,
  TapGestureRecognizer,
  View,
  type ViewProps,
} from 'nitro-ui-renderer'

interface ButtonProps extends Pick<ViewProps, 'children' | 'layout' | 'style'> {
  disabled: boolean
  onPress: () => void
}

export function Button({ disabled, onPress, style, ...props }: ButtonProps) {
  const tap = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = disabled ? undefined : onPress
    return recognizer
  }, [disabled, onPress])

  const press = useMemo(() => {
    const recognizer = new LongPressGestureRecognizer()
    recognizer.minimumPressDuration = 0
    // Let the tap decide activation and the scroll view handle drags.
    recognizer.shouldRecognizeSimultaneouslyWith = () => true
    recognizer.onLongPress = ({ state }, view) => {
      if (state === GestureRecognizerState.Changed) return
      const scale = state === GestureRecognizerState.Began ? 0.96 : 1
      const animation = view.animate(0.12, AnimationCurve.EaseOut, () => {
        view.setScale(scale, scale, 1)
      })
      animation.startAnimation()
    }
    return recognizer
  }, [])

  return (
    <View
      {...props}
      gestureRecognizers={[tap, press]}
      isUserInteractionEnabled={!disabled}
      style={{ ...style, opacity: disabled ? 0.55 : 1 }}
    />
  )
}
