import { useState, type FormEvent } from "react";
import { api, describeError } from "../api/client";
import { CATEGORIES, type Category, type PantryItem } from "../api/types";
import { titleCase } from "../lib/format";

type Props = {
  item: PantryItem | null; // null means "add a new item"
  onCancel: () => void;
  onSaved: () => void;
};

export default function ItemForm({ item, onCancel, onSaved }: Props) {
  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState<Category>(item?.category ?? "OTHER");
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));
  const [unit, setUnit] = useState(item?.unit ?? "pcs");
  const [price, setPrice] = useState(item?.price ? String(Number(item.price)) : "");
  const [expiry, setExpiry] = useState(item?.expiryDate?.slice(0, 10) ?? "");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const qty = Number(quantity);
    if (!name.trim()) return setError("Please enter a name.");
    if (!Number.isFinite(qty) || qty <= 0) return setError("Quantity must be more than 0.");

    const priceNum = price.trim() === "" ? null : Number(price);
    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum < 0)) {
      return setError("Price must be 0 or more, or left empty.");
    }

    const body = {
      name: name.trim(),
      category,
      quantity: qty,
      unit: unit.trim() || "pcs",
      price: priceNum,
      expiryDate: expiry || null,
    };

    setSubmitting(true);
    try {
      if (item) {
        await api(`/pantry/${item.id}`, { method: "PATCH", body });
      } else {
        await api("/pantry", { method: "POST", body });
      }
      onSaved();
    } catch (err) {
      setError(describeError(err));
      setSubmitting(false);
    }
  }

  return (
    <form className="dialog-form" onSubmit={handleSubmit}>
      <h2>{item ? "Edit item" : "Add item"}</h2>

      {error && <div className="error">{error}</div>}

      <div className="field">
        <label htmlFor="item-name">Name</label>
        <input
          id="item-name"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="item-category">Category</label>
        <select
          id="item-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {titleCase(c)}
            </option>
          ))}
        </select>
      </div>

      <div className="row">
        <div className="field">
          <label htmlFor="item-qty">Quantity</label>
          <input
            id="item-qty"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="item-unit">Unit</label>
          <input
            id="item-unit"
            maxLength={20}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          />
        </div>
      </div>

      <div className="row">
        <div className="field">
          <label htmlFor="item-price">Price (optional)</label>
          <input
            id="item-price"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="item-expiry">Expiry date (optional)</label>
          <input
            id="item-expiry"
            type="date"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
          />
        </div>
      </div>

      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-small" disabled={submitting}>
          {submitting ? "Saving…" : item ? "Save changes" : "Add item"}
        </button>
      </div>
    </form>
  );
}