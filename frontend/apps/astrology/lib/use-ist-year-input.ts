'use client';

import { useState, useSyncExternalStore } from 'react';
import { getIstDateInfo } from './seo';

const getClientYear = () => String(getIstDateInfo().year);
const getServerYear = () => '';

// Recheck at IST New Year, or sooner if a suspended tab regains focus.
// Limit the timer to one day to avoid the browser's maximum delay.
function subscribe(notify: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  let previousYear = getClientYear();
  function refresh() {
    clearTimeout(timer);
    const year = getClientYear();
    if (year !== previousYear) {
      previousYear = year;
      notify();
    }
    const boundary = Date.UTC(Number(year) + 1, 0, 1) - 5.5 * 60 * 60 * 1000;
    timer = setTimeout(refresh, Math.max(1, Math.min(boundary - Date.now(), 86_400_000)));
  }
  refresh();
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}

// Static HTML must not bake in a build-time year. Hydrate with the current
// Indian civil year, but preserve the user's own selection, including blank.
export function useIstYearInput() {
  const current = useSyncExternalStore(subscribe, getClientYear, getServerYear);
  const [edited, setEdited] = useState<string | null>(null);
  const value = edited ?? current;
  const year = Number(value);
  const valid = value.trim() !== '' && Number.isInteger(year) && year > 0;
  return { value, year, valid, setValue: setEdited };
}
