export function DirectoryPages({ page, pageCount, change }) {
  if (pageCount < 2) return null;
  return (
    <nav className="directory-pages" aria-label="Result pages">
      <button type="button" disabled={!page} onClick={() => change(page - 1)}>
        Previous
      </button>
      <label>
        Page{' '}
        <select
          aria-label="Page number"
          value={page}
          onChange={(e) => change(Number(e.target.value))}
        >
          {Array.from({ length: pageCount }, (_, i) => (
            <option key={i} value={i}>
              {i + 1}
            </option>
          ))}
        </select>{' '}
        of {pageCount}
      </label>
      <button
        type="button"
        disabled={page === pageCount - 1}
        onClick={() => change(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
