import { Link } from "react-router-dom";
import "./Dashboard.css";

const FEATURES = [
  {
    icon: "◈",
    label: "01 / TRANSACTIONS",
    title: "Every transaction, in one place.",
    description:
      "Keep income and expenses together. Add, review, and manage your transactions whenever you need to.",
  },
  {
    icon: "⌇",
    label: "02 / ANALYTICS",
    title: "See where your money goes.",
    description:
      "Explore expense analytics, category breakdowns, and income-versus-expense trends.",
  },
  {
    icon: "◎",
    label: "03 / GOALS",
    title: "Make progress feel tangible.",
    description:
      "Create savings goals, follow your progress, and keep completed goals close at hand.",
  },
  {
    icon: "▧",
    label: "04 / RECEIPTS",
    title: "Keep receipts with the details.",
    description:
      "Upload and revisit receipt images or PDFs alongside your financial records.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Create your account",
    description: "Sign up to get your personal expense tracker ready.",
  },
  {
    number: "02",
    title: "Add income and expenses",
    description: "Record transactions and attach receipts when you need them.",
  },
  {
    number: "03",
    title: "Get the full picture",
    description: "Review analytics and keep an eye on your savings goals.",
  },
];

export default function LandingPage() {
  return (
    <main className="landing-page">
      <div className="landing-glow landing-glow--top" aria-hidden="true" />
      <div className="landing-grid" aria-hidden="true" />

      <nav className="landing-nav" aria-label="Main navigation">
        <Link className="landing-brand" to="/" aria-label="TrackMyCash home">
          <span className="landing-brand-mark" aria-hidden="true">⬡</span>
          <span>TrackMyCash</span>
        </Link>
        <div className="landing-nav-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </div>
        <Link className="landing-nav-signin" to="/login">Sign in <span aria-hidden="true">↗</span></Link>
      </nav>

      <section className="landing-hero">
        <div className="landing-badge"><span aria-hidden="true">✦</span> YOUR MONEY, IN FOCUS</div>
        <div className="landing-float landing-float--left" aria-hidden="true">
          <span className="landing-float-icon">↗</span>
          <span><small>INCOME & EXPENSES</small><strong>All in one view</strong></span>
        </div>
        <div className="landing-float landing-float--right" aria-hidden="true">
          <span className="landing-float-icon">◎</span>
          <span><small>SAVINGS GOALS</small><strong>Progress, made clear</strong></span>
        </div>
        <h1>
          Your money,
          <span>finally clear.</span>
        </h1>
        <p className="landing-hero-copy">
          Track transactions, understand your spending, and stay close to the
          goals you care about — all in one place.
        </p>
        <div className="landing-actions">
          <Link className="landing-button landing-button--primary" to="/signup">
            Get started <span aria-hidden="true">→</span>
          </Link>
          <Link className="landing-button landing-button--secondary" to="/login">Sign in</Link>
        </div>
        <p className="landing-note">Free to start <span>·</span> Simple by design <span>·</span> Made for your everyday finances</p>
        <a className="landing-scroll" href="#features">
          <span aria-hidden="true">↓</span> EXPLORE TRACKMYCASH
        </a>
      </section>

      <section className="landing-features landing-section" id="features">
        <div className="landing-section-heading">
          <p className="landing-eyebrow">A CLEARER VIEW OF YOUR FINANCES</p>
          <h2>Everything you need.<br /><span>Nothing you don’t.</span></h2>
          <p>Tools to track, review, and make progress with your money.</p>
        </div>
        <div className="landing-feature-grid">
          {FEATURES.map((feature) => (
            <article className="landing-feature-card" key={feature.label}>
              <div className="landing-feature-top">
                <span className="landing-feature-icon" aria-hidden="true">{feature.icon}</span>
                <span className="landing-feature-label">{feature.label}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className="landing-feature-arrow" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-how landing-section" id="how-it-works">
        <div className="landing-how-heading">
          <p className="landing-eyebrow">A FEW SIMPLE STEPS</p>
          <h2>From scattered to <span>sorted.</span></h2>
          <p>Start with the basics. Build a clearer picture as you go.</p>
        </div>
        <div className="landing-steps">
          {STEPS.map((step) => (
            <article className="landing-step" key={step.number}>
              <span className="landing-step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-cta">
        <div className="landing-cta-copy">
          <p className="landing-eyebrow">YOUR NEXT STEP</p>
          <h2>Feel good about<br /><span>where it goes.</span></h2>
          <p>Start tracking today and make your money easier to understand.</p>
        </div>
        <Link className="landing-button landing-button--primary" to="/signup">
          Create your account <span aria-hidden="true">→</span>
        </Link>
      </section>

      <footer className="landing-footer">
        <Link className="landing-brand" to="/">
          <span className="landing-brand-mark" aria-hidden="true">⬡</span>
          <span>TrackMyCash</span>
        </Link>
        <p>Made with ❤️ by Rajat Semwal <span>·</span> © {new Date().getFullYear()} TrackMyCash</p>
      </footer>
    </main>
  );
}
