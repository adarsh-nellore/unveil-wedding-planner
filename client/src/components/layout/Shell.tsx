import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, FileText, Sparkles, Library,
  ClipboardList, ChevronLeft, ChevronRight, MessageSquare, Send, X,
  LogOut, UserPlus, ArrowRight, NotebookPen, Users, Building2, Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { OnboardingTour } from "@/components/OnboardingTour";
import { GoogleConnect } from "@/components/GoogleConnect";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

// ─── Shell Component ───────────────────────────────────────────────────────────

export function Shell({ children, hideSidebar = false }: { children: React.ReactNode; hideSidebar?: boolean }) {
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [hiddenLinks, setHiddenLinks] = useState<string[]>(() => {
    try {
      const seeded = localStorage.getItem("wedagent_hidden_nav_seeded");
      const stored = localStorage.getItem("wedagent_hidden_nav");
      if (!seeded && stored === null) {
        // First run: tuck Notes, Guest List, Vendors into the "Hidden pages" expander.
        const defaults = ["/notes", "/guests", "/vendors"];
        localStorage.setItem("wedagent_hidden_nav", JSON.stringify(defaults));
        localStorage.setItem("wedagent_hidden_nav_seeded", "1");
        return defaults;
      }
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [showHidden, setShowHidden] = useState(false);
  const { user, logoutMutation, isDemoMode, openAuthModal } = useAuth();
  const { toast } = useToast();

  const [feedback, setFeedback] = useState("");

  const handleSendClick = () => {
    const trimmed = feedback.trim();
    if (!trimmed) return;
    const subject = encodeURIComponent("Unveil feedback");
    const body = encodeURIComponent(trimmed);
    window.location.href = `mailto:hello@try-unveil.com?subject=${subject}&body=${body}`;
    setFeedback("");
    toast({
      title: "Opening your email…",
      description: "Your default mail app should open with the feedback prefilled.",
    });
  };

  useEffect(() => {
    localStorage.setItem("wedagent_hidden_nav", JSON.stringify(hiddenLinks));
  }, [hiddenLinks]);

  // Desktop right-side chat panel
  const [chatPanelOpen, setChatPanelOpen] = useState(false);

  // Mobile bottom drawer
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! I'm your Unveil AI assistant. Ask me anything about your wedding budget, vendor negotiations, or planning timeline.",
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const links = [
    { href: "/dashboard", label: "Budget Dashboard", icon: LayoutDashboard },
    { href: "/quote-normalizer", label: "Quote Analysis", icon: FileText },
    { href: "/planning", label: "Tasks", icon: ClipboardList },
    // Vendors, Guest List, and Notes are intentionally hidden from the nav for now.
    // Routes are still mounted in App.tsx if someone hits them directly.
    // { href: "/vendors", label: "Vendors", icon: Building2 },
    // { href: "/guests", label: "Guest List", icon: Users },
    // { href: "/notes", label: "Notes", icon: NotebookPen },
  ];

  // Secondary group: pinned at the bottom of the primary nav block (set apart
  // from the main destinations but always accessible).
  const secondaryLinks = [
    { href: "/quotes", label: "Quote Library", icon: Library },
  ];

  const sendMessage = async (targetInput?: string) => {
    const text = (targetInput ?? chatInput).trim();
    if (!text || isStreaming) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", text };
    const aiMsgId = (Date.now() + 1).toString();
    const aiMsg: ChatMessage = { id: aiMsgId, role: "assistant", text: "" };

    setChatMessages((prev) => [...prev, userMsg, aiMsg]);
    setChatInput("");
    setIsStreaming(true);

    try {
      const history = [...chatMessages, userMsg].map((m) => ({
        role: m.role,
        content: m.text,
      }));

      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, page: location }),
      });

      if (!response.ok || !response.body) {
        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, text: "Sorry, I couldn't connect to the AI right now. Please try again." }
              : m
          )
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6).trim();
          if (data === "[DONE]") break;
          try {
            const { text: delta } = JSON.parse(data) as { text: string };
            setChatMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId ? { ...m, text: m.text + delta } : m
              )
            );
          } catch { /* skip malformed chunks */ }
        }
      }
    } catch {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? { ...m, text: "Sorry, something went wrong. Please try again." }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
    }
  };

  // ── Chat UI (reused in panel & drawer) ──────────────────────────────────────
  const ChatMessages = () => (
    <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
      {chatMessages.map((msg) => (
        <div
          key={msg.id}
          className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}
        >
          <div
            className={cn(
              "max-w-[85%] rounded-2xl px-3 py-2.5 text-sm leading-relaxed",
              msg.role === "user"
                ? "bg-blue-soft text-foreground rounded-br-sm"
                : "bg-muted text-foreground rounded-bl-sm border border-border"
            )}
          >
            {msg.text === "" && isStreaming ? (
              <span className="flex gap-1 items-center py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:300ms]" />
              </span>
            ) : (
              msg.text
            )}
          </div>
        </div>
      ))}
      <div ref={messagesEndRef} />
    </div>
  );

  const ChatInput = ({ onSend }: { onSend: () => void }) => (
    <div className="p-3 border-t border-border">
      <div className="flex gap-2">
        <Input
          placeholder="Ask about your wedding..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !isStreaming) onSend(); }}
          className="flex-1 text-sm h-9"
          disabled={isStreaming}
        />
        <Button size="icon" onClick={onSend} className="rounded-full shrink-0 h-9 w-9" disabled={isStreaming}>
          <Send className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );

  return (
    <div className="h-screen overflow-hidden bg-background flex text-foreground">
      {/* ── Onboarding Tour ── */}
      <OnboardingTour />

      {/* ── Left Sidebar ── */}
      {!hideSidebar && (
      <aside
        className={cn(
          "border-r border-border bg-card hidden md:flex flex-col transition-all duration-200",
          collapsed ? "w-16" : "w-56"
        )}
      >
        {/* Logo */}
        <div className={cn("p-4 flex items-center", collapsed ? "justify-center" : "px-5")}>
          <Link href="/" className="flex items-center text-blue">
            <span style={{ fontFamily: "'Marcellus', Georgia, serif", fontSize: collapsed ? "1.1rem" : "1.4rem" }}>
              {collapsed ? "U" : "Unveil"}
            </span>
          </Link>
        </div>

        {/* Nav links */}
        <nav className={cn("flex-1 space-y-1 overflow-y-auto", collapsed ? "px-2" : "px-3")}>
          {links
            .filter((link) => !hiddenLinks.includes(link.href))
            .map((link) => {
              const active = location === link.href;
              const Icon = link.icon;
              return (
                <div key={link.href} className="relative group/nav">
                  <Link
                    href={link.href}
                    className={cn(
                      "flex items-center rounded-md transition-colors",
                      collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-2 pr-7",
                      active
                        ? "bg-blue/10 text-blue font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                    title={collapsed ? link.label : undefined}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="font-medium text-sm">{link.label}</span>}
                  </Link>
                  {!collapsed && (
                    <button
                      onClick={() => setHiddenLinks((prev) => [...prev, link.href])}
                      className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/nav:opacity-100 p-1 rounded text-muted-foreground/50 hover:text-muted-foreground transition-all"
                      title={`Hide ${link.label}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}

          {/* Secondary nav group — set apart with a subtle divider so it lives
              outside the main destinations but stays one click away. */}
          <div className={cn("pt-3 mt-3 border-t border-border/60", collapsed && "mx-1")}>
            {secondaryLinks.map((link) => {
              const active = location === link.href;
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center rounded-md transition-colors",
                    collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-2",
                    active
                      ? "bg-blue/10 text-blue font-medium"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                  title={collapsed ? link.label : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="font-medium text-sm">{link.label}</span>}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Show hidden pages */}
        {!collapsed && hiddenLinks.length > 0 && (
          <div className="px-3 pb-2">
            <button
              onClick={() => setShowHidden((v) => !v)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors w-full text-left px-3 py-1.5"
            >
              {showHidden ? "▴" : "▾"} Hidden pages ({hiddenLinks.length})
            </button>
            {showHidden && (
              <div className="mt-1 space-y-0.5">
                {hiddenLinks.map((href) => {
                  const link = links.find((l) => l.href === href);
                  if (!link) return null;
                  return (
                    <div key={href} className="flex items-center justify-between px-3 py-1 rounded hover:bg-muted/50">
                      <span className="text-xs text-muted-foreground">{link.label}</span>
                      <button
                        onClick={() => setHiddenLinks((prev) => prev.filter((h) => h !== href))}
                        className="text-xs text-primary hover:text-primary/80 transition-colors p-0.5"
                        title={`Restore ${link.label}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Feedback */}
        {!collapsed && (
          <div className="px-4 py-3 border-t border-border space-y-2">
            <p className="text-xs font-semibold text-foreground">Feedback</p>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="What would make this better?"
              rows={3}
              className="w-full text-xs rounded-md border border-border bg-background p-2 resize-none focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              type="button"
              onClick={handleSendClick}
              disabled={!feedback.trim()}
              className="w-full text-xs font-medium px-3 py-1.5 rounded-md bg-primary text-primary-foreground transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Send
            </button>
          </div>
        )}

        {/* Bottom: user + collapse */}
        <div className={cn("p-4 border-t border-border space-y-2", collapsed ? "flex flex-col items-center" : "")}>
          {isDemoMode ? (
            <>
              {!collapsed && (
                <p className="text-xs text-muted-foreground px-1">Viewing demo</p>
              )}
              <button
                onClick={openAuthModal}
                className={cn(
                  "flex items-center gap-2 text-xs font-semibold text-white rounded-md px-3 py-2 transition-all hover:opacity-90 w-full",
                  collapsed ? "justify-center px-2" : ""
                )}
                style={{ backgroundColor: "hsl(216 54% 54%)" }}
                title="Create an account"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Create an account</span>}
              </button>
            </>
          ) : (
            <>
              {!collapsed && user && (
                <p className="text-xs text-muted-foreground truncate px-1">
                  {user.yourName && user.partnerName ? (
                    <span className="font-medium text-foreground">{user.yourName} & {user.partnerName}</span>
                  ) : user.yourName ? (
                    <span className="font-medium text-foreground">{user.yourName}</span>
                  ) : (
                    <>Signed in as <span className="font-medium text-foreground">{user.username}</span></>
                  )}
                </p>
              )}
              {!collapsed && <GoogleConnect compact />}
              <button
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                className="flex items-center gap-2 text-xs text-muted-foreground hover:text-destructive transition-colors w-full"
                title="Log out"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Log out</span>}
              </button>
            </>
          )}

          <button
            onClick={() => setCollapsed((v) => !v)}
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed
              ? <ChevronRight className="w-4 h-4" />
              : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Collapse</span>
                </>
              )
            }
          </button>
        </div>
      </aside>
      )}

      {/* ── Main Content ── */}
      <main 
        className={cn(
          "flex-1 overflow-y-auto relative min-w-0 transition-all duration-200",
          chatPanelOpen ? "md:mr-72" : "md:mr-10"
        )}
      >
        {/* Demo mode top bar (desktop) */}
        {isDemoMode && (
          <div className="hidden md:flex sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border items-center justify-between px-6 py-2">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Demo mode</span> — explore the app freely
            </p>
            <Button
              size="sm"
              className="rounded-full px-5 gap-1.5 text-white border-0"
              style={{ backgroundColor: "hsl(216 54% 54%)" }}
              onClick={openAuthModal}
            >
              Create account <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        {/* Mobile header */}
        <div className="md:hidden p-4 border-b border-border bg-card flex justify-between items-center">
          <Link href="/" className="text-blue" style={{ fontFamily: "'Marcellus', Georgia, serif", fontSize: "1.4rem" }}>
            Unveil
          </Link>
          <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
            {isDemoMode ? (
              <button
                onClick={openAuthModal}
                className="flex items-center gap-1 font-semibold"
                style={{ color: "hsl(216 54% 54%)" }}
              >
                Create account <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                <button
                  onClick={() => setMobileDrawerOpen(true)}
                  className="flex items-center gap-1.5 hover:text-foreground transition-colors"
                  title="Open AI chat"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
                <button
                  onClick={() => logoutMutation.mutate()}
                  disabled={logoutMutation.isPending}
                  className="flex items-center gap-1 hover:text-destructive transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="sr-only">Log out</span>
                </button>
              </>
            )}
          </div>
        </div>

        {children}
      </main>

      {/* ── Right Chat Panel (desktop) ── */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-l border-border bg-card transition-all duration-200 fixed right-0 top-0 bottom-0 z-30",
          chatPanelOpen ? "w-72" : "w-10"
        )}
      >
        {chatPanelOpen ? (
          <>
            {/* Panel header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-blue flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-primary-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-primary leading-tight" style={{ fontFamily: "'Marcellus', Georgia, serif" }}>Unveil AI</p>
                  <p className="text-[10px] text-muted-foreground">Your planning assistant</p>
                </div>
              </div>
              <button
                onClick={() => setChatPanelOpen(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Collapse chat"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <ChatMessages />

            {/* Input */}
            <ChatInput onSend={() => sendMessage()} />
          </>
        ) : (
          /* Collapsed tab */
          <button
            onClick={() => setChatPanelOpen(true)}
            className="flex-1 flex flex-col items-center justify-center gap-2 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors"
            title="Open AI chat"
          >
            <MessageSquare className="w-4 h-4" />
            <ChevronLeft className="w-3 h-3" />
          </button>
        )}
      </aside>

      {/* ── Mobile Chat Drawer ── */}
      <Drawer open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen} direction="bottom">
        <DrawerContent className="max-h-[80vh] flex flex-col">
          <DrawerHeader className="border-b border-border pb-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-primary-foreground" />
              </div>
              <div>
                <DrawerTitle className="text-base" style={{ fontFamily: "'Marcellus', Georgia, serif" }}>Unveil AI</DrawerTitle>
                <p className="text-xs text-muted-foreground">Your wedding planning assistant</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setMobileDrawerOpen(false)} className="rounded-full">
              <X className="w-4 h-4" />
            </Button>
          </DrawerHeader>
          <ChatMessages />
          <ChatInput onSend={() => { sendMessage(); }} />
        </DrawerContent>
      </Drawer>
    </div>
  );
}
