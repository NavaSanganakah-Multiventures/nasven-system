'use client';

import { useState, useSyncExternalStore } from 'react';
import { getIstDateInfo } from './seo';

const subscribe = () => () => {};
const getClientYear = () => String(getIstDateInfo().year);
const getServerYear = () => '';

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
