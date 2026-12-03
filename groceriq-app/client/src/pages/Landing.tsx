import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { describeError, warmUpServer } from "../api/client";
import Reveal from "../components/Reveal";
import heroImage from "../assets/hero.jpg";

const FEATURES = [
  {
    title: "Smart Inventory Management",
    points: [
      "Track ingredients, expiry dates and quantities in one place.",
      "Spot what needs attention with clear expiry badges and a daily banner.",
    ],
  },
  {
    title: "AI Meal and Shopping Suggestions",
    points: [
      "Get meal ideas built from what you already have, expiring items first.",
      "Turn saved meals into one merged shopping list.",
    ],
  },
  {
    title: "Personalized Budget and Meal Planning",
    points: [
      "Set a monthly budget and cap the extra spend per meal.",
      "Plan around your taste, diet and allergies, then track spending and waste.",
    ],
  },
];

const TECH = ["React", "TypeScript", "Express", "Prisma", "PostgreSQL", "Gemini API", "Recharts"];

export default function Landing() {
  const { demo } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    warmUpServer();
  }, []);

  async function startDemo() {
    setError(null);
    setLoading(true);
    try {
      await demo();
      // On success the route guard moves us into the app
    } catch (err) {
      setError(describeError(err));
      setLoading(false);
    }
  }

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-text">
          <p className="brand">
            <em>GrocerIQ</em>
          </p>
          <h1>
            Save money,
            <br />
            save time,
            <br />
            save food.
          </h1>
          <p className="hero-sub">Optimizing your kitchen for less waste and more flavor.</p>

          <div className="hero-actions">
            <button className="btn btn-small" onClick={startDemo} disabled={loading}>
              {loading ? "Setting up your demo…" : "Try the live demo"}
            </button>
            <a className="btn btn-ghost btn-small" href="#features">
              Learn more
            </a>
          </div>

          {loading && (
            <p className="hero-note" role="status">
              Stocking your demo kitchen. The server runs on free hosting, so the first visit can
              take up to a minute while it wakes up.
            </p>
          )}
          {error && <div className="error">{error}</div>}

          <p className="hero-login">
            Returning user? <Link to="/login">Log in</Link> · New here?{" "}
            <Link to="/register">Sign up</Link>
          </p>
        </div>

        <div className="hero-media">
          <img
            src={heroImage}
            alt="Fresh vegetables, fruit and prepared meals arranged on a kitchen counter"
            decoding="async"
          />
        </div>
      </section>

      <section className="features" id="features">
        <Reveal>
          <h2>What we provide</h2>
          <p className="features-sub">Track what you have, easily.</p>
        </Reveal>

        <div className="feature-grid">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 120}>
              <article className="feature-card">
                <h3>✓ {f.title}</h3>
                <ul>
                  {f.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <Reveal>
          <h2>Ready to join us?</h2>
          <p>See it with real-looking data. No sign-up needed.</p>
          <div className="hero-actions">
            <button className="btn btn-small btn-yellow" onClick={startDemo} disabled={loading}>
              {loading ? "Setting up your demo…" : "Try the live demo"}
            </button>
            <Link className="btn btn-small btn-cream" to="/register">
              Sign up now
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="landing-footer">
        <Reveal>
          <p>Built with {TECH.join(" · ")}</p>
          <p>
            <a href="https://github.com/shwetamadhale/groceriq" target="_blank" rel="noreferrer">
              View the source on GitHub
            </a>
          </p>
        </Reveal>
      </footer>
    </div>
  );
}