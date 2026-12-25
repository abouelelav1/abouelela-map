import type { CommunityPost } from '@abouelela/shared';
import { useEffect, useRef, useState } from 'react';

import { useAuthSession } from '@/hooks/useAuthSession';
import { trackPosts } from '@/services/community/communityService';
import { isSample } from '@/services/community/samples';

/** Reports posts a signed-in player really looked at; each post once per visit, in small groups. */
export function useViewTracking() {
  const { userId } = useAuthSession();
  const user = useRef(userId);
  const seen = useRef(new Set<string>());
  const waiting = useRef<string[]>([]);
  useEffect(() => {
    user.current = userId;
    seen.current.clear();
  }, [userId]);

  const [api] = useState(() => {
    const flush = () => {
      const ids = waiting.current.splice(0, 50);
      if (ids.length && user.current) void trackPosts(ids, 'view').catch(() => undefined);
    };
    const see = (posts: readonly CommunityPost[]) => {
      if (!user.current) return;
      for (const p of posts) {
        if (p.mine || isSample(p.id) || seen.current.has(p.id)) continue;
        seen.current.add(p.id);
        waiting.current.push(p.id);
      }
    };
    return { flush, see };
  });
  useEffect(() => {
    const timer = setInterval(api.flush, 5000);
    return () => {
      clearInterval(timer);
      api.flush();
    };
  }, [api]);
  return api.see;
}
