import { useSearchParams } from 'react-router';

/** Filters live in the URL, so they survive a reload, the back button and a shared link. */
export function useSearchState<K extends string>(...keys: K[]) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ''])) as Record<
    K,
    string
  >;
  const set = (key: K, value: string) =>
    setParams(
      (previous) => {
        if (value) previous.set(key, value);
        else previous.delete(key);
        return previous;
      },
      { replace: true, preventScrollReset: true },
    );
  return { values, set, clear: () => setParams({}, { replace: true }) };
}

export const matches = (query: string, ...texts: string[]) =>
  texts.join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
