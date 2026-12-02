import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, describeError } from "../api/client";
import type { ShoppingList } from "../api/types";
import { formatAmount } from "../lib/format";

export default function Shopping() {
  const [lists, setLists] = useState<ShoppingList[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    api<ShoppingList[]>("/shopping-lists")
      .then((data) => {
        if (!cancelled) setLists(data);
      })
      .catch((err) => {
        if (!cancelled) setError(describeError(err));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function setChecked(listId: string, itemId: string, checked: boolean) {
    setLists(
      (prev) =>
        prev &&
        prev.map((l) =>
          l.id === listId
            ? { ...l, items: l.items.map((i) => (i.id === itemId ? { ...i, checked } : i)) }
            : l
        )
    );
  }

  // Optimistic update: tick it right away, undo if the server says no
  async function toggle(listId: string, itemId: string, checked: boolean) {
    setError(null);
    setChecked(listId, itemId, checked);
    try {
      await api(`/shopping-lists/items/${itemId}`, { method: "PATCH", body: { checked } });
    } catch (err) {
      setChecked(listId, itemId, !checked);
      setError(describeError(err));
    }
  }

  async function removeList(list: ShoppingList) {
    if (!window.confirm(`Delete "${list.title}"?`)) return;
    setError(null);
    try {
      await api(`/shopping-lists/${list.id}`, { method: "DELETE" });
      setLists((prev) => prev && prev.filter((l) => l.id !== list.id));
    } catch (err) {
      setError(describeError(err));
    }
  }

  return (
    <main className="app-main">
      <h2 className="section-title">Shopping lists</h2>

      {error && <div className="error">{error}</div>}
      {!lists && !error && <p>Loading…</p>}

      {lists && lists.length === 0 && (
        <div className="empty">
          <p>No shopping lists yet.</p>
          <Link className="btn btn-small" to="/app/meals">
            Find meals to cook
          </Link>
        </div>
      )}

      {lists?.map((list) => {
        const bought = list.items.filter((i) => i.checked).length;
        const remaining = list.items
          .filter((i) => !i.checked)
          .reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);

        return (
          <section className="panel" key={list.id}>
            <div className="list-head">
              <div>
                <h3>{list.title}</h3>
                <p className="muted">
                  {new Date(list.createdAt).toLocaleDateString()} · estimated{" "}
                  {formatAmount(list.estimatedTotal)} · still to buy {formatAmount(remaining)}
                </p>
              </div>
              <button className="link-btn danger" onClick={() => removeList(list)}>
                Delete list
              </button>
            </div>

            <progress
              max={list.items.length}
              value={bought}
              aria-label={`${bought} of ${list.items.length} bought`}
            />
            <p className="muted">
              {bought} of {list.items.length} bought
            </p>

            <ul className="shop-items">
              {list.items.map((item) => (
                <li key={item.id} className={item.checked ? "bought" : ""}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => toggle(list.id, item.id, e.target.checked)}
                    />
                    <span>
                      {item.name}{" "}
                      <span className="muted">
                        · {formatAmount(item.quantity)} {item.unit}
                      </span>
                    </span>
                  </label>
                  {item.estimatedPrice !== null && (
                    <span className="muted">{formatAmount(item.estimatedPrice)}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}