import posthog from "posthog-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, FileText, UploadCloud, X, Mail, Search, TrendingDown, Play, AlertTriangle, Lightbulb, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import heroVideo from "@assets/Video_for_preview_1778637056989.mp4";
import heroPoster from "@assets/NYPICHPDPICT000012633621_1778636922565.webp";
import screenshotHome from "@assets/Screenshot_2026-04-23_at_12.18.13_PM_1778217135427.png";
import screenshotQuickAccess from "@assets/Screenshot_2026-04-23_at_12.18.31_PM_1778217135427.png";
import screenshotBudget from "@assets/Screenshot_2026-04-23_at_12.18.55_PM_1778217135426.png";
import screenshotQuote from "@assets/Screenshot_2026-04-23_at_12.19.11_PM_1778217135426.png";
import screenshotEmailTemplates from "@assets/Screenshot_2026-04-23_at_12.19.58_PM_1778217135426.png";
import screenshotBuilder from "@assets/Screenshot_2026-04-23_at_12.20.30_PM_1778217135425.png";
import testimonialPriya from "@assets/priya_1777670406209.png";
import testimonialLaurenJames from "@assets/lauren_and_james_1777670406209.png";
import founderPhoto1 from "@assets/Screenshot_2026-04-24_at_1.10.45_PM_1777670365956.png";
import founderPhoto3 from "@assets/Screenshot_2026-04-24_at_1.08.57_PM_1777670365957.png";
import founderPhoto4 from "@assets/Screenshot_2026-04-24_at_1.11.54_PM_1777670365956.png";
import founderPhoto5 from "@assets/Screenshot_2026-04-24_at_1.09.34_PM_1777670365956.png";
import explainerVideo from "@assets/background_video_1777670396721.mp4";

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
            <div className="mb-5 text-center px-2">
              <p
                className="font-semibold leading-tight mb-2"
                style={{ color: "rgba(255,255,255,0.95)", fontFamily: "'Playfair Display', Georgia, serif", fontSize: "clamp(1.4rem, 3vw, 2rem)" }}
              >
                {slide.label}
              </p>
              <p className="text-sm font-medium leading-relaxed" style={{ color: "rgba(255,255,255,0.60)" }}>{slide.desc}</p>
            </div>
            <div
              className="rounded-xl overflow-hidden"
              style={{ boxShadow: i === activeIdx ? "0 8px 40px rgba(0,0,0,0.35)" : "0 2px 12px rgba(0,0,0,0.15)", border: "1px solid rgba(255,255,255,0.12)" }}
            >
              <img
                src={slide.img}
                alt={slide.label}
                className="w-full h-auto block"
                style={{ maxHeight: "460px", objectFit: "cover", objectPosition: "top", display: "block" }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Dot indicators */}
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
              background: i === activeIdx ? "#7aa5e0" : "rgba(255,255,255,0.25)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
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

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadEmail, setUploadEmail] = useState("");
  const [uploadState, setUploadState] = useState<FlowState>("idle");
  const [uploadError, setUploadError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkModalEmail, setLinkModalEmail] = useState("");
  const [linkModalState, setLinkModalState] = useState<FlowState>("idle");
  const [linkModalError, setLinkModalError] = useState("");

  const [heroEmail, setHeroEmail] = useState("");
  const [heroState, setHeroState] = useState<FlowState>("idle");
  const [heroError, setHeroError] = useState("");

  const [bottomEmail, setBottomEmail] = useState("");
  const [bottomState, setBottomState] = useState<FlowState>("idle");
  const [bottomError, setBottomError] = useState("");

  const [, navigate] = useLocation();

  const { enterGuestMode, openAuthModal } = useAuth();

  function handleAccountCta() {
    try {
      posthog.capture("landing_cta_clicked");
      const fbq = typeof window !== "undefined"
        ? (window as unknown as Record<string, unknown>)["fbq"] as ((...args: unknown[]) => void) | undefined
        : undefined;
      fbq?.("track", "Lead");
    } catch { /* analytics shouldn't break CTA */ }
    openAuthModal();
  }

  const [earlyAccessOpen, setEarlyAccessOpen] = useState(false);
  const [earlyAccessYourName, setEarlyAccessYourName] = useState("");
  const [earlyAccessPartnerName, setEarlyAccessPartnerName] = useState("");
  const [earlyAccessEmail, setEarlyAccessEmail] = useState("");
  const [earlyAccessState, setEarlyAccessState] = useState<FlowState>("idle");
  const [earlyAccessError, setEarlyAccessError] = useState("");

  const [showVideoOverlay, setShowVideoOverlay] = useState(true);
  const explainerVideoRef = useRef<HTMLVideoElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = heroVideoRef.current;
    if (!el) return;
    const play = () => { el.muted = true; el.play().catch(() => {}); };
    if (document.readyState === "complete") { play(); }
    else { window.addEventListener("load", play, { once: true }); }
  }, []);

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

  async function handleHeroSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!heroEmail) { setHeroError("Please enter your email address."); return; }
    setHeroState("loading");
    setHeroError("");
    try {
      const res = await fetch("/api/send-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: heroEmail }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }
      setHeroState("success");
    } catch (err) {
      setHeroState("error");
      setHeroError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  async function handleBottomSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bottomEmail) { setBottomError("Please enter your email address."); return; }
    setBottomState("loading");
    setBottomError("");
    try {
      const res = await fetch("/api/send-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: bottomEmail }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }
      setBottomState("success");
    } catch (err) {
      setBottomState("error");
      setBottomError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  function openEarlyAccess() {
    posthog.capture("clicked_try_for_free");
    if (typeof window !== "undefined" && (window as unknown as Record<string, unknown>)["fbq"]) {
      ((window as unknown as Record<string, unknown>)["fbq"] as (...args: unknown[]) => void)("track", "InitiateCheckout");
    }
    setEarlyAccessYourName("");
    setEarlyAccessPartnerName("");
    setEarlyAccessEmail("");
    setEarlyAccessState("idle");
    setEarlyAccessError("");
    setEarlyAccessOpen(true);
  }

  async function handleEarlyAccessSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!earlyAccessYourName.trim()) { setEarlyAccessError("Please enter your name."); return; }
    if (!earlyAccessPartnerName.trim()) { setEarlyAccessError("Please enter your partner's name."); return; }
    setEarlyAccessState("loading");
    setEarlyAccessError("");
    // Optionally send email in background — don't block on it
    if (earlyAccessEmail.trim()) {
      fetch("/api/send-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: earlyAccessEmail.trim() }),
      }).catch(() => {});
    }
    enterGuestMode(earlyAccessYourName.trim(), earlyAccessPartnerName.trim());
    setEarlyAccessOpen(false);
    navigate("/home");
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground font-sans selection:bg-primary/20 selection:text-primary">

      {/* Navigation */}
      <header className={`sticky top-0 z-50 transition-all duration-300 ${isScrolled ? "bg-background/80 backdrop-blur-md border-b border-[hsl(35,25%,87%)]" : "bg-transparent py-2"}`}>
        <div className="max-w-6xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex flex-col items-center leading-none gap-0.5">
            <span style={{ fontFamily: "'Marcellus', Georgia, serif", color: "#4A7AC7", fontSize: "2.4rem", fontWeight: 400, lineHeight: 1 }}>
              Unveil
            </span>
            <span style={{ fontSize: "0.6rem", fontWeight: 600, letterSpacing: "0.05em", color: "hsl(220, 10%, 60%)", marginLeft: "6px" }}>
              WEDDING PLANNER
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleAccountCta}
              className="text-sm font-semibold text-white shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5"
              style={{ backgroundColor: "#3d5fa0", borderRadius: "8px", padding: "8px 20px" }}
            >
              Try for free
            </button>
          </div>
        </div>
      </header>

      {/* Hero — blue gradient */}
      <div
        className="w-full flex flex-col items-center"
        style={{
          background: "linear-gradient(160deg, hsl(220, 42%, 18%) 0%, hsl(218, 48%, 24%) 50%, hsl(215, 44%, 20%) 100%)",
        }}
      >
        <div className="w-full flex flex-col items-center justify-center text-center px-6 pt-20 pb-10">
          <h1
            className="text-4xl md:text-5xl lg:text-6xl font-semibold leading-[1.15] mb-5 text-white"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Don't overpay for your wedding.
          </h1>
          <p className="text-lg md:text-xl leading-relaxed max-w-2xl font-medium mb-10" style={{ color: "rgba(255,255,255,0.75)" }}>
            Couples who plan with Unveil save thousands — with real price benchmarks, hidden fee detection, and a clear budget built around your vision.
          </p>

          {/* Expanded Venue Comparison Card */}
          <div
            className="w-full max-w-4xl mx-auto mb-10 rounded-2xl overflow-hidden text-left"
            style={{
              background: "hsl(36, 55%, 98%)",
              border: "1px solid hsl(35, 25%, 87%)",
              boxShadow: "0 24px 80px -12px rgba(0,0,0,0.55), 0 4px 20px -4px rgba(0,0,0,0.3)",
            }}
          >
            {/* App chrome / title bar */}
            <div
              className="px-5 py-3 flex items-center gap-3 border-b"
              style={{ background: "hsl(220, 38%, 16%)", borderColor: "rgba(255,255,255,0.08)" }}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ background: "#ff5f57" }} />
                <div className="w-3 h-3 rounded-full" style={{ background: "#febc2e" }} />
                <div className="w-3 h-3 rounded-full" style={{ background: "#28c840" }} />
              </div>
              <div className="flex-1 flex items-center justify-center gap-2">
                <FileText className="h-3.5 w-3.5" style={{ color: "rgba(255,255,255,0.5)" }} />
                <span className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.6)", fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif" }}>
                  Unveil — Venue Quote Analysis
                </span>
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                style={{ background: "hsl(220, 65%, 55%, 0.2)", color: "#7aaeff", border: "1px solid hsl(220,65%,55%)/30" }}
              >
                <ShieldCheck className="h-2.5 w-2.5" />
                Analyzed
              </span>
            </div>

            {/* AI Insight banner */}
            <div
              className="px-6 py-3.5 flex items-start gap-3 border-b"
              style={{ background: "hsl(38, 95%, 96%)", borderColor: "hsl(38, 60%, 85%)" }}
            >
              <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(38, 80%, 42%)" }} />
              <div>
                <span className="text-xs font-bold block mb-0.5" style={{ color: "hsl(38, 70%, 30%)" }}>
                  AI detected hidden fees in 2 of 3 quotes
                </span>
                <span className="text-xs" style={{ color: "hsl(38, 50%, 40%)" }}>
                  True costs run 18–24% higher than the quoted prices — Grand Ballroom buries a 22% service charge in fine print.
                </span>
              </div>
            </div>

            {/* Comparison grid */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(35, 25%, 87%)" }}>
                    <th className="px-5 py-3 text-left text-xs font-semibold w-36" style={{ color: "hsl(220, 10%, 55%)", background: "hsl(36, 45%, 95%)" }}>
                      Line item
                    </th>
                    {[
                      { name: "Grand Ballroom", badge: "High fees", badgeBg: "hsl(0, 70%, 92%)", badgeColor: "hsl(0, 55%, 38%)", highlight: false },
                      { name: "Garden Estate", badge: "Best value", badgeBg: "hsl(142, 60%, 88%)", badgeColor: "hsl(142, 50%, 28%)", highlight: true },
                      { name: "The Loft at Vine", badge: "Hidden fees", badgeBg: "hsl(38, 90%, 90%)", badgeColor: "hsl(38, 65%, 35%)", highlight: false },
                    ].map((venue) => (
                      <th
                        key={venue.name}
                        className="px-5 py-3 text-center"
                        style={{
                          background: venue.highlight ? "hsl(220, 65%, 55%, 0.06)" : "hsl(36, 45%, 95%)",
                          borderLeft: "1px solid hsl(35, 25%, 87%)",
                        }}
                      >
                        <div className="flex flex-col items-center gap-1.5">
                          <span className="text-xs font-bold" style={{ color: "hsl(220, 38%, 18%)", fontFamily: "'Playfair Display', Georgia, serif" }}>
                            {venue.name}
                          </span>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ background: venue.badgeBg, color: venue.badgeColor }}
                          >
                            {venue.badge}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      label: "Venue rental",
                      values: ["$9,500", "$7,200", "$8,800"],
                      flagged: [false, false, false],
                      muted: true,
                    },
                    {
                      label: "F&B minimum",
                      values: ["$3,000", "$2,500", "$2,800"],
                      flagged: [false, false, false],
                      muted: true,
                    },
                    {
                      label: "Service fee",
                      values: ["+22% ($2,090)", "+10% ($720)", "+18% ($2,088)"],
                      flagged: [true, false, true],
                      muted: false,
                      note: "Over 15% is above market rate",
                    },
                    {
                      label: "Tax",
                      values: ["+4% ($464)", "+3% ($216)", "+3% ($348)"],
                      flagged: [false, false, false],
                      muted: true,
                    },
                    {
                      label: "Parking",
                      values: ["$500", "Included", "$400"],
                      flagged: [true, false, true],
                      muted: false,
                      note: "Often negotiable or waivable",
                    },
                    {
                      label: "Ceremony fee",
                      values: ["$800", "$600", "$0"],
                      flagged: [false, false, false],
                      muted: true,
                    },
                  ].map((row, ri) => (
                    <tr
                      key={ri}
                      style={{ borderBottom: "1px solid hsl(35, 20%, 91%)" }}
                    >
                      <td className="px-5 py-3" style={{ background: "hsl(36, 45%, 97%)" }}>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium" style={{ color: "hsl(220, 20%, 40%)" }}>{row.label}</span>
                          {row.note && (
                            <span className="text-[10px] italic" style={{ color: "hsl(38, 60%, 45%)" }}>⚠</span>
                          )}
                        </div>
                        {row.note && (
                          <span className="text-[10px]" style={{ color: "hsl(38, 55%, 48%)" }}>{row.note}</span>
                        )}
                      </td>
                      {row.values.map((val, vi) => (
                        <td
                          key={vi}
                          className="px-5 py-3 text-center"
                          style={{
                            background: vi === 1 ? "hsl(220, 65%, 55%, 0.04)" : "transparent",
                            borderLeft: "1px solid hsl(35, 25%, 87%)",
                          }}
                        >
                          <span
                            className="text-xs font-medium flex items-center justify-center gap-1"
                            style={{
                              color: row.flagged[vi]
                                ? "hsl(38, 65%, 40%)"
                                : vi === 1
                                ? "#4A7AC7"
                                : "hsl(220, 30%, 30%)",
                            }}
                          >
                            {row.flagged[vi] && <AlertTriangle className="h-3 w-3 flex-shrink-0" />}
                            {val}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}

                  {/* True cost row */}
                  <tr style={{ borderTop: "2px solid hsl(35, 25%, 82%)" }}>
                    <td className="px-5 py-4" style={{ background: "hsl(36, 45%, 94%)" }}>
                      <span className="text-xs font-bold" style={{ color: "hsl(220, 38%, 16%)" }}>True cost</span>
                    </td>
                    {[
                      { val: "$16,354", highlight: false },
                      { val: "$11,236", highlight: true },
                      { val: "$14,436", highlight: false },
                    ].map((cell, i) => (
                      <td
                        key={i}
                        className="px-5 py-4 text-center"
                        style={{
                          background: i === 1 ? "hsl(220, 65%, 55%, 0.08)" : "hsl(36, 45%, 94%)",
                          borderLeft: "1px solid hsl(35, 25%, 87%)",
                        }}
                      >
                        <span
                          className="text-sm font-bold"
                          style={{ color: cell.highlight ? "#4A7AC7" : "hsl(220, 38%, 18%)" }}
                        >
                          {cell.val}
                        </span>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Savings footer */}
            <div
              className="px-6 py-4 flex items-center justify-between"
              style={{ background: "hsl(142, 48%, 28%)", borderTop: "1px solid hsl(142, 40%, 40%)" }}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-white flex-shrink-0" />
                <span className="text-xs font-bold tracking-wide text-white">Potential savings by choosing Garden Estate</span>
              </div>
              <span className="text-base font-bold text-white">$5,118</span>
            </div>

            {/* Negotiation tip */}
            <div
              className="px-6 py-3.5 flex items-start gap-3"
              style={{ background: "hsl(220, 50%, 96%)", borderTop: "1px solid hsl(220, 30%, 88%)" }}
            >
              <Lightbulb className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "#4A7AC7" }} />
              <span className="text-xs" style={{ color: "hsl(220, 38%, 30%)" }}>
                <strong>Negotiation tip:</strong> Ask Grand Ballroom to cap their service fee at 15% — that alone could save you ~$875 and brings them closer to Garden Estate's true cost.
              </span>
            </div>
          </div>

          <button
            onClick={handleAccountCta}
            className="text-sm font-semibold shadow-lg hover:shadow-xl transition-all hover:-translate-y-0.5 active:translate-y-0"
            style={{ backgroundColor: "#fff", color: "#1a1a1a", borderRadius: "8px", padding: "12px 32px", letterSpacing: "0.01em" }}
          >
            Try for free
          </button>
        </div>

        <div className="w-full max-w-4xl mx-auto px-6 pb-20">
          <div
            className="relative w-full rounded-2xl overflow-hidden"
            style={{
              boxShadow: "0 8px 48px rgba(0,0,0,0.45)",
              border: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <video
              ref={heroVideoRef}
              src={heroVideo}
              poster={heroPoster}
              playsInline
              muted
              loop
              className="w-full block"
              style={{ display: "block", background: "#111" }}
            />
          </div>
        </div>
      </div>

      <main className="flex-1">

        {/* How it works */}
        <section className="relative pt-16 pb-0 overflow-hidden">
          <div className="max-w-5xl mx-auto px-6 lg:px-8 text-center animate-in fade-in slide-in-from-bottom-8 duration-1000 fill-mode-both">
            <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "hsl(220, 10%, 60%)" }}>How it works</p>
            <h2
              className="text-2xl md:text-3xl font-semibold mb-8"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
            >
              Everything you need to plan proactively
            </h2>
            <div className="grid md:grid-cols-3 gap-5 mb-12 text-left animate-in fade-in slide-in-from-bottom-6 duration-1000 delay-100 fill-mode-both">
              {[
                {
                  num: "1", label: "Plan", accent: "#4A7AC7",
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
                onClick={handleAccountCta}
                className="h-14 rounded-2xl px-10 text-sm font-bold text-white shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5"
                style={{ backgroundColor: "#3d5fa0" }}
              >
                Try for free
              </button>
              <p className="mt-3 text-sm text-muted-foreground font-medium">Join couples already getting clarity on pricing, vendors, and what to do first.</p>
            </div>
          </div>
        </section>

        {/* Product Preview Carousel */}
        <section className="py-16 md:py-20 overflow-hidden" style={{ background: "hsl(220, 38%, 16%)" }}>
          <ProductCarousel />
        </section>

        {/* Fair Deal Callout */}
        <section className="py-20 md:py-24" style={{ background: "hsl(36, 45%, 94%)" }}>
          <div className="max-w-3xl mx-auto px-6 lg:px-8 text-center">
            <p className="text-xs font-bold tracking-widest uppercase mb-5" style={{ color: "#4A7AC7" }}>
              For couples who don't want to overpay
            </p>
            <h2
              className="text-4xl md:text-5xl lg:text-6xl font-semibold leading-[1.12] mb-6"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
            >
              Most couples overpay for their wedding.{" "}
              <span style={{ fontStyle: "italic", color: "#4A7AC7" }}>You don't have to.</span>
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
                <div className="px-6 py-4 text-sm font-bold text-center" style={{ background: "#3d5fa0", color: "#fff" }}>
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
                <div
                  key={i}
                  className="grid grid-cols-2 border-t"
                  style={{ borderColor: "hsl(35, 25%, 87%)" }}
                >
                  <div className="flex items-center gap-3 px-5 py-4" style={{ background: i % 2 === 0 ? "hsl(36, 55%, 97%)" : "hsl(36, 45%, 94%)" }}>
                    <span className="flex-shrink-0 text-base" style={{ color: "#3d5fa0" }}>✓</span>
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

        {/* Testimonials */}
        <section className="py-20 md:py-24 bg-background relative overflow-hidden">
          <div className="absolute top-1/2 right-0 w-1/2 h-[600px] bg-gradient-to-l from-[hsl(38,60%,60%)]/6 to-transparent -translate-y-1/2 rounded-l-full blur-[120px] -z-10 pointer-events-none" />
          <div className="max-w-4xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-10">
              <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "hsl(220, 10%, 60%)" }}>What couples are saying</p>
              <h2
                className="text-2xl md:text-3xl font-semibold"
                style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
              >
                Real savings, real couples
              </h2>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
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
            <p className="text-sm font-semibold mb-12" style={{ color: "#4A7AC7" }}>— Kajal, Elise, Jhanvi & Ari</p>

            <div className="max-w-sm mx-auto">
              <div className="relative rounded-2xl overflow-hidden shadow-xl border" style={{ borderColor: "hsl(35, 25%, 87%)" }}>
                <video
                  ref={explainerVideoRef}
                  src={explainerVideo}
                  controls={!showVideoOverlay}
                  playsInline
                  className="w-full"
                  style={{ display: "block", background: "#111" }}
                />
                {showVideoOverlay && (
                  <button
                    onClick={() => {
                      setShowVideoOverlay(false);
                      setTimeout(() => explainerVideoRef.current?.play(), 50);
                    }}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-3 w-full h-full transition-opacity hover:opacity-90"
                    style={{ background: "rgba(10,10,20,0.52)" }}
                    aria-label="Play video"
                  >
                    <div
                      className="flex items-center justify-center rounded-full shadow-lg"
                      style={{ width: "68px", height: "68px", background: "rgba(255,255,255,0.18)", border: "2px solid rgba(255,255,255,0.55)" }}
                    >
                      <Play className="w-7 h-7 fill-white text-white ml-1" />
                    </div>
                    <span
                      className="text-base font-semibold tracking-wide"
                      style={{ color: "rgba(255,255,255,0.92)", fontFamily: "'Playfair Display', Georgia, serif", fontStyle: "italic" }}
                    >
                      Hear our story
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* What we stand for */}
          <div className="mt-20 max-w-2xl mx-auto px-2">
            <h3
              className="text-2xl md:text-3xl font-semibold text-center mb-12"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: "hsl(220, 38%, 18%)" }}
            >
              What we stand for
            </h3>
            <div className="flex flex-col divide-y" style={{ borderTop: "1px solid hsl(35, 20%, 86%)", borderBottom: "1px solid hsl(35, 20%, 86%)" }}>
              {[
                { title: "Radical transparency", body: "Real pricing data, no vendor kickbacks, no hidden agendas. We tell you what things actually cost." },
                { title: "Earned confidence", body: "We don't just hand you a checklist. We give you the context to make decisions you feel good about." },
                { title: "Respect for your intelligence", body: "You're capable of planning your own wedding. We're just the resource you deserved from the start." },
                { title: "Honest simplicity", body: "Clear answers over comprehensive noise." },
              ].map(({ title, body }) => (
                <div key={title} className="py-6 flex flex-col sm:flex-row sm:gap-8 gap-1.5">
                  <p
                    className="text-sm font-semibold sm:w-44 flex-shrink-0"
                    style={{ color: "hsl(220, 38%, 22%)", fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {title}
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: "hsl(220, 15%, 45%)" }}>
                    {body}
                  </p>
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
              For savvy couples who want to get the most value for their money.
            </h2>
            <div className="mx-auto mb-8 w-12 h-0.5 rounded-full" style={{ backgroundColor: "hsl(38, 60%, 55%)" }} />
            <p className="text-muted-foreground text-lg mb-10 font-medium">
              We make it easy to break down any quote, get answers from real experts, and know exactly what you're walking into — before you sign anything.
            </p>
            <button
              onClick={handleAccountCta}
              className="h-14 rounded-2xl px-10 text-sm font-bold text-white shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5"
              style={{ backgroundColor: "#3d5fa0" }}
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
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-[#4A7AC7] transition-colors"
            >
              <InstagramIcon />
              <span>Instagram</span>
            </a>
            <a
              href="https://www.tiktok.com/@tryunveil"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-[#4A7AC7] transition-colors"
            >
              <TikTokIcon />
              <span>TikTok</span>
            </a>
          </div>
          <div className="flex justify-center">
            <span style={{ fontFamily: "'Marcellus', Georgia, serif", color: "#4A7AC7", fontSize: "1.6rem", fontWeight: 400, lineHeight: 1 }}>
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

      {/* Early Access Modal */}
      <Modal open={earlyAccessOpen} onClose={() => { setEarlyAccessOpen(false); setEarlyAccessState("idle"); setEarlyAccessError(""); }}>
        {earlyAccessState === "success" ? (
          <div className="py-2" />
        ) : (
          <>
            <h2 className="text-2xl font-semibold text-foreground mb-1" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
              Let's get started
            </h2>
            <p className="text-sm text-muted-foreground font-medium mb-6">
              Tell us who's getting married and we'll take you straight to your planning space.
            </p>
            <form onSubmit={handleEarlyAccessSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="early-access-your-name" className="font-semibold text-sm">Your name</Label>
                  <Input
                    id="early-access-your-name"
                    type="text"
                    placeholder="Alex"
                    value={earlyAccessYourName}
                    onChange={(e) => { setEarlyAccessYourName(e.target.value); setEarlyAccessError(""); }}
                    className="h-12 rounded-xl text-base"
                    style={{ borderColor: "hsl(35, 25%, 83%)", background: "hsl(36, 55%, 98%)" }}
                    disabled={earlyAccessState === "loading"}
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="early-access-partner-name" className="font-semibold text-sm">Partner's name</Label>
                  <Input
                    id="early-access-partner-name"
                    type="text"
                    placeholder="Jordan"
                    value={earlyAccessPartnerName}
                    onChange={(e) => { setEarlyAccessPartnerName(e.target.value); setEarlyAccessError(""); }}
                    className="h-12 rounded-xl text-base"
                    style={{ borderColor: "hsl(35, 25%, 83%)", background: "hsl(36, 55%, 98%)" }}
                    disabled={earlyAccessState === "loading"}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="early-access-email" className="font-semibold text-sm">
                  Email <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="early-access-email"
                  type="email"
                  placeholder="you@example.com"
                  value={earlyAccessEmail}
                  onChange={(e) => { setEarlyAccessEmail(e.target.value); setEarlyAccessError(""); }}
                  className="h-12 rounded-xl text-base"
                  style={{ borderColor: "hsl(35, 25%, 83%)", background: "hsl(36, 55%, 98%)" }}
                  disabled={earlyAccessState === "loading"}
                />
                <p className="text-xs text-muted-foreground pt-0.5">Get a link to come back later.</p>
              </div>
              {earlyAccessError && <p className="text-sm text-destructive font-medium">{earlyAccessError}</p>}
              <Button
                type="submit"
                disabled={earlyAccessState === "loading"}
                className="w-full h-12 rounded-xl text-white font-semibold text-base shadow-md"
                style={{ backgroundColor: "#4A7AC7" }}
              >
                {earlyAccessState === "loading" ? "Starting…" : "Start planning →"}
              </Button>
            </form>
          </>
        )}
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
            <Button className="mt-2 rounded-full px-6 text-white" style={{ backgroundColor: "#4A7AC7" }} onClick={() => handleUploadOpenChange(false)}>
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
            <Button type="submit" disabled={uploadState === "loading"} className="w-full h-11 rounded-xl text-white font-semibold" style={{ backgroundColor: "#4A7AC7" }}>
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
            <Button className="mt-2 rounded-full px-6 text-white" style={{ backgroundColor: "#4A7AC7" }} onClick={() => handleLinkModalOpenChange(false)}>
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
            <Button type="submit" disabled={linkModalState === "loading"} className="w-full h-11 rounded-xl text-white font-semibold" style={{ backgroundColor: "#4A7AC7" }}>
              {linkModalState === "loading" ? "Sending…" : "Send me the link"}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
