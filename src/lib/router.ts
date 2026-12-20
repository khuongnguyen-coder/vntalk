import { useSyncExternalStore } from 'react';

/** Hash-based routing (#/path?query) so the app works on static hosting such as GitHub Pages. */

export interface Route {
  path: string;
  params: URLSearchParams;
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const getHash = () => window.location.hash;

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path = '/', query = ''] = raw.split('?');
  return { path: path || '/', params: new URLSearchParams(query) };
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  return parseHash(hash);
}

export function navigate(to: string) {
  window.location.hash = to;
}

export const href = (to: string) => `#${to}`;
