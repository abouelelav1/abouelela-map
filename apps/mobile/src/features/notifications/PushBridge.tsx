import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { routeFromPushData, shouldRegisterPush } from '@/domain/notifications/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { queryClient } from '@/lib/queryClient';
import { setCrashUser } from '@/lib/sentry';
import { configureForegroundNotifications, isPhysicalDevice, registerForPush } from '@/services/notifications/pushRegistration';

configureForegroundNotifications();

/**
 * Invisible root helper: tags crash reports with the account id, registers the device for push after sign-in (once per account),
 * refreshes the inbox when a push arrives, and opens the push's in-app route when tapped.
 */
export function PushBridge() {
  const { userId } = useAuthSession();
  const { locale } = useLocale();
  const registeredFor = useRef<string | null>(null);

  useEffect(() => {
    setCrashUser(userId);
    if (!userId) registeredFor.current = null;
    if (!shouldRegisterPush({ isDevice: isPhysicalDevice(), userId, registeredFor: registeredFor.current })) return;
    registeredFor.current = userId;
    void registerForPush(locale === 'ar' ? 'ar' : 'en');
  }, [userId, locale]);

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const route = routeFromPushData(response?.notification.request.content.data);
      if (route) router.push(route as Href);
    };
    // Cold start from a tapped push.
    void Notifications.getLastNotificationResponseAsync().then(open).catch(() => undefined);
    const tap = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    return () => {
      tap.remove();
      received.remove();
    };
  }, []);

  return null;
}
