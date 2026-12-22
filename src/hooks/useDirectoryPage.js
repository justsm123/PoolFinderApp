import { useMemo, useState } from 'react';

export function useDirectoryPage(results, size = 24) {
  const [selection, setSelection] = useState(null);
  const page = selection?.results === results ? selection.page : 0;
  const pageCount = Math.ceil(results.length / size);
  const change = (next) => setSelection({ results, page: next });
  const items = useMemo(
    () => results.slice(page * size, (page + 1) * size),
    [results, page, size],
  );
  return { items, page, pageCount, change };
}
