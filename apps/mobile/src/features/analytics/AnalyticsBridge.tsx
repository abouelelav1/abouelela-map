import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { analytics } from '@/services/analytics';

const FLUSH_EVERY_MS = 30_000;

/**
 * Invisible root helper: logs app opens and screen views (ids masked), and uploads the queue
 * every 30 s while open and whenever the app goes to the background.
 */
export function AnalyticsBridge() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    analytics.track({ name: 'app_open' });
    void analytics.flush();
    const timer = setInterval(() => void analytics.flush(), FLUSH_EVERY_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') analytics.track({ name: 'app_open' });
      else void analytics.flush();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!pathname || pathname === last.current) return;
    last.current = pathname;
    analytics.setScreen(pathname);
    analytics.track({ name: 'screen_view', screen: pathname });
  }, [pathname]);

  return null;
}
