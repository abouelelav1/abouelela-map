import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Platform, type LayoutChangeEvent, type ScrollView } from 'react-native';

import { isRTL } from '@/lib/rtl';

/** Keeps the chosen tab of a sideways strip in the middle of it, also when it is chosen from elsewhere. */
export function useTabInSight<T extends string>(value: T) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef(new Map<T, { x: number; width: number }>());
  const size = useRef({ view: 0, content: 0 });
  const shown = useRef(false);
  const show = useCallback((tab: T) => {
    const at = places.current.get(tab);
    const { view, content } = size.current;
    if (!at || view === 0 || content <= view) return;
    const x = Math.min(content - view, Math.max(0, at.x - (view - at.width) / 2));
    // Browsers count a right-to-left scroll from the right, below zero. The first time there is nothing to move from.
    scroller.current?.scrollTo({ x: Platform.OS === 'web' && isRTL() ? x - (content - view) : x, animated: shown.current });
    shown.current = true;
  }, []);
  useEffect(() => {
    show(value);
  }, [show, value]);
  return {
    strip: {
      ref: scroller,
      onLayout: (e: LayoutChangeEvent) => {
        size.current.view = e.nativeEvent.layout.width;
        show(value);
      },
      onContentSizeChange: (width: number) => {
        size.current.content = width;
        show(value);
      },
    },
    place: (tab: T) => (e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      places.current.set(tab, { x, width });
      if (tab === value) show(value);
    },
  };
}
