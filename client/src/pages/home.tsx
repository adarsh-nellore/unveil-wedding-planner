import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, FileText, UploadCloud, X, Mail } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import heroVideo from "@assets/background_video_1777670396721.mp4";
import testimonialPriya from "@assets/priya_1777670406209.png";
import testimonialLaurenJames from "@assets/lauren_and_james_1777670406209.png";
import founderPhoto1 from "@assets/Screenshot_2026-04-24_at_1.10.45_PM_1777670365956.png";
import founderPhoto3 from "@assets/Screenshot_2026-04-24_at_1.08.57_PM_1777670365957.png";
import founderPhoto4 from "@assets/Screenshot_2026-04-24_at_1.11.54_PM_1777670365956.png";
import founderPhoto5 from "@assets/Screenshot_2026-04-24_at_1.09.34_PM_1777670365956.png";

const screenshotHome = "";
const screenshotQuickAccess = "";
const screenshotBudget = "";
const screenshotQuote = "";
const screenshotEmailTemplates = "";
const screenshotBuilder = "";

type FlowState = "idle" | "loading" | "success" | "error";

const carouselSlides = [
  {
    img: screenshotBuilder,
    label: "Smart Budget Builder",
    desc: "Answer a few questions and we build a realistic budget based on your location, guest count, and vision.",
  },
  {
    img: screenshotHome,
    label: "Planning Dashboard",
    desc: "See milestones, upcoming tasks, and your focus of the week — all in one personalized view.",
  },
  {
    img: screenshotQuickAccess,
    label: "Budget Overview",
    desc: "Track every category at a glance, with real-time spend vs. budget and money-saving tips tailored to you.",
  },
  {
    img: screenshotBudget,
    label: "Budget Dashboard",
    desc: "Know exactly where you stand. Smart insights surface when you're trending over — and suggest how to rebalance.",
  },
  {
    img: screenshotQuote,
    label: "Quote Analysis",
    desc: "Upload any vendor quote. We extract the true all-in cost, flag hidden fees, and help you compare apples to apples.",
  },
  {
    img: screenshotEmailTemplates,
    label: "Vendor Outreach Templates",
    desc: "6 professionally written email templates for every stage — from initial inquiry to negotiation and follow-up.",
  },
];

function ProductCarousel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const scrollTo = (i: number) => {
    const container = scrollRef.current;
    if (!container) return;
    const card = container.children[i] as HTMLElement;
    card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    setActiveIdx(i);
  };

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;
    const containerCenter = container.scrollLeft + container.offsetWidth / 2;
    let closest = 0;
    let minDist = Infinity;
    Array.from(container.children).forEach((child, i) => {
      const el = child as HTMLElement;
      const cardCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(cardCenter - containerCenter);
      if (dist < minDist) { minDist = dist; closest = i; }
    });
    setActiveIdx(closest);
  };

  return (
    <div>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex gap-5 overflow-x-auto"
        style={{
          scrollSnapType: "x mandatory",
          WebkitOverflowScrolling: "touch",
          msOverflowStyle: "none",
          scrollbarWidth: "none",
          paddingBottom: "4px",
          paddingLeft: "max(1.5rem, calc((100vw - 820px) / 2))",
          paddingRight: "max(1.5rem, calc((100vw - 820px) / 2))",
        }}
      >
        {carouselSlides.map((slide, i) => (
          <div
            key={i}
            onClick={() => scrollTo(i)}
            className="flex-shrink-0 cursor-pointer transition-all duration-300"
            style={{
              scrollSnapAlign: "center",
              width: "min(780px, 82vw)",
              opacity: i === activeIdx ? 1 : 0.45,
              transform: i === activeIdx ? "scale(1)" : "scale(0.96)",
            }}
          >
            <div
              className="rounded-xl overflow-hidden"
              style={{ boxShadow: i === activeIdx ? "0 8px 40px rgba(0,0,0,0.35)" : "0 2px 12px rgba(0,0,0,0.15)", border: "1px solid rgba(255,255,255,0.12)" }}
            >
              {slide.img ? (
                <img
                  src={slide.img}
                  alt={slide.label}
                  className="w-full h-auto block"
                  style={{ maxHeight: "460px", objectFit: "cover", objectPosition: "top", display: "block" }}
                />
              ) : (
                <div
                  className="w-full flex items-center justify-center"
                  style={{ height: "360px", background: "linear-gradient(135deg, hsl(215,45%,38%) 0%, hsl(213,28%,60%) 100%)" }}
                >
                  <p className="text-white text-lg font-semibold opacity-70">{slide.label}</p>
                </div>
              )}
            </div>
            <div className="mt-4 text-center px-2">
              <p className="font-bold text-sm" style={{ color: "rgba(255,255,255,0.95)" }}>{slide.label}</p>
              <p className="text-sm font-semibold mt-1 leading-relaxed" style={{ color: "rgba(255,255,255,0.65)" }}>{slide.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-2 mt-8">
        {carouselSlides.map((_, i) => (
          <button
            key={i}
            onClick={() => scrollTo(i)}
            aria-label={`Go to slide ${i + 1}`}
            className="rounded-full transition-all duration-300"
            style={{
              width: i === activeIdx ? "24px" : "8px",
              height: "8px",
              background: i === activeIdx ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.25)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[hsl(36,55%,98%)] rounded-3xl shadow-2xl w-full max-w-md p-8 border border-[hsl(35,25%,87%)]">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[hsl(220,20%,55%)] hover:text-[hsl(220,38%,18%)] transition-colors"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

function InstagramIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.76a4.85 4.85 0 0 1-1.01-.07z" />
    </svg>
  );
}

export default function Home() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [, setLocation] = useLocation();
  const { enterGuestMode } = useAuth();

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadEmail, setUploadEmail] = useState("");
  const [uploadState, setUploadState] = useState<FlowState>("idle");
  const [uploadError, setUploadError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Link modal state
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkModalEmail, setLinkModalEmail] = useState("");
  const [linkModalState, setLinkModalState] = useState<FlowState>("idle");
  const [linkModalError, setLinkModalError] = useState("");

  // Names modal state
  const [namesOpen, setNamesOpen] = useState(false);
  const [yourName, setYourName] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [namesError, setNamesError] = useState("");
  const [namesLoading, setNamesLoading] = useState(false);


  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function handleUploadOpenChange(open: boolean) {
    setUploadOpen(open);
    if (!open) {
      setUploadFile(null);
      setUploadEmail("");
      setUploadState("idle");
      setUploadError("");
    }
  }

  function handleLinkModalOpenChange(open: boolean) {
    setLinkModalOpen(open);
    if (!open) {
      setLinkModalEmail("");
      setLinkModalState("idle");
      setLinkModalError("");
    }
  }

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file?.type === "application/pdf") {
      setUploadFile(file);
      setUploadError("");
    } else {
      setUploadError("Please upload a PDF file.");
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) { setUploadError("Please select a PDF to upload."); return; }
    if (!uploadEmail) { setUploadError("Please enter your email address."); return; }
    setUploadState("loading");
    setUploadError("");
    try {
      const formData = new FormData();
      formData.append("pdf", uploadFile);
      formData.append("email", uploadEmail);
      const res = await fetch("/api/submit-quote", { method: "POST", body: formData });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }
      setUploadState("success");
    } catch (err) {
      setUploadState("error");
      setUploadError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  async function handleLinkModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!linkModalEmail) { setLinkModalError("Please enter your email address."); return; }
    setLinkModalState("loading");
    setLinkModalError("");
    try {
      const res = await fetch("/api/send-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: linkModalEmail }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }
      setLinkModalState("success");
    } catch (err) {
      setLinkModalState("error");
      setLinkModalError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  function openNamesModal() {
    setYourName("");
    setPartnerName("");
    setNamesError("");
    setNamesLoading(false);
    setNamesOpen(true);
  }

  function handleNamesSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!yourName.trim()) { setNamesError("Please enter your first name."); return; }
    if (!partnerName.trim()) { setNamesError("Please enter your partner's first name."); return; }
    setNamesError("");
    setNamesLoading(true);
    enterGuestMode(yourName.trim(), partnerName.trim());
    setLocation("/builder");
  }

  function handleSkip() {
    enterGuestMode("", "");
    setLocation("/builder");
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground font-sans selection:bg-primary/20 selection:text-primary">

      {/* Navigation */}
      <header className={`sticky top-0 z-50 transition-all duration-300 ${isScrolled ? "bg-background/80 backdrop-blur-md border-b border-[hsl(35,25%,87%)]" : "bg-transparent py-2"}`}>
        <div className="max-w-6xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex flex-col items-center leading-none gap-0.5">
            <span style={{ fontFamily: "'Marcellus', Georgia, serif", color: "#1a1a1a", fontSize: "2.4rem", fontWeight: 400, lineHeight: 1 }}>
              Unveil
            </span>
            <span style={{ fontSize: "0.6rem", fontWeight: 600, letterSpacing: "0.05em", color: "hsl(220, 10%, 60%)", marginLeft: "6px" }}>
              WEDDING PLANNER
            </span>
          </div>
          <button
            onClick={openNamesModal}
            className="text-sm font-semibold text-white shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5"
            style={{ backgroundColor: "#1a1a1a", borderRadius: "8px", padding: "8px 20px" }}
          >
            Try for free
          </button>
        </div>
      </header>

      {/* Video Hero */}
      <div className="relative w-full overflow-hidden" style={{ height: "580px" }}>
        <video
          src={heroVideo}
          autoPlay
          muted
          loop
          playsInline
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 pointer-events-none" style={{ background: "rgba(30, 30, 30, 0.52)" }} />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <h1
            className="text-4xl md:text-5xl lg:text-6xl font-semibold leading-[1.15] mb-5 text-white drop-shadow-md"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Lift the veil on wedding costs.
          </h1>
          <p className="text-lg md:text-xl leading-relaxed max-w-2xl font-medium text-white/90 drop-shadow mb-8">
            Unveil is an all-in-one wedding planning platform that gives you real price benchmarks, expert guidance, and a clear plan so you make smart, confident decisions.
          </p>
          <button
            onClick={openNamesModal}
            className="text-sm font-semibold shadow-lg hover:shadow-xl transition-all hover:-translate-y-0.5 active:translate-y-0"
            style={{ backgroundColor: "#fff", color: "#1a1a1a", borderRadius: "8px", padding: "12px 32px", letterSpacing: "0.01em" }}
          >
            Try for free
          </button>
        </div>
      </div>

      <main className="flex-1">

        {/* How It Works */}
        <section className="relative pt-16 pb-0 overflow-hidden">
          <div className="max-w-5xl mx-auto px-6 lg:px-8 text-center animate-in fade-in slide-in-from-bottom-8 duration-1000 fill-mode-both">
            <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "hsl(220, 10%, 60%)" }}>How it works</p>
            <h2
              className="text-2xl md:text-3xl font-semibold mb-8"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
            >
              Plan your wedding with clarity — from start to finish
            </h2>
            <div className="grid md:grid-cols-3 gap-5 mb-12 text-left animate-in fade-in slide-in-from-bottom-6 duration-1000 delay-100 fill-mode-both">
              {[
                {
                  num: "1", label: "Plan", accent: "#1a1a1a",
                  title: "Your wedding roadmap, start to finish",
                  bullets: ["Personalized milestone checklist", "Agents that help you reach out and book", "Collaborate with your partner and parents"],
                },
                {
                  num: "2", label: "Budget", accent: "#4a7a52",
                  title: "Understand exactly what you're paying for",
                  bullets: ["In-depth quote analysis, line by line", "Flag hidden fees and missing items", "Fair pricing benchmarks before you reach out"],
                },
                {
                  num: "3", label: "Book", accent: "#a0673d",
                  title: "Receive expert advice from our community",
                  bullets: ["Calls with experienced wedding planners", "Guidance on contracts and negotiation", "Side-by-side vendor comparisons"],
                },
              ].map(({ num, label, accent, title, bullets }) => (
                <div
                  key={num}
                  className="rounded-2xl flex flex-col overflow-hidden hover:shadow-lg transition-shadow duration-300"
                  style={{ background: "#fff", border: "1px solid hsl(35, 20%, 88%)" }}
                >
                  <div style={{ height: "5px", background: accent, opacity: 0.7 }} />
                  <div className="p-7 flex flex-col gap-5 flex-1">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex items-center justify-center h-7 w-7 rounded-full text-xs font-bold text-white flex-shrink-0"
                        style={{ background: accent }}
                      >
                        {num}
                      </div>
                      <span className="text-xs font-bold tracking-widest uppercase" style={{ color: accent }}>
                        {label}
                      </span>
                    </div>
                    <h3
                      className="text-xl font-semibold leading-snug"
                      style={{ color: "hsl(220, 38%, 16%)", fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {title}
                    </h3>
                    <ul className="space-y-3">
                      {bullets.map((b, j) => (
                        <li key={j} className="flex items-start gap-2.5 text-sm font-medium" style={{ color: "hsl(220, 20%, 35%)" }}>
                          <span className="flex-shrink-0 mt-0.5 font-bold" style={{ color: accent }}>✓</span>
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>

            <div id="email-capture" className="animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-200 fill-mode-both mb-16 max-w-lg mx-auto">
              <button
                onClick={openNamesModal}
                className="h-14 rounded-2xl px-10 text-sm font-bold text-white shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5"
                style={{ backgroundColor: "#1a1a1a" }}
              >
                Try for free
              </button>
              <p className="mt-3 text-sm text-muted-foreground font-medium">Join couples already getting clarity on pricing, vendors, and what to do first.</p>
            </div>
          </div>
        </section>

        {/* Product Preview Carousel */}
        <section className="py-16 md:py-20 overflow-hidden" style={{ background: "hsl(220, 38%, 16%)" }}>
          <div className="text-center mb-10 px-6">
            <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "rgba(255,255,255,0.7)" }}>Inside Unveil</p>
            <h2
              className="text-4xl md:text-5xl font-semibold mb-3"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "rgba(255,255,255,0.95)" }}
            >
              Everything you need to plan smart
            </h2>
            <p className="text-base max-w-xl mx-auto font-medium" style={{ color: "rgba(255,255,255,0.55)" }}>
              From building your budget with real market data to analyzing vendor quotes line by line — your full planning command center.
            </p>
          </div>
          <ProductCarousel />
        </section>

        {/* Fair Deal Callout */}
        <section className="py-20 md:py-24" style={{ background: "hsl(36, 45%, 94%)" }}>
          <div className="max-w-3xl mx-auto px-6 lg:px-8 text-center">
            <p className="text-xs font-bold tracking-widest uppercase mb-5" style={{ color: "#1a1a1a" }}>
              For couples who don't want to overpay
            </p>
            <h2
              className="text-4xl md:text-5xl lg:text-6xl font-semibold leading-[1.12] mb-6"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
            >
              Most couples overpay for their wedding.{" "}
              <span style={{ fontStyle: "italic", color: "#1a1a1a" }}>You don't have to.</span>
            </h2>
            <p className="text-lg md:text-xl text-muted-foreground leading-relaxed font-medium max-w-xl mx-auto">
              There's no standard pricing. No transparency. And no easy way to know if you're getting a good deal. So couples end up making huge decisions without context. Unveil gives you the context—so you can plan with confidence instead of uncertainty.
            </p>
          </div>
        </section>

        {/* AI Comparison Section */}
        <section className="py-20 md:py-24 border-t" style={{ background: "hsl(36, 55%, 97%)", borderColor: "hsl(35, 25%, 87%)" }}>
          <div className="max-w-3xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-10">
              <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "hsl(220, 10%, 60%)" }}>Built differently</p>
              <h2
                className="text-3xl md:text-4xl font-semibold"
                style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
              >
                Why Unveil vs. generic AI?
              </h2>
            </div>

            <div className="rounded-2xl overflow-hidden border" style={{ borderColor: "hsl(35, 25%, 84%)" }}>
              <div className="grid grid-cols-2">
                <div className="px-6 py-4 text-sm font-bold text-center" style={{ background: "#1a1a1a", color: "#fff" }}>
                  Unveil
                </div>
                <div className="px-6 py-4 text-sm font-bold text-center border-l" style={{ background: "hsl(220, 12%, 30%)", color: "rgba(255,255,255,0.7)", borderColor: "hsl(35, 25%, 84%)" }}>
                  Generic AI
                </div>
              </div>
              {[
                ["Real wedding pricing data", "No verified pricing data"],
                ["Vendor-specific insights", "Generic responses"],
                ["Structured planning workflow", "One-off answers"],
                ["Built for weddings end-to-end", "Not specialized"],
              ].map(([pro, con], i) => (
                <div key={i} className="grid grid-cols-2 border-t" style={{ borderColor: "hsl(35, 25%, 87%)" }}>
                  <div className="flex items-center gap-3 px-5 py-4" style={{ background: i % 2 === 0 ? "hsl(36, 55%, 97%)" : "hsl(36, 45%, 94%)" }}>
                    <span className="flex-shrink-0 text-base" style={{ color: "#1a1a1a" }}>✓</span>
                    <span className="text-sm font-medium" style={{ color: "hsl(220, 38%, 20%)" }}>{pro}</span>
                  </div>
                  <div className="flex items-center gap-3 px-5 py-4 border-l" style={{ background: i % 2 === 0 ? "hsl(220, 10%, 96%)" : "hsl(220, 10%, 93%)", borderColor: "hsl(35, 25%, 87%)" }}>
                    <span className="flex-shrink-0 text-base text-muted-foreground">✕</span>
                    <span className="text-sm font-medium text-muted-foreground">{con}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 text-center space-y-1">
              <p className="text-sm font-medium" style={{ color: "hsl(220, 38%, 30%)" }}>
                Built on real vendor quotes and planning data — not just scraped internet content.
              </p>
              <p className="text-xs text-muted-foreground font-medium">
                Built from 50+ couple interviews&nbsp;&nbsp;·&nbsp;&nbsp;100+ real vendor quotes&nbsp;&nbsp;·&nbsp;&nbsp;Thousands of pricing data points
              </p>
            </div>
          </div>
        </section>

        {/* Example Insight Block */}
        <section className="py-20 md:py-28 bg-background relative overflow-hidden">
          <div className="absolute top-1/2 right-0 w-1/2 h-[600px] bg-gradient-to-l from-[hsl(38,60%,60%)]/6 to-transparent -translate-y-1/2 rounded-l-full blur-[120px] -z-10 pointer-events-none" />
          <div className="max-w-6xl mx-auto px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-center">
              <div className="space-y-8 pr-4">
                {[
                  {
                    quote: "I had no idea my venue quote had a 22% service charge buried in the fine print. Unveil caught it immediately — we saved over $4,000 just by knowing to push back.",
                    name: "Priya M.",
                    detail: "Married Feb 2026 · Austin, TX",
                    avatar: testimonialPriya,
                    avatarPos: "50% 30%",
                  },
                  {
                    quote: "Every vendor gave us a different format and we had no way to compare them. Unveil broke everything down so we could actually see what we were paying for. It made the whole process so much less stressful.",
                    name: "Lauren & James K.",
                    detail: "Engaged · Nashville, TN",
                    avatar: testimonialLaurenJames,
                    avatarPos: "50% 28%",
                  },
                ].map(({ quote, name, detail, avatar, avatarPos }, i) => (
                  <div
                    key={i}
                    className="rounded-2xl p-7"
                    style={{ background: "hsl(36, 45%, 94%)", border: "1px solid hsl(35, 25%, 87%)" }}
                  >
                    <p className="text-base leading-relaxed mb-5 font-medium" style={{ color: "hsl(220, 38%, 22%)" }}>
                      "{quote}"
                    </p>
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full overflow-hidden flex-shrink-0 border" style={{ borderColor: "hsl(35, 25%, 82%)" }}>
                        <img src={avatar} alt={name} className="w-full h-full object-cover" style={{ objectPosition: avatarPos }} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold" style={{ color: "hsl(220, 38%, 18%)" }}>{name}</p>
                        <p className="text-xs text-muted-foreground">{detail}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div
                className="rounded-3xl shadow-2xl overflow-hidden transform lg:rotate-2 hover:rotate-0 transition-transform duration-500"
                style={{
                  background: "hsl(36, 55%, 98%)",
                  border: "1px solid hsl(35, 25%, 87%)",
                  boxShadow: "0 20px 60px -10px hsl(38, 40%, 60%)/15, 0 4px 16px -4px hsl(220, 30%, 20%)/8",
                }}
              >
                <div
                  className="px-7 py-5 border-b flex items-center justify-between"
                  style={{ background: "hsl(36, 45%, 94%)", borderColor: "hsl(35, 25%, 87%)" }}
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-foreground/50" />
                    <h4 className="font-semibold text-base" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                      Venue Quote Comparison
                    </h4>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-xs py-1"
                    style={{ background: "hsl(220, 10%, 92%)", color: "#1a1a1a", borderColor: "hsl(220,10%,80%)" }}
                  >
                    Analyzed
                  </Badge>
                </div>

                <div className="grid grid-cols-2 divide-x text-sm" style={{ borderColor: "hsl(35, 25%, 87%)" }}>
                  {[
                    { name: "Grand Ballroom", quoted: "$9,500", service: "+$1,900", tax: "+$380", total: "$11,780", highlight: false },
                    { name: "Garden Estate", quoted: "$7,200", service: "+$720", tax: "+$216", total: "$8,136", highlight: true },
                  ].map((venue, i) => (
                    <div key={i} className="p-6 space-y-4" style={venue.highlight ? { background: "hsl(220, 65%, 55%, 0.04)" } : {}}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-foreground" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                          {venue.name}
                        </span>
                        {venue.highlight && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "hsl(142, 60%, 88%)", color: "hsl(142, 50%, 30%)" }}>
                            Better deal
                          </span>
                        )}
                      </div>
                      <div className="space-y-2.5">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Quoted</span>
                          <span className="font-medium text-foreground">{venue.quoted}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">Service fee</span>
                          <span className="font-medium" style={{ color: "hsl(38, 65%, 42%)" }}>{venue.service}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>Tax</span>
                          <span>{venue.tax}</span>
                        </div>
                        <div className="flex justify-between pt-2.5 border-t font-bold" style={{ borderColor: "hsl(35, 25%, 87%)" }}>
                          <span className="text-foreground">True cost</span>
                          <span style={{ color: "hsl(220, 38%, 18%)" }}>{venue.total}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className="px-7 py-5 flex items-center justify-between"
                  style={{ background: "hsl(142, 50%, 30%)", borderTop: "1px solid hsl(142, 40%, 85%)" }}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-white" />
                    <span className="text-sm font-bold tracking-wide text-white">Potential savings identified</span>
                  </div>
                  <span className="text-lg font-bold text-white">$3,644</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Meet the Founders */}
        <section className="py-20 border-t" style={{ background: "hsl(36, 55%, 97%)", borderColor: "hsl(35, 25%, 87%)" }}>
          <div className="max-w-4xl mx-auto px-6 lg:px-8 text-center">
            <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "hsl(220, 10%, 60%)" }}>Our story</p>
            <h2
              className="text-3xl md:text-4xl font-semibold mb-4"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
            >
              Meet the founders
            </h2>

            <div className="flex items-center justify-center gap-8 flex-wrap mb-10">
              {[
                { photo: founderPhoto1, name: "Kajal Patel", url: "https://www.linkedin.com/in/kajaljayeshpatel/", objPos: "50% 30%", scale: 1.1 },
                { photo: founderPhoto3, name: "Elise Chao", url: "https://www.linkedin.com/in/elisechao/", objPos: "50% 28%", scale: 1.05 },
                { photo: founderPhoto4, name: "Jhanvi Garg", url: "https://www.linkedin.com/in/jhanvi-garg/", objPos: "50% 22%", scale: 1.05 },
                { photo: founderPhoto5, name: "Ari Levine", url: "https://www.linkedin.com/in/ariel-ari-levine/", objPos: "50% 18%", scale: 1.05 },
              ].map(({ photo, name, url, objPos, scale }, i) => (
                <div key={i} className="flex flex-col items-center gap-2.5">
                  <div
                    className="rounded-full overflow-hidden border-2 shadow-md"
                    style={{ width: "96px", height: "96px", borderColor: "hsl(220, 65%, 70%, 0.4)" }}
                  >
                    <img
                      src={photo}
                      alt={name}
                      className="w-full h-full object-cover"
                      style={{ objectPosition: objPos, transform: `scale(${scale})`, transformOrigin: objPos }}
                    />
                  </div>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold transition-colors hover:opacity-70"
                    style={{ color: "hsl(220, 38%, 22%)", textDecoration: "none" }}
                  >
                    {name}
                  </a>
                </div>
              ))}
            </div>

            <blockquote
              className="max-w-2xl mx-auto text-lg md:text-xl leading-relaxed font-normal mb-4"
              style={{ color: "hsl(220, 38%, 28%)", fontFamily: "Inter, sans-serif" }}
            >
              "Wedding pricing shouldn't be a gatekept secret. We built Unveil to redesign the financial experience of planning, replacing 'sticker shock' with data-backed confidence, so that people like us are well-equipped to negotiate."
            </blockquote>
            <p className="text-sm font-semibold mb-12" style={{ color: "#1a1a1a" }}>— Kajal, Elise, Jhanvi & Ari</p>

            <div className="max-w-sm mx-auto">
              <div
                className="rounded-2xl p-8 text-center shadow-xl border"
                style={{ background: "hsl(36, 45%, 94%)", borderColor: "hsl(35, 25%, 87%)" }}
              >
                <p className="text-sm font-semibold uppercase tracking-widest mb-3" style={{ color: "#1a1a1a" }}>Our mission</p>
                <p className="text-base leading-relaxed" style={{ color: "hsl(220, 38%, 28%)", fontFamily: "Inter, sans-serif" }}>
                  We believe wedding pricing shouldn't be a gatekept secret. Every couple deserves to plan with confidence, not guesswork.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* What We Stand For */}
        <section className="py-24 md:py-32 border-t" style={{ background: "hsl(36, 40%, 96%)", borderColor: "hsl(35, 25%, 87%)" }}>
          <div className="max-w-5xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2
                className="text-4xl md:text-5xl font-semibold mb-4"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                What we stand for
              </h2>
              <div className="mx-auto w-12 h-0.5 rounded-full" style={{ backgroundColor: "hsl(38, 60%, 55%)" }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-12 md:gap-16">
              {[
                {
                  title: "Radical transparency",
                  body: "Real pricing data, no vendor kickbacks, no hidden agendas. We tell you what things actually cost.",
                },
                {
                  title: "Earned confidence",
                  body: "We don't just hand you a checklist. We give you the context to make decisions you feel good about.",
                },
                {
                  title: "Respect for your intelligence",
                  body: "You're capable of planning your own wedding. We're just the resource you deserved from the start.",
                },
                {
                  title: "Honest simplicity",
                  body: "Clear answers over comprehensive noise.",
                },
              ].map(({ title, body }) => (
                <div key={title}>
                  <h3
                    className="text-xl font-semibold mb-3"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 10%, 15%)" }}
                  >
                    {title}
                  </h3>
                  <div className="w-8 h-px mb-3" style={{ backgroundColor: "hsl(38, 60%, 55%)" }} />
                  <p className="text-muted-foreground leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Conversion Section */}
        <section className="py-24 md:py-32 border-t" style={{ background: "hsl(36, 45%, 94%)", borderColor: "hsl(35, 25%, 87%)" }}>
          <div className="max-w-2xl mx-auto px-6 lg:px-8 text-center">
            <h2
              className="text-4xl md:text-5xl font-semibold mb-3"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Step into wedding planning with clarity and confidence.
            </h2>
            <div className="mx-auto mb-8 w-12 h-0.5 rounded-full" style={{ backgroundColor: "hsl(38, 60%, 55%)" }} />
            <p className="text-muted-foreground text-lg mb-10 font-medium">
              We make it easy to break down any quote, get answers from real experts, and know exactly what you're walking into — before you sign anything.
            </p>
            <button
              onClick={openNamesModal}
              className="h-14 rounded-2xl px-10 text-sm font-bold text-white shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5"
              style={{ backgroundColor: "#1a1a1a" }}
            >
              Try for free
            </button>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="border-t py-8" style={{ borderColor: "hsl(35, 25%, 87%)", background: "hsl(36, 40%, 94%)" }}>
        <div className="max-w-6xl mx-auto px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 items-center gap-4">
          <div className="flex items-center justify-center md:justify-start gap-4">
            <a
              href="https://www.instagram.com/tryunveil"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <InstagramIcon />
              <span>Instagram</span>
            </a>
            <a
              href="https://www.tiktok.com/@tryunveil"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <TikTokIcon />
              <span>TikTok</span>
            </a>
          </div>
          <div className="flex justify-center">
            <span style={{ fontFamily: "'Marcellus', Georgia, serif", color: "#1a1a1a", fontSize: "1.6rem", fontWeight: 400, lineHeight: 1 }}>
              Unveil
            </span>
          </div>
          <div className="flex flex-col items-center md:items-end gap-1">
            <a href="mailto:hello@try-unveil.com" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              hello@try-unveil.com
            </a>
            <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} Unveil</p>
          </div>
        </div>
      </footer>

      {/* Names Modal — "Try for free" popup */}
      <Modal open={namesOpen} onClose={() => setNamesOpen(false)}>
        <h2 className="text-2xl font-semibold text-foreground mb-2" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
          Let's get started
        </h2>
        <p className="text-sm text-muted-foreground font-medium mb-6">
          Tell us your names so we can personalize your experience.
        </p>
        <form onSubmit={handleNamesSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="your-name" className="font-semibold text-sm">Your first name</Label>
            <Input
              id="your-name"
              type="text"
              placeholder="e.g. Alex"
              value={yourName}
              onChange={(e) => { setYourName(e.target.value); setNamesError(""); }}
              className="h-12 rounded-xl text-base"
              style={{ borderColor: "hsl(35, 25%, 83%)", background: "hsl(36, 55%, 98%)" }}
              disabled={namesLoading}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="partner-name" className="font-semibold text-sm">Your partner's first name</Label>
            <Input
              id="partner-name"
              type="text"
              placeholder="e.g. Jordan"
              value={partnerName}
              onChange={(e) => { setPartnerName(e.target.value); setNamesError(""); }}
              className="h-12 rounded-xl text-base"
              style={{ borderColor: "hsl(35, 25%, 83%)", background: "hsl(36, 55%, 98%)" }}
              disabled={namesLoading}
            />
          </div>
          {namesError && <p className="text-sm text-destructive font-medium">{namesError}</p>}
          <Button
            type="submit"
            disabled={namesLoading}
            className="w-full h-12 rounded-xl text-white font-semibold text-base shadow-md"
            style={{ backgroundColor: "#1a1a1a" }}
          >
            {namesLoading ? "Loading…" : "Start planning →"}
          </Button>
          <button
            type="button"
            onClick={handleSkip}
            className="w-full text-sm text-center text-muted-foreground hover:text-foreground transition-colors py-1"
          >
            Skip for now
          </button>
        </form>
      </Modal>

      {/* Upload Quote Modal */}
      <Modal open={uploadOpen} onClose={() => handleUploadOpenChange(false)}>
        <h2 className="text-xl font-semibold text-foreground mb-1" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
          Upload your quote
        </h2>
        <p className="text-sm text-muted-foreground font-medium mb-5">
          Send us your vendor PDF and we'll email you a full breakdown within 1–2 business days.
        </p>
        {uploadState === "success" ? (
          <div className="py-6 text-center space-y-4">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-lg text-foreground" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>Quote received!</p>
              <p className="text-muted-foreground text-sm mt-1 font-medium">
                We'll email you results at <span className="text-foreground font-semibold">{uploadEmail}</span> within 1–2 business days.
              </p>
            </div>
            <Button className="mt-2 rounded-full px-6 text-white" style={{ backgroundColor: "#1a1a1a" }} onClick={() => handleUploadOpenChange(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleUploadSubmit} noValidate className="space-y-5">
            <div
              className={`relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${isDragging ? "border-primary bg-primary/5" : uploadFile ? "border-primary/50 bg-primary/5" : "border-[hsl(35,25%,83%)] hover:border-primary/40 hover:bg-[hsl(36,40%,95%)]"}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleFileDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) { setUploadFile(file); setUploadError(""); }
                }}
              />
              {uploadFile ? (
                <div className="flex items-center justify-center gap-3">
                  <FileText className="h-6 w-6 text-primary flex-shrink-0" />
                  <span className="text-sm font-semibold text-foreground truncate max-w-[200px]">{uploadFile.name}</span>
                  <button type="button" className="ml-1 text-muted-foreground hover:text-foreground flex-shrink-0" onClick={(e) => { e.stopPropagation(); setUploadFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <UploadCloud className="h-8 w-8 text-muted-foreground mx-auto" />
                  <p className="text-sm font-medium text-foreground">Drop your PDF here or <span className="text-primary">click to browse</span></p>
                  <p className="text-xs text-muted-foreground">PDF files only, up to 20MB</p>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="upload-email" className="font-semibold text-sm">Your email address</Label>
              <Input
                id="upload-email"
                type="email"
                placeholder="you@example.com"
                value={uploadEmail}
                onChange={(e) => { setUploadEmail(e.target.value); setUploadError(""); }}
                className="h-11 rounded-xl"
                disabled={uploadState === "loading"}
                required
              />
              <p className="text-xs text-muted-foreground font-medium">We'll email your breakdown here within 1–2 business days.</p>
            </div>
            {uploadError && <p className="text-sm text-destructive font-medium">{uploadError}</p>}
            <Button type="submit" disabled={uploadState === "loading"} className="w-full h-11 rounded-xl text-white font-semibold" style={{ backgroundColor: "#1a1a1a" }}>
              {uploadState === "loading" ? "Sending…" : "Send my quote"}
            </Button>
          </form>
        )}
      </Modal>

      {/* Send Link Modal */}
      <Modal open={linkModalOpen} onClose={() => handleLinkModalOpenChange(false)}>
        <h2 className="text-xl font-semibold text-foreground mb-1" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
          Send me a link
        </h2>
        <p className="text-sm text-muted-foreground font-medium mb-5">
          Enter your email and we'll send you a link to try Unveil on your computer.
        </p>
        {linkModalState === "success" ? (
          <div className="py-6 text-center space-y-4">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <Mail className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-lg text-foreground" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>Check your inbox!</p>
              <p className="text-muted-foreground text-sm mt-1 font-medium">
                We'll send the link to <span className="text-foreground font-semibold">{linkModalEmail}</span>.
              </p>
            </div>
            <Button className="mt-2 rounded-full px-6 text-white" style={{ backgroundColor: "#1a1a1a" }} onClick={() => handleLinkModalOpenChange(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleLinkModalSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="link-email" className="font-semibold text-sm">Your email address</Label>
              <Input
                id="link-email"
                type="email"
                placeholder="you@example.com"
                value={linkModalEmail}
                onChange={(e) => { setLinkModalEmail(e.target.value); setLinkModalError(""); }}
                className="h-11 rounded-xl"
                disabled={linkModalState === "loading"}
                required
              />
            </div>
            {linkModalError && <p className="text-sm text-destructive font-medium">{linkModalError}</p>}
            <Button type="submit" disabled={linkModalState === "loading"} className="w-full h-11 rounded-xl text-white font-semibold" style={{ backgroundColor: "#1a1a1a" }}>
              {linkModalState === "loading" ? "Sending…" : "Send me the link"}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
