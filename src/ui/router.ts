import { useEffect, useState } from 'react';

function parse(): string[] {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h.split('?')[0]!.split('/').filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
}

export function useRoute(): string[] {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => setR(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}

export function go(path: string, replace = false) {
  const url = '#/' + path.replace(/^\//, '');
  if (replace) window.location.replace(url);
  else window.location.hash = url;
}

export function href(path: string) {
  return '#/' + path.replace(/^\//, '');
}
