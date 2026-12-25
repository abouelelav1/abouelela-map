import { appRoute } from '@/domain/navigation/appRoute';

/** Turns a link that opened the app (mobapro://...) into one of its screens. Other links are left alone. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return path.startsWith('mobapro:') ? appRoute(path) : path;
}
