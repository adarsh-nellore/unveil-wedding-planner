import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import coupleHero from "@/assets/images/couple-hero.png";
import { Calculator, FileSearch, TrendingDown, Check } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export default function Home() {
  const [, setLocation] = useLocation();
  const { enterDemoMode } = useAuth();

  const goToDemo = () => {
    enterDemoMode();
    setLocation("/home");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">

      {/* ── Header ── */}
      <header className="w-full px-8 py-5 flex justify-between items-center">
        <div
          className="text-3xl font-bold text-primary"
          style={{ fontFamily: "'Dancing Script', cursive" }}
        >
          Unveil
        </div>
        <Link href="/builder">
          <Button
            data-testid="button-start-budget-header"
            className="rounded-full px-6 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Start Free Budget
          </Button>
        </Link>
      </header>

      {/* ── Full-bleed Hero Photo ── */}
      <div className="w-full overflow-hidden" style={{ height: "52vh" }}>
        <img
          src={coupleHero}
          className="w-full h-full object-cover object-center"
          alt="Happy couple planning their wedding together"
        />
      </div>

      {/* ── Tagline + CTA ── */}
      <main className="flex flex-col items-center text-center px-6 py-16 md:py-24">
        <h1 className="text-5xl md:text-7xl font-serif font-bold text-foreground mb-8 leading-tight max-w-4xl">
          We unveil unexpected costs before they{" "}
          <span
            className="italic"
            style={{
              fontFamily: "'Playfair Display', serif",
              color: "hsl(215 52% 58%)",
            }}
          >
            crash your wedding.
          </span>
        </h1>
        <p
          data-testid="text-hero-subtitle"
          className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed"
        >
          Confidently plan the wedding of your dreams. Build realistic budgets,
          uncover hidden vendor fees, and stay on track without paying $10K for a planner.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-4 w-full sm:w-auto">
          <Link href="/builder">
            <Button
              data-testid="button-start-budget-hero"
              size="lg"
              className="rounded-full px-8 h-14 bg-primary hover:bg-primary/90 text-primary-foreground text-lg w-full sm:w-auto"
            >
              Start Free Budget
            </Button>
          </Link>
          <Button
            data-testid="button-view-demo"
            size="lg"
            variant="outline"
            onClick={goToDemo}
            className="rounded-full px-8 h-14 text-lg border-border hover:bg-muted w-full sm:w-auto"
          >
            View Demo Dashboard
          </Button>
        </div>
      </main>

      {/* ── How It Works ── */}
      <section id="how-it-works" className="bg-background py-24 border-t border-border">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-4">
              How It Works
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Three steps to complete wedding budget clarity — no spreadsheets, no guesswork.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center text-2xl font-bold font-serif text-primary">
                1
              </div>
              <h3 className="text-xl font-bold text-foreground">Build Your Budget</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Answer a few questions about your location, guest count, and vision. We generate a realistic budget instantly.
              </p>
            </div>
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center text-2xl font-bold font-serif text-primary">
                2
              </div>
              <h3 className="text-xl font-bold text-foreground">Quote Analysis</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Upload confusing vendor proposals. We expose hidden fees and mandatory gratuities so you compare fairly.
              </p>
            </div>
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center text-2xl font-bold font-serif text-primary">
                3
              </div>
              <h3 className="text-xl font-bold text-foreground">Track & Adjust</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Your live dashboard flags overruns. Smart trade-off suggestions keep your budget balanced.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="bg-card py-24 border-t border-border">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-4">
              Financial Intelligence
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Wedding pricing is opaque and filled with hidden costs. Unveil gives you the clarity you need.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-background p-8 rounded-2xl border border-border shadow-sm">
              <Calculator className="w-10 h-10 text-primary/60 mb-6" />
              <h3 className="text-xl font-bold mb-3 text-foreground">Smart Budget Builder</h3>
              <p className="text-muted-foreground">
                Generate realistic, location-adjusted budgets based on market data, not arbitrary numbers.
              </p>
            </div>
            <div className="bg-background p-8 rounded-2xl border border-border shadow-sm">
              <FileSearch className="w-10 h-10 text-primary/60 mb-6" />
              <h3 className="text-xl font-bold mb-3 text-foreground">Quote Analysis</h3>
              <p className="text-muted-foreground">
                Our AI extracts line items and reveals the true all-in cost so you can compare vendors fairly.
              </p>
            </div>
            <div className="bg-background p-8 rounded-2xl border border-border shadow-sm">
              <TrendingDown className="w-10 h-10 text-primary/60 mb-6" />
              <h3 className="text-xl font-bold mb-3 text-foreground">Trade-Off Engine</h3>
              <p className="text-muted-foreground">
                Suggests smart reallocations and flags risks before they snowball into five-figure surprises.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="bg-background py-24 border-t border-border">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-4">
              Simple Pricing
            </h2>
            <p className="text-muted-foreground">Start free for 30 days — no credit card required.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
            <div className="bg-card border border-border rounded-2xl p-8 flex flex-col">
              <div className="mb-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">
                Free Trial
              </div>
              <div className="text-4xl font-bold text-foreground mb-2">30 days</div>
              <p className="text-sm text-muted-foreground mb-8 italic">No credit card required</p>
              <ul className="space-y-3 mb-8 text-sm text-muted-foreground flex-1">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-primary" /> Budget Builder
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-primary" /> Live Dashboard
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-primary" /> Quote Analysis
                </li>
              </ul>
              <Button
                data-testid="button-try-demo"
                variant="outline"
                className="w-full rounded-full"
                onClick={goToDemo}
              >
                Try Demo
              </Button>
            </div>
            <div className="bg-primary text-primary-foreground rounded-2xl p-8 flex flex-col relative overflow-hidden shadow-xl">
              <div className="absolute top-0 right-0 bg-white/20 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl uppercase tracking-wide">
                Pro
              </div>
              <div className="mb-4 text-xs font-bold opacity-60 uppercase tracking-widest">
                Subscription
              </div>
              <div className="text-4xl font-bold mb-2">
                $XX<span className="text-lg opacity-60">/mo</span>
              </div>
              <p className="text-sm opacity-60 mb-8 italic">After your free trial</p>
              <ul className="space-y-3 mb-8 text-sm flex-1">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-white/70" /> Unlimited analysis
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-white/70" /> Trade-off engine
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-white/70" /> Priority support
                </li>
              </ul>
              <Link href="/builder">
                <Button
                  data-testid="button-get-started-pro"
                  className="w-full rounded-full bg-white text-primary hover:bg-white/90"
                >
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        <span style={{ fontFamily: "'Dancing Script', cursive" }} className="text-lg font-bold text-primary mr-2">
          Unveil
        </span>
        © {new Date().getFullYear()} · Making wedding budgets stress-free.
      </footer>

    </div>
  );
}
