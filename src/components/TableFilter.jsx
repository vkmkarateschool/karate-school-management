import { Search, X } from 'lucide-react'

export default function TableFilter({
  search = '',
  onSearch,
  placeholder = 'Search...',
  children,
  resultCount,
  totalCount
}) {
  return (
    <div className="flex flex-wrap items-end gap-3 border-b px-5 py-4">
      {onSearch && (
        <label className="label min-w-56 flex-1">
          Search
          <span className="relative mt-1 block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
            <input
              className="input pl-9 pr-9"
              type="search"
              value={search}
              onChange={event => onSearch(event.target.value)}
              placeholder={placeholder}
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-crimson"
                aria-label="Clear search"
              >
                <X size={15}/>
              </button>
            )}
          </span>
        </label>
      )}
      {children}
      {Number.isFinite(resultCount) && Number.isFinite(totalCount) && (
        <p className="ml-auto text-xs font-medium text-slate-500">
          Showing {resultCount} of {totalCount}
        </p>
      )}
    </div>
  )
}
