import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, describeError } from "../api/client";
import type { InsightsData } from "../api/types";
import { formatAmount, monthLabel, titleCase } from "../lib/format";

const GREEN = "#0f5a48";
const YELLOW = "#ffc84a";

export default function Insights() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    api<InsightsData>("/insights")
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => {
        if (!cancelled) setError(describeError(err));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <main className="app-main">
        <div className="error">{error}</div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="app-main">
        <p>Loading insights…</p>
      </main>
    );
  }

  const { budget, spent, remaining, waste, pantry } = data;
  const monthly = data.monthly.map((m) => ({
    name: monthLabel(m.month),
    Spent: m.spent,
    Budget: m.budget ?? 0,
  }));
  const categories = data.byCategory.map((c) => ({
    name: titleCase(c.category),
    Spent: c.amount,
  }));
  const wasteTotal = waste.used + waste.wasted;

  return (
    <main className="app-main">
      <h2 className="section-title">Insights</h2>
      <p className="muted">
        Spending is based on the prices saved with your items, so it&apos;s an estimate.
      </p>

      <div className="stats">
        <div className="stat">
          <span className="stat-label">Spent this month</span>
          <strong>{formatAmount(spent)}</strong>
          {budget !== null && <span className="muted">of {formatAmount(budget)} budget</span>}
        </div>

        <div className="stat">
          <span className="stat-label">Budget left</span>
          <strong className={remaining !== null && remaining < 0 ? "over" : ""}>
            {remaining === null ? "–" : formatAmount(remaining)}
          </strong>
          {remaining === null && <span className="muted">No budget set for this month</span>}
          {remaining !== null && remaining < 0 && <span className="over">Over budget</span>}
        </div>

        <div className="stat">
          <span className="stat-label">In your pantry</span>
          <strong>{pantry.active}</strong>
          <span className="muted">{pantry.expiringSoon} need attention</span>
        </div>

        <div className="stat">
          <span className="stat-label">Food waste (30 days)</span>
          <strong>{waste.rate === null ? "–" : `${waste.rate}%`}</strong>
          <span className="muted">
            {wasteTotal === 0
              ? "Mark items Used or Wasted"
              : `${waste.wasted} of ${wasteTotal} items thrown away`}
          </span>
        </div>
      </div>

      {budget !== null && (
        <progress
          className="budget-bar"
          max={budget}
          value={Math.min(spent, budget)}
          aria-label={`${formatAmount(spent)} spent of ${formatAmount(budget)}`}
        />
      )}

      <section className="panel">
        <h3 className="section-title">Spending by month</h3>
        <div className="chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="Spent" fill={GREEN} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Budget" fill={YELLOW} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details>
          <summary>View as table</summary>
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Spent</th>
                <th>Budget</th>
              </tr>
            </thead>
            <tbody>
              {data.monthly.map((m) => (
                <tr key={m.month}>
                  <td>{m.month}</td>
                  <td>{formatAmount(m.spent)}</td>
                  <td>{m.budget === null ? "–" : formatAmount(m.budget)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="panel">
        <h3 className="section-title">This month by category</h3>
        {categories.length === 0 ? (
          <p className="muted">
            Nothing yet. Add items with a price, or add bought items from a shopping list.
          </p>
        ) : (
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis type="category" dataKey="name" width={90} />
                <Tooltip />
                <Bar dataKey="Spent" fill={GREEN} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="panel">
        <h3 className="section-title">Waste check</h3>
        {wasteTotal === 0 ? (
          <p className="muted">
            Nothing recorded yet. On the Pantry page, press <strong>Used</strong> when you finish
            something, or <strong>Wasted</strong> when you throw it away. We&apos;ll show how much
            food and money you save.
          </p>
        ) : (
          <p>
            In the last 30 days you used <strong>{waste.used}</strong> item
            {waste.used === 1 ? "" : "s"} (about {formatAmount(waste.usedValue)}) and threw away{" "}
            <strong>{waste.wasted}</strong> (about {formatAmount(waste.wastedValue)}).
          </p>
        )}
      </section>
    </main>
  );
}