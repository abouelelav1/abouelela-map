import { Image, type ImageContentPosition } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { VideoView, setVideoCacheSizeAsync, useVideoPlayer } from 'expo-video';
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { TRIAL_VIDEO, liveKind } from '@/domain/cosmetics/live';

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
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const shown = useSharedValue(0);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  const onReady = useCallback(() => {
    setState('ready');
    shown.value = withTiming(1, { duration: 260 });
  }, [shown]);
  const onFail = useCallback(() => setState('failed'), []);
  const video = typeof videoUrl === 'string' && (liveKind(videoUrl) === 'video' || videoUrl.startsWith(TRIAL_VIDEO));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {state === 'ready' ? null : <View style={styles.poster}>{posterImage}</View>}
      {state === 'failed' ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, fade]}>
          {video ? <VideoLoop url={videoUrl.replace(TRIAL_VIDEO, '')} onReady={onReady} onFail={onFail} /> : <PictureLoop source={videoUrl} ready={state === 'ready'} contentPosition={contentPosition} onReady={onReady} onFail={onFail} />}
          <LinearGradient colors={[EDGE, CLEAR]} style={[styles.edge, { top: 0, left: 0, right: 0, height: '16%' }]} />
          <LinearGradient colors={[CLEAR, EDGE]} style={[styles.edge, { bottom: 0, left: 0, right: 0, height: '24%' }]} />
          <LinearGradient colors={[EDGE, CLEAR]} {...ACROSS} style={[styles.edge, { left: 0, top: 0, bottom: 0, width: '20%' }]} />
          <LinearGradient colors={[CLEAR, EDGE]} {...ACROSS} style={[styles.edge, { right: 0, top: 0, bottom: 0, width: '20%' }]} />
        </Animated.View>
      )}
    </View>
  );
}

interface LoopState {
  onReady: () => void;
  onFail: () => void;
}

function PictureLoop({ source, ready, contentPosition, onReady, onFail }: LoopState & { source: string | number; ready: boolean; contentPosition: ImageContentPosition }) {
  const ref = useRef<Image>(null);
  const playing = useMotionAllowed();
  useEffect(() => {
    if (ready) void (playing ? ref.current?.startAnimating() : ref.current?.stopAnimating())?.catch(() => undefined);
  }, [playing, ready]);
  return (
    <Image
      ref={ref}
      source={typeof source === 'string' ? { uri: source } : source}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      contentPosition={contentPosition}
      cachePolicy="disk"
      autoplay={playing}
      onLoad={onReady}
      onError={onFail}
      accessible={false}
    />
  );
}

/** Kept small: these are loops of a few seconds, not films. */
const CACHE_BYTES = 200 * 1024 * 1024;
let cacheSized = false;

function VideoLoop({ url, onReady, onFail }: LoopState & { url: string }) {
  const playing = useMotionAllowed();
  const player = useVideoPlayer({ uri: url, useCaching: url.startsWith('https://') }, (p) => {
    p.loop = true;
    p.muted = true;
    // Music the player listens to keeps playing.
    p.audioMixingMode = 'mixWithOthers';
  });
  useEffect(() => {
    if (cacheSized || Platform.OS === 'web') return;
    cacheSized = true;
    // Refused while a player exists; the default size is then used until the next start.
    void setVideoCacheSizeAsync(CACHE_BYTES).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);
  useEffect(() => {
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') onFail();
    });
    // A stage that was hidden when its first frame came gets no second "first frame"; playing is proof enough.
    const started = player.addListener('playingChange', ({ isPlaying }) => {
      if (isPlaying) onReady();
    });
    return () => {
      sub.remove();
      started.remove();
    };
  }, [onFail, onReady, player]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType="textureView" onFirstFrameRender={onReady} />;
}

const styles = StyleSheet.create({
  poster: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  edge: { position: 'absolute' },
});
