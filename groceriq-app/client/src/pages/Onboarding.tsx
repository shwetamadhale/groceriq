import { useState, type FormEvent, type KeyboardEvent } from "react";
import { api, describeError } from "../api/client";
import { useAuth } from "../auth/useAuth";
import ChipSelect from "../components/ChipSelect";
import HeatRating from "../components/HeatRating";
import { CUISINES, DIETS, COMMON_ALLERGIES } from "./onboardingOptions";

export default function Onboarding() {
  const { user, refresh } = useAuth();

  const [cuisines, setCuisines] = useState<string[]>([]);
  const [diets, setDiets] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [customAllergy, setCustomAllergy] = useState("");
  const [spice, setSpice] = useState(3);
  const [household, setHousehold] = useState(1);
  const [budget, setBudget] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Common allergies plus any custom ones the user added
  const allergyOptions = [...new Set([...COMMON_ALLERGIES, ...allergies])];

  function addCustomAllergy() {
    const value = customAllergy.trim().toLowerCase();
    if (value && !allergies.includes(value)) {
      setAllergies([...allergies, value]);
    }
    setCustomAllergy("");
  }

  function onAllergyKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault(); // Enter should add the allergy, not submit the whole form
      addCustomAllergy();
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const amount = budget.trim() === "" ? null : Number(budget);
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) {
      setError("Budget must be a positive number, or leave it empty.");
      return;
    }

    setSubmitting(true);
    try {
      // Budget first and the "onboarding done" flag last, so a failure halfway
      // never marks onboarding as finished with data missing
      if (amount !== null) {
        await api("/budget", { method: "PUT", body: { amount } });
      }
      await api("/preferences", {
        method: "PUT",
        body: {
          cuisines,
          dietaryTags: diets,
          allergies,
          spiceLevel: spice,
          householdSize: household,
          onboardingDone: true,
        },
      });
      // Refreshing the user flips onboardingDone to true, and the route
      // gate then moves us to /app by itself
      await refresh();
    } catch (err) {
      setError(describeError(err));
      setSubmitting(false);
    }
  }

  async function skip() {
    setError(null);
    setSubmitting(true);
    try {
      await api("/preferences", { method: "PUT", body: { onboardingDone: true } });
      await refresh();
    } catch (err) {
      setError(describeError(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="onboard-page">
      <form className="onboard-inner" onSubmit={handleSubmit}>
        <h1>Let&apos;s get to know you{user?.name ? `, ${user.name}` : ""}</h1>
        <p className="sub">
          This helps us suggest meals you will actually enjoy. You can change everything later.
        </p>

        {error && <div className="error">{error}</div>}

        <section className="onboard-card">
          <h2>Favorite cuisines?</h2>
          <ChipSelect
            label="Favorite cuisines"
            options={CUISINES}
            selected={cuisines}
            onChange={setCuisines}
          />
        </section>

        <section className="onboard-card">
          <h2>Any dietary preferences?</h2>
          <ChipSelect
            label="Dietary preferences"
            options={DIETS}
            selected={diets}
            onChange={setDiets}
          />
        </section>

        <section className="onboard-card">
          <h2>Allergies?</h2>
          <ChipSelect
            label="Allergies"
            options={allergyOptions}
            selected={allergies}
            onChange={setAllergies}
          />
          <div className="inline-add">
            <input
              type="text"
              placeholder="Something else? Type it and press Add"
              aria-label="Add another allergy"
              maxLength={40}
              value={customAllergy}
              onChange={(e) => setCustomAllergy(e.target.value)}
              onKeyDown={onAllergyKeyDown}
            />
            <button type="button" className="btn btn-small" onClick={addCustomAllergy}>
              Add
            </button>
          </div>
        </section>

        <section className="onboard-card">
          <h2>Flavors? Heat</h2>
          <HeatRating value={spice} onChange={setSpice} />
        </section>

        <section className="onboard-card">
          <h2>How many people are you cooking for?</h2>
          <div className="stepper">
            <button
              type="button"
              aria-label="Fewer people"
              onClick={() => setHousehold((h) => Math.max(1, h - 1))}
            >
              −
            </button>
            <span aria-live="polite">{household}</span>
            <button
              type="button"
              aria-label="More people"
              onClick={() => setHousehold((h) => Math.min(10, h + 1))}
            >
              +
            </button>
          </div>
        </section>

        <section className="onboard-card">
          <h2>Let&apos;s talk about money</h2>
          <p className="hint">Your monthly grocery budget, in your local currency (optional).</p>
          <div className="money-input">
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="any"
              placeholder="e.g. 8000"
              aria-label="Monthly grocery budget"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </div>
        </section>

        <div className="onboard-actions">
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Saving…" : "Finish setup"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={skip}
            disabled={submitting}
          >
            Skip for now
          </button>
        </div>
      </form>
    </div>
  );
}