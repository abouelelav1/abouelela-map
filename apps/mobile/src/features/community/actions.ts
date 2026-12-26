import { youtubeWatchUrl, type LiveStream, type YouTubeGuide } from '@abouelela/shared';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import { COMMUNITY_ERRORS } from '@/domain/community/rules';
import { playableStream } from '@/domain/video/embed';
import { showDialog } from '@/lib/dialog';
import { analytics } from '@/services/analytics';
import { CommunityError } from '@/services/community/communityService';
import { isSample } from '@/services/community/samples';

/** Opens the creator's app when it is installed, otherwise the browser. */
export async function openLink(url: string, isAr: boolean): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    showDialog(isAr ? 'الرابط مافتحش' : 'Could not open the link', isAr ? 'اتأكد من النت وجرّب تاني.' : 'Check your connection and try again.');
  }
}

/** Inside the app when it can play there, otherwise on its platform. */
export function openStream(stream: LiveStream, isAr: boolean) {
  analytics.track({ name: 'community_stream_opened', platform: stream.platform, sample: isSample(stream.id) });
  if (!isSample(stream.id) && playableStream(stream.streamUrl)) router.push({ pathname: '/live/[id]', params: { id: stream.id } });
  else void openLink(stream.streamUrl, isAr);
}
export function openGuide(guide: YouTubeGuide, isAr: boolean) {
  analytics.track({ name: 'community_video_opened', hero: guide.heroId, sample: isSample(guide.id) });
  void openLink(youtubeWatchUrl(guide.videoId), isAr);
}

export const errorText = (error: unknown, isAr: boolean) => COMMUNITY_ERRORS[error instanceof CommunityError ? error.code : 'unknown'][isAr ? 'ar' : 'en'];
export const showCommunityError = (error: unknown, isAr: boolean) => showDialog(isAr ? 'متمش' : 'Not done', errorText(error, isAr));
export const showSampleNote = (isAr: boolean) =>
  showDialog(isAr ? 'ده مثال تجريبي' : 'This is a sample', isAr ? 'بيوضح شكل المجتمع، وهيختفي أول ما ينزل محتوى حقيقي.' : 'It shows how the community looks and goes away when real content is published.');
