import type { ReactNode } from "react";
import type { Meal } from "../api/types";
import { formatAmount, titleCase } from "../lib/format";

type Props = { meal: Meal; actions?: ReactNode };

export default function MealCard({ meal, actions }: Props) {
  const extra =
    meal.extraCost ?? meal.missingIngredients.reduce((sum, i) => sum + i.estimatedPrice, 0);

  return (
    <article className="meal">
      <header>
        <h3>{meal.title}</h3>
        <div className="meal-tags">
          <span className="tag">{titleCase(meal.cuisine)}</span>
          <span className="tag">{meal.prepMinutes} min</span>
          <span className="tag">Serves {meal.servings}</span>
        </div>
      </header>

      <p className="meal-desc">{meal.description}</p>

      <div className="meal-cols">
        <div>
          <h4>From your pantry</h4>
          <ul>
            {meal.usesFromPantry.map((i, idx) => (
              <li key={`${i.name}-${idx}`}>
                {i.name} <span className="muted">· {i.quantity}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4>To buy · {formatAmount(extra)}</h4>
          {meal.missingIngredients.length === 0 ? (
            <p className="muted">Nothing extra needed</p>
          ) : (
            <ul>
              {meal.missingIngredients.map((i, idx) => (
                <li key={`${i.name}-${idx}`}>
                  {i.name} <span className="muted">· {i.quantity}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <details>
        <summary>Steps</summary>
        <ol>
          {meal.steps.map((s, idx) => (
            <li key={idx}>{s}</li>
          ))}
        </ol>
      </details>

      {actions && <div className="meal-actions">{actions}</div>}
    </article>
  );
}