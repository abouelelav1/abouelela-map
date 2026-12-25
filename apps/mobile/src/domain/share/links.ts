/** Public pages of shared things. They open in any browser, show a card in WhatsApp, and lead into the app. */
const SITE = 'https://abouelela-map.vercel.app/s';

export type SharedKind = 'hero' | 'player' | 'post';
export const shareLink = (kind: SharedKind, id: string | number): string => `${SITE}/${kind}/${encodeURIComponent(String(id))}`;
