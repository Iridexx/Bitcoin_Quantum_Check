import { useEffect, useState } from 'react';

export type Route = 'analyze' | 'guide' | 'methodology' | 'privacy' | 'donate';
const ROUTES: Route[] = ['analyze', 'guide', 'methodology', 'privacy', 'donate'];

/** Hash routing keeps the site fully static (no server rewrites needed) and never puts addresses in URLs. */
function current(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES as string[]).includes(h) ? (h as Route) : 'analyze';
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(current);
  useEffect(() => {
    const on = () => {
      setRoute(current());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const href = (r: Route) => `#/${r === 'analyze' ? '' : r}`;
