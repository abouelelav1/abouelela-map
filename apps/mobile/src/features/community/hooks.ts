import type { CommunityPost, LiveStream, PostKind, YouTubeGuide } from '@abouelela/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useMemo } from 'react';

import { sortGuides } from '@/domain/community/rules';
import { useLatestPatch } from '@/features/hero/officialHooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { isSupabaseConfigured } from '@/lib/supabase';
import * as api from '@/services/community/communityService';
import { isSample, sampleGuides, samplePosts, samplesAllowed, sampleStreams } from '@/services/community/samples';

const online = isSupabaseConfigured();
export const communityKeys = {
  feed: (userId: string | null) => ['community', 'feed', userId] as const,
  post: (id: string, userId: string | null) => ['community', 'post', id, userId] as const,
  comments: (id: string, userId: string | null) => ['community', 'comments', id, userId] as const,
  mine: (userId: string | null) => ['community', 'mine', userId] as const,
  streams: ['community', 'streams'] as const,
  guides: ['community', 'guides'] as const,
};

/** Real content, or the labelled samples while the server has none (never in the store version). */
function withSamples<T>(data: T[] | undefined, samples: T[]): { items: T[]; sample: boolean } {
  const sample = samplesAllowed && (data !== undefined || !online) && !data?.length;
  return { items: sample ? samples : (data ?? []), sample };
}

export function useCommunityFeed() {
  const { userId } = useAuthSession();
  const query = useInfiniteQuery({
    queryKey: communityKeys.feed(userId ?? null),
    queryFn: ({ pageParam }) => api.fetchFeed(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.length < api.FEED_PAGE ? undefined : last.at(-1)?.publishedAt),
    enabled: online,
    staleTime: 60_000,
  });
  const posts = useMemo(() => {
    if (!query.data) return undefined;
    const seen = new Set<string>();
    return query.data.pages.flat().filter((p) => !seen.has(p.id) && Boolean(seen.add(p.id)));
  }, [query.data]);
  return { query, ...withSamples(posts, samplePosts) };
}

export function useCommunityPost(id: string | undefined) {
  const { userId } = useAuthSession();
  const sample = samplesAllowed && id ? samplePosts.find((p) => p.id === id) : undefined;
  return useQuery({
    queryKey: communityKeys.post(id ?? '', userId ?? null),
    queryFn: () => sample ?? api.fetchPost(id!),
    enabled: Boolean(id) && (online || Boolean(sample)),
  });
}

export function useLiveStreams() {
  const query = useQuery({ queryKey: communityKeys.streams, queryFn: api.fetchStreams, enabled: online, staleTime: 30_000, refetchInterval: 60_000 });
  return { query, ...withSamples<LiveStream>(query.data, sampleStreams) };
}

export function useYoutubeGuides() {
  const query = useQuery({ queryKey: communityKeys.guides, queryFn: api.fetchGuides, enabled: online, staleTime: 10 * 60_000 });
  const patch = useLatestPatch().data?.version ?? null;
  const { items, sample } = withSamples<YouTubeGuide>(query.data, sampleGuides);
  const guides = useMemo(() => sortGuides(items, patch), [items, patch]);
  return { query, items: guides, sample, patch };
}

type Feed = InfiniteData<CommunityPost[], string | null>;

/** Like at once on screen; put back when the server refuses. */
export function useToggleLike() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const feedKey = communityKeys.feed(userId ?? null);
  const patch = (id: string, change: (p: CommunityPost) => CommunityPost) => {
    qc.setQueryData<Feed>(feedKey, (d) => d && { ...d, pages: d.pages.map((page) => page.map((p) => (p.id === id ? change(p) : p))) });
    qc.setQueryData<CommunityPost | null>(communityKeys.post(id, userId ?? null), (p) => (p ? change(p) : p));
  };
  return useMutation({
    mutationFn: (v: { id: string; like: boolean }) => api.setLike(v.id, v.like),
    onMutate: (v) => patch(v.id, (p) => (p.liked === v.like ? p : { ...p, liked: v.like, likes: Math.max(0, p.likes + (v.like ? 1 : -1)) })),
    onSuccess: (likes, v) => patch(v.id, (p) => ({ ...p, likes })),
    onError: (_e, v) => patch(v.id, (p) => (p.liked === v.like ? { ...p, liked: !v.like, likes: Math.max(0, p.likes + (v.like ? -1 : 1)) } : p)),
  });
}

export function useComments(postId: string) {
  const { userId } = useAuthSession();
  return useInfiniteQuery({
    queryKey: communityKeys.comments(postId, userId ?? null),
    queryFn: ({ pageParam }) => api.fetchComments(postId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.length < api.COMMENTS_PAGE ? undefined : last.at(-1)?.createdAt),
    enabled: online && Boolean(postId) && !isSample(postId),
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['community'] });
}
export function useAddComment(postId: string) {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (body: string) => api.addComment(postId, body), onSuccess: refresh });
}
export function useDeleteComment() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: api.deleteComment, onSuccess: refresh });
}
export function useMyPosts() {
  const { userId } = useAuthSession();
  return useQuery({ queryKey: communityKeys.mine(userId ?? null), queryFn: () => api.fetchMyPosts(userId!), enabled: online && Boolean(userId) });
}
export function useDeletePost() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: api.deletePost, onSuccess: refresh });
}
export function useSubmitPost() {
  const { userId } = useAuthSession();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: { kind: PostKind; body: string; image: api.PickedImage }) => {
      if (!userId) throw new api.CommunityError('signed_out');
      return api.submitPost(userId, input);
    },
    onSuccess: refresh,
  });
}
