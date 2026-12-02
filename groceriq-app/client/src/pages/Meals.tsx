import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, describeError } from "../api/client";
import type { SavedMeal, SuggestResult, Meal } from "../api/types";
import MealCard from "../components/MealCard";

const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

export default function Meals() {
  const navigate = useNavigate();

  // ----- suggestions -----
  const [count, setCount] = useState(3);
  const [mealType, setMealType] = useState("");
  const [maxCost, setMaxCost] = useState("");
  const [result, setResult] = useState<SuggestResult | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [savedIndexes, setSavedIndexes] = useState<Set<number>>(new Set());

  // ----- saved meals -----
  const [saved, setSaved] = useState<SavedMeal[] | null>(null);
  const [savedVersion, setSavedVersion] = useState(0);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [listTitle, setListTitle] = useState("");
  const [building, setBuilding] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api<SavedMeal[]>("/saved-meals")
      .then((data) => {
        if (!cancelled) setSaved(data);
      })
      .catch((err) => {
        if (!cancelled) setSavedError(describeError(err));
      });

    return () => {
      cancelled = true;
    };
  }, [savedVersion]);

  async function handleSuggest(e: FormEvent) {
    e.preventDefault();
    setSuggestError(null);

    const max = maxCost.trim() === "" ? null : Number(maxCost);
    if (max !== null && (!Number.isFinite(max) || max < 0)) {
      setSuggestError("Extra cost limit must be 0 or more, or left empty.");
      return;
    }

    setSuggesting(true);
    try {
      const data = await api<SuggestResult>("/meals/suggest", {
        method: "POST",
        body: {
          count,
          ...(mealType && { mealType }),
          ...(max !== null && { maxExtraCost: max }),
        },
      });
      setResult(data);
      setSavedIndexes(new Set());
    } catch (err) {
      setSuggestError(describeError(err));
    } finally {
      setSuggesting(false);
    }
  }

  async function saveMeal(index: number, meal: Meal) {
    setSuggestError(null);
    try {
      await api("/saved-meals", { method: "POST", body: meal });
      setSavedIndexes((prev) => new Set(prev).add(index));
      setSavedVersion((v) => v + 1);
    } catch (err) {
      setSuggestError(describeError(err));
    }
  }

  async function deleteSaved(id: string, title: string) {
    if (!window.confirm(`Remove "${title}" from your saved meals?`)) return;
    setSavedError(null);
    try {
      await api(`/saved-meals/${id}`, { method: "DELETE" });
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setSavedVersion((v) => v + 1);
    } catch (err) {
      setSavedError(describeError(err));
    }
  }

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function buildList() {
    setSavedError(null);
    setBuilding(true);
    try {
      await api("/shopping-lists/from-meals", {
        method: "POST",
        body: {
          mealIds: [...selected],
          ...(listTitle.trim() && { title: listTitle.trim() }),
        },
      });
      navigate("/app/shopping");
    } catch (err) {
      setSavedError(describeError(err));
      setBuilding(false);
    }
  }

  return (
    <main className="app-main">
      <section className="panel">
        <h2 className="section-title">What should I cook?</h2>
        <p className="muted">
          Suggestions use what is in your pantry (expiring items first), your preferences and
          your budget.
        </p>

        <form className="suggest-form" onSubmit={handleSuggest}>
          <div className="field">
            <label htmlFor="count">How many ideas</label>
            <select id="count" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="mealType">Meal</label>
            <select id="mealType" value={mealType} onChange={(e) => setMealType(e.target.value)}>
              <option value="">Any</option>
              {MEAL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="maxCost">Max extra spend (optional)</label>
            <input
              id="maxCost"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="e.g. 200"
              value={maxCost}
              onChange={(e) => setMaxCost(e.target.value)}
            />
          </div>

          <button className="btn btn-small" type="submit" disabled={suggesting}>
            {suggesting ? "Thinking…" : "Suggest meals"}
          </button>
        </form>

        {suggesting && (
          <p className="muted" role="status">
            Asking the chef. This can take up to a minute when the AI is busy.
          </p>
        )}

        {suggestError && <div className="error">{suggestError}</div>}

        {result && (
          <div aria-busy={suggesting} style={{ opacity: suggesting ? 0.5 : 1 }}>
            {result.filteredOut > 0 && (
              <p className="muted">
                {result.filteredOut} suggestion{result.filteredOut === 1 ? " was" : "s were"}{" "}
                removed because of your allergies or spending limit.
              </p>
            )}
            {result.meals.length === 0 && <p>Nothing matched. Try loosening the filters.</p>}
            <div className="meal-grid">
              {result.meals.map((meal, index) => (
                <MealCard
                  key={`${meal.title}-${index}`}
                  meal={meal}
                  actions={
                    <button
                      className="btn btn-small"
                      disabled={savedIndexes.has(index)}
                      onClick={() => saveMeal(index, meal)}
                    >
                      {savedIndexes.has(index) ? "Saved ✓" : "Save meal"}
                    </button>
                  }
                />
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        <h2 className="section-title">Saved meals</h2>

        {savedError && <div className="error">{savedError}</div>}
        {!saved && !savedError && <p>Loading…</p>}
        {saved && saved.length === 0 && (
          <p className="muted">Nothing saved yet. Save a suggestion to keep it here.</p>
        )}

        {saved && saved.length > 0 && (
          <>
            <div className="meal-grid">
              {saved.map((s) => (
                <MealCard
                  key={s.id}
                  meal={s.content}
                  actions={
                    <>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={selected.has(s.id)}
                          onChange={() => toggleSelected(s.id)}
                        />
                        Add to shopping list
                      </label>
                      <button
                        className="link-btn danger"
                        onClick={() => deleteSaved(s.id, s.title)}
                      >
                        Remove
                      </button>
                    </>
                  }
                />
              ))}
            </div>

            <div className="build-bar">
              <input
                type="text"
                aria-label="Shopping list name"
                placeholder="List name (optional)"
                maxLength={100}
                value={listTitle}
                onChange={(e) => setListTitle(e.target.value)}
              />
              <button
                className="btn btn-small"
                disabled={selected.size === 0 || building}
                onClick={buildList}
              >
                {building
                  ? "Building…"
                  : `Create shopping list (${selected.size} meal${selected.size === 1 ? "" : "s"})`}
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}