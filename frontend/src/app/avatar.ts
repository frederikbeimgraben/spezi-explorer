import type { UiKitAvatarSource } from '@stupa-makers/ui-kit';

/**
 * The avatar of the logged-in user: the principal is the avatar URL of GitHub, and the image
 * comes from `avatars.githubusercontent.com` (spec 000040, 000106).
 */
export const GITHUB_AVATARS: UiKitAvatarSource = {
  url(principal, px) {
    if (!principal?.startsWith('https://avatars.githubusercontent.com/')) return null;
    const url = new URL(principal);
    url.searchParams.set('s', String(Math.round(px * 2)));
    return url.toString();
  },
  markFailed: () => undefined,
};
