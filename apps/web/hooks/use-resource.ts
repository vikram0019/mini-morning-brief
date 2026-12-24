'use client';

import { useCallback, useEffect, useState } from 'react';

interface Resource<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/** Loads data on mount and whenever `load` changes; late responses from old requests are dropped. */
export function useResource<T>(load: () => Promise<T>): Resource<T> {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let stale = false;
    setState((previous) => ({ ...previous, error: null, loading: true }));
    load().then(
      (data) => !stale && setState({ data, error: null, loading: false }),
      (error: Error) => !stale && setState({ data: null, error: error.message, loading: false }),
    );
    return () => {
      stale = true;
    };
  }, [load, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  return { ...state, reload };
}
