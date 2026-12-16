import { ChevronLeft, ChevronRight } from "lucide-react";

function PaginationBar({ page, totalPages, total, limit, onPageChange, onLimitChange }) {
  if (total === 0) return null;

  const pageNumbers = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let p = start; p <= end; p += 1) {
    pageNumbers.push(p);
  }

  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span>
          Page <strong className="text-slate-900">{page}</strong> of{" "}
          <strong className="text-slate-900">{totalPages}</strong> ({total}{" "}
          car{total === 1 ? "" : "s"})
        </span>
        <span className="text-slate-300">|</span>
        <label htmlFor="per-page-select" className="inline-flex items-center gap-1.5">
          <span>Per page:</span>
          <select
            id="per-page-select"
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
          >
            {[6, 9, 12, 18].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-600 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft size={14} />
            <span>Prev</span>
          </button>

          {start > 1 && (
            <>
              <button
                type="button"
                onClick={() => onPageChange(1)}
                className="h-8 w-8 cursor-pointer rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-blue-600"
              >
                1
              </button>
              {start > 2 && <span className="px-1 text-xs text-slate-400">…</span>}
            </>
          )}

          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange(num)}
              className={`h-8 w-8 cursor-pointer rounded-xl border text-xs font-semibold transition ${
                num === page
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-600"
              }`}
            >
              {num}
            </button>
          ))}

          {end < totalPages && (
            <>
              {end < totalPages - 1 && (
                <span className="px-1 text-xs text-slate-400">…</span>
              )}
              <button
                type="button"
                onClick={() => onPageChange(totalPages)}
                className="h-8 w-8 cursor-pointer rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-blue-600"
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-600 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>Next</span>
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default PaginationBar;
