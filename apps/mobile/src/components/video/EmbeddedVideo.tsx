import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { staysInside, type Playable } from '@/domain/video/embed';
import { colors } from '@/theme';

/** YouTube refuses a player that does not say which app shows it. */
const APP_REFERER = 'https://com.mobapro.app';

/** The platform's own player. Nothing is drawn over it, as YouTube asks. */
export function EmbeddedVideo({ video, title, onFail }: { video: Playable; title: string; onFail: () => void }) {
  const [loading, setLoading] = useState(true);
  return (
    <View style={styles.fill} accessibilityLabel={title}>
      <WebView
        source={{ uri: video.uri, headers: { Referer: APP_REFERER } }}
        style={styles.web}
        originWhitelist={['https://*', 'about:*']}
        onShouldStartLoadWithRequest={(r) => staysInside(r.url, video.hosts)}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        thirdPartyCookiesEnabled={false}
        geolocationEnabled={false}
        onLoadEnd={() => setLoading(false)}
        onError={onFail}
        onRenderProcessGone={onFail}
        // Only the page itself: a missing picture inside it is not a failure.
        onHttpError={(e) => {
          if (e.nativeEvent.statusCode >= 400 && e.nativeEvent.url.split('?')[0] === video.uri.split('?')[0]) onFail();
        }}
      />
      {loading ? <ActivityIndicator style={StyleSheet.absoluteFill} color={colors.goldHighlight} pointerEvents="none" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  web: { flex: 1, backgroundColor: '#000' },
});
