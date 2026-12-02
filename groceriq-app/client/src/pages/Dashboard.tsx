import { useState } from "react";
import { api, describeError } from "../api/client";
import { CATEGORIES, type Category, type PantryItem } from "../api/types";
import { useDebounce } from "../hooks/useDebounce";
import { usePantry, useExpiring, type SortKey } from "../hooks/usePantry";
import ExpiryBadge from "../components/ExpiryBadge";
import ItemDialog from "../components/ItemDialog";
import { titleCase } from "../lib/format";

// null = dialog closed, { item: null } = adding, { item } = editing
type DialogState = { item: PantryItem | null } | null;

export default function Dashboard() {

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [sort, setSort] = useState<SortKey>("expiry");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search.trim(), 300);

  const { data, error, loading, version, reload } = usePantry({
    search: debouncedSearch,
    category,
    sort,
    page,
  });
  const attention = useExpiring(version);

  const items = data?.items ?? [];
  const hasFilters = debouncedSearch !== "" || category !== "";

  async function remove(item: PantryItem) {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    setActionError(null);
    try {
      await api(`/pantry/${item.id}`, { method: "DELETE" });
      // If we just removed the last item on this page, step back one page
      if (items.length === 1 && page > 1) setPage((p) => p - 1);
      else reload();
    } catch (err) {
      setActionError(describeError(err));
    }
  }


    async function consume(item: PantryItem, outcome: "USED" | "WASTED") {
    setActionError(null);
    try {
      await api(`/pantry/${item.id}/consume`, { method: "POST", body: { outcome } });
      if (items.length === 1 && page > 1) setPage((p) => p - 1);
      else reload();
    } catch (err) {
      setActionError(describeError(err));
    }
  }

  function handleSaved() {
    setDialog(null);
    reload();
  }

  return (
    <>


      <main className="app-main">
        {attention.length > 0 && (
          <div className="banner" role="status">
            <strong>
              {attention.length} item{attention.length === 1 ? " needs" : "s need"} attention:
            </strong>{" "}
            {attention
              .slice(0, 3)
              .map((i) => i.name)
              .join(", ")}
            {attention.length > 3 && ` and ${attention.length - 3} more`}
          </div>
        )}

        <div className="toolbar">
          <div className="toolbar-filters">
            <label className="sr-only" htmlFor="search">
              Search items
            </label>
            <input
              id="search"
              type="search"
              placeholder="Search your pantry…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />

            <label className="sr-only" htmlFor="category">
              Filter by category
            </label>
            <select
              id="category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as Category | "");
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {titleCase(c)}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="sort">
              Sort items
            </label>
            <select
              id="sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortKey);
                setPage(1);
              }}
            >
              <option value="expiry">Expiring first</option>
              <option value="newest">Newest</option>
              <option value="name">A–Z</option>
            </select>
          </div>

          <button className="btn btn-small" onClick={() => setDialog({ item: null })}>
            + Add item
          </button>
        </div>

        {(error || actionError) && <div className="error">{actionError ?? error}</div>}

        {data && items.length === 0 && (
          <div className="empty">
            {hasFilters ? (
              <p>No items match your search.</p>
            ) : (
              <>
                <p>Your pantry is empty.</p>
                <button className="btn btn-small" onClick={() => setDialog({ item: null })}>
                  Add your first item
                </button>
              </>
            )}
          </div>
        )}

        {!data && loading && <p>Loading your pantry…</p>}

        {items.length > 0 && (
          <ul className="items" aria-busy={loading} style={{ opacity: loading ? 0.6 : 1 }}>
            {items.map((item) => (
              <li key={item.id} className={`item item-${item.status}`}>
                <div className="item-main">
                  <h3>{item.name}</h3>
                  <p className="item-meta">
                    {item.quantity} {item.unit} · {titleCase(item.category)}
                    {item.price !== null && ` · ${Number(item.price)}`}
                  </p>
                </div>
                <ExpiryBadge status={item.status} daysLeft={item.daysLeft} />
                <div className="item-actions">
                  <button
                    className="link-btn"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => setDialog({ item })}
                  >
                    Edit
                  </button>
                  <button
                    className="link-btn danger"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => remove(item)}
                  >

                                      <button
                    className="link-btn"
                    aria-label={`Mark ${item.name} as used`}
                    onClick={() => consume(item, "USED")}
                  >
                    Used
                  </button>
                  <button
                    className="link-btn"
                    aria-label={`Mark ${item.name} as wasted`}
                    onClick={() => consume(item, "WASTED")}
                  >
                    Wasted
                  </button>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <nav className="pagination" aria-label="Pagination">
            <button
              className="btn btn-ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <span>
              Page {data.page} of {data.totalPages}
            </span>
            <button
              className="btn btn-ghost"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </main>

      <ItemDialog
        open={dialog !== null}
        item={dialog?.item ?? null}
        onClose={() => setDialog(null)}
        onSaved={handleSaved}
      />
    </>
  );
}