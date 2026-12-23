---
name: knu-native-motion
description: 60-120fps springs, matched geometry, keyframes, and haptics for SwiftUI (iOS 17+) and React Native (Reanimated 3 + Gesture Handler). Use when implementing iOS/Android animations in SwiftUI (iOS 17+) or React Native with Reanimated 3 and Gesture Handler.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Native Motion

Native mobile apps run at 60Hz to 120Hz (ProMotion). Always drive motion from physical springs on the UI thread, pair decisive state changes with restrained haptics, and respect OS Reduce Motion settings.

## 1. Spring vocabulary across SwiftUI and Reanimated 3

Map the same two-spring mental model cleanly to both platforms:

| Feel | Use | SwiftUI (iOS 17+) | React Native (Reanimated 3) |
| --- | --- | --- | --- |
| **Glide** | Sheets, indicators, tab bars, reorders | `.spring(duration: 0.36, bounce: 0.08)` | `withSpring(to, { damping: 32, stiffness: 360, mass: 1 })` |
| **Snappy** | Toggles, presses, quick controls | `.snappy(duration: 0.24, extraBounce: 0.0)` | `withSpring(to, { damping: 28, stiffness: 460, mass: 0.85 })` |
| **Pop** (rare) | Confirm glyph, badge arrival | `.spring(duration: 0.42, bounce: 0.28)` | `withSpring(to, { damping: 16, stiffness: 420, mass: 1 })` |

## 2. SwiftUI (iOS 17+) patterns

- Prefer `.spring(duration:bounce:)` and `.sensoryFeedback(_:trigger:)` over legacy timing curves and manual `UIImpactFeedbackGenerator` boilerplate.
- Use `@Namespace` + `.matchedGeometryEffect(id:in:)` for shared indicators (segmented pills, hero thumbnails) and `.contentTransition(.numericText(countsDown:))` for live counters.
- Guard motion with `@Environment(\.accessibilityReduceMotion) var reduceMotion`: swap spatial transitions for `.opacity` or `nil` animation when enabled.

```swift
struct SegmentedPill: View {
    @Binding var selected: Int
    @Namespace private var ns
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let items: [String]

    var body: some View {
        HStack(spacing: 4) {
            ForEach(items.indices, id: \.self) { i in
                Button {
                    withAnimation(reduceMotion ? nil : .spring(duration: 0.34, bounce: 0.08)) {
                        selected = i
                    }
                } label: {
                    Text(items[i])
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background {
                            if selected == i {
                                Capsule()
                                    .fill(.background)
                                    .matchedGeometryEffect(id: "pill", in: ns)
                            }
                        }
                }
            }
        }
        .sensoryFeedback(.selection, trigger: selected)
    }
}
```

## 3. React Native (Reanimated 3 + Gesture Handler)

- Keep every drag frame on the UI thread inside worklets (`useSharedValue`, `useAnimatedStyle`, `Gesture.Pan()`). Never bridge `onUpdate` back to JS state on every frame.
- Pass `event.velocityX` / `event.velocityY` straight into `withSpring(target, { velocity, damping: 32, stiffness: 360 })` on `.onEnd` AND handle `.onFinalize` so interrupted gestures never freeze.
- Check `useReducedMotion()` from `react-native-reanimated`: when true, assign `sv.value = target` directly instead of calling `withSpring`.

```tsx
const translateY = useSharedValue(0);
const reduced = useReducedMotion();

const pan = Gesture.Pan()
  .onUpdate((e) => {
    translateY.value = e.translationY < 0
      ? -36 * Math.tanh(-e.translationY / 36) // rubber-band upward
      : e.translationY;
  })
  .onEnd((e) => {
    const dismiss = e.translationY > 90 || (e.translationY > 28 && e.velocityY > 650);
    const target = dismiss ? 420 : 0;
    translateY.value = reduced
      ? target
      : withSpring(target, { velocity: e.velocityY, damping: 32, stiffness: 360 });
  });
```

## 4. Restrained haptics

- `selection` feedback: segmented control change, picker detent, slider tick.
- `impact(.light)` or `impact(.medium)`: snapping a sheet, confirming a swipe threshold.
- `success` / `error` notification: completed payment, verification, or failed submit.
- Never fire haptics on passive scrolling or repeated stream updates.

## Avoid

- Driving React Native gestures with `Animated.Value` without `useNativeDriver: true` or calling React `setState` inside `onUpdate`.
- Using `easeInOut` durations for swipe-released sheets (they drop hand velocity).
- Animating layout properties (`height`, `padding`) per frame when `transform` or Reanimated Layout Animations can handle it on the UI thread.

## Checklist

- [ ] Gestures run 100% on the UI thread and pass release velocity into springs.
- [ ] Both `accessibilityReduceMotion` (SwiftUI) and `useReducedMotion()` (Reanimated) are wired.
- [ ] Haptics fire only at decisive state boundaries, never continuously.
- [ ] Interrupted or cancelled gestures settle cleanly in `.onFinalize` / cancellation paths.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
