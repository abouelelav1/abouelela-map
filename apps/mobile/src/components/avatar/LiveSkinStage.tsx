import { Image, type ImageContentPosition } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useMotionAllowed } from './motion';

interface LiveSkinStageProps {
  /** The skin's loop: a link, or a file inside the app. */
  videoUrl: string | number;
  /** The still skin: shown until the loop is ready, and for good when it cannot be loaded. */
  posterImage: ReactNode;
  contentPosition?: ImageContentPosition;
}

const EDGE = 'rgba(9,9,15,1)';
const CLEAR = 'rgba(9,9,15,0)';
const ACROSS = { start: { x: 0, y: 0 }, end: { x: 1, y: 0 } };

/**
 * A moving skin that fills its parent: silent, looping, no buttons, and faded into the app's background on
 * all four sides. The file is kept on the phone after the first download. It stands still while the screen
 * is hidden or the player asked for less motion.
 */
export const LiveSkinStage = memo(function LiveSkinStage({ videoUrl, posterImage, contentPosition = 'top center' }: LiveSkinStageProps) {
  // Keyed by the link, so a new skin starts from its own poster.
  return <Loop key={String(videoUrl)} videoUrl={videoUrl} posterImage={posterImage} contentPosition={contentPosition} />;
});

function Loop({ videoUrl, posterImage, contentPosition }: Required<LiveSkinStageProps>) {
  const ref = useRef<Image>(null);
  const playing = useMotionAllowed();
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const shown = useSharedValue(0);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));

  useEffect(() => {
    if (state !== 'ready') return;
    void (playing ? ref.current?.startAnimating() : ref.current?.stopAnimating())?.catch(() => undefined);
  }, [playing, state]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {state === 'ready' ? null : <View style={styles.poster}>{posterImage}</View>}
      {state === 'failed' ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, fade]}>
          <Image
            ref={ref}
            source={typeof videoUrl === 'string' ? { uri: videoUrl } : videoUrl}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={contentPosition}
            cachePolicy="disk"
            autoplay={playing}
            onLoad={() => {
              setState('ready');
              shown.value = withTiming(1, { duration: 260 });
            }}
            onError={() => setState('failed')}
            accessible={false}
          />
          <LinearGradient colors={[EDGE, CLEAR]} style={[styles.edge, { top: 0, left: 0, right: 0, height: '16%' }]} />
          <LinearGradient colors={[CLEAR, EDGE]} style={[styles.edge, { bottom: 0, left: 0, right: 0, height: '24%' }]} />
          <LinearGradient colors={[EDGE, CLEAR]} {...ACROSS} style={[styles.edge, { left: 0, top: 0, bottom: 0, width: '20%' }]} />
          <LinearGradient colors={[CLEAR, EDGE]} {...ACROSS} style={[styles.edge, { right: 0, top: 0, bottom: 0, width: '20%' }]} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  edge: { position: 'absolute' },
});
