import { useRef, type ComponentRef } from 'react';
import { Platform, ScrollView, TextInput, type LayoutChangeEvent, type ScrollViewProps } from 'react-native';

export function FormScroll({ onLayout, ...props }: ScrollViewProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const height = useRef(0);
  const offset = useRef(0);

  function onResize(event: LayoutChangeEvent) {
    onLayout?.(event);
    const nextHeight = event.nativeEvent.layout.height;
    const shrank = nextHeight < height.current;
    height.current = nextHeight;
    if (Platform.OS !== 'android' || !shrank) return;

    // Android scrolls on focus, which can happen before the keyboard resizes the viewport.
    const view = scroll.current;
    const input = TextInput.State.currentlyFocusedInput();
    const content = view?.getInnerViewRef();
    if (!view || !input || !content) return;
    input.measureLayout(content, (_x, y, _width, inputHeight) => {
      if (TextInput.State.currentlyFocusedInput() !== input || height.current !== nextHeight) return;
      const bottom = y + inputHeight + 12;
      if (bottom > offset.current + nextHeight) {
        view.scrollTo({ y: Math.max(0, Math.min(y, bottom - nextHeight)), animated: false });
      }
    });
  }

  return <ScrollView {...props} ref={scroll} onLayout={onResize}
    onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }}
    scrollEventThrottle={16} keyboardShouldPersistTaps="handled"
    keyboardDismissMode={Platform.OS === 'android' ? 'none' : 'on-drag'} />;
}
