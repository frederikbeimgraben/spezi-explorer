import type { LoadState } from '@stupa-makers/ui-kit';
import type { DataService } from './data.service';

/**
 * The state of a page before its data: loading, or the state of a failed load
 * (spec 000005, 000008, 000034, 000108, 000109, 000110, 000125).
 */
export function sourceState<T>(data: DataService, t: (key: string) => string): LoadState<T> | null {
  if (data.place() === null) return { state: 'empty', heading: t('chooseRepo'), icon: 'search' };
  const failure = data.failure();
  if (failure === null) return data.catalog() ? null : { state: 'loading' };
  switch (failure.state) {
    case 'no-project':
      return { state: 'empty', heading: t('noProject'), icon: 'package' };
    case 'host-not-supported':
      return { state: 'empty', heading: t('hostNotSupported'), icon: 'alert' };
    case 'no-access':
      return { state: 'empty', heading: t('noAccess'), icon: 'lock' };
    case 'not-found':
      return { state: 'empty', heading: t('notFound'), icon: 'searchOff' };
    case 'too-large':
      return { state: 'error', message: t('tooLarge'), retry: () => data.reload() };
    case 'login':
      return { state: 'error', message: t('loginNeeded'), retry: () => data.reload() };
    case 'rate-limit':
      return { state: 'error', message: t('rateLimit'), retry: () => data.reload() };
    case 'network':
      return { state: 'error', message: t('network'), retry: () => data.reload() };
    default:
      return { state: 'error', message: t('loadFailed'), retry: () => data.reload() };
  }
}
