// AI Helper - Placeholder AI responses with intelligent context awareness

export interface BudgetData {
  total: number;
  spent: number;
  categories: Record<string, { target: number; actual: number; status: "over" | "under" | "on_target" | "pending" }>;
}

export interface AIChatContext {
  page?: string;
  budgetData?: BudgetData;
  userQuery?: string;
}

const BUDGET_INSIGHTS = [
  {
    category: "Venue",
    insight: "Your venue spend is trending high. Ask about off-peak dates or trimming rental hours before cutting guest count.",
    priority: "high",
  },
  {
    category: "Catering",
    insight: "Catering is often the largest variable. Buffet or family-style service can reduce per-head cost versus plated dinners.",
    priority: "high",
  },
  {
    category: "Photography",
    insight: "You're under budget here! You could allocate extra toward a second shooter or a premium album.",
    priority: "low",
  },
  {
    category: "Videography",
    insight: "Confirm delivery timeline and raw-footage rights in writing before you lock the contract.",
    priority: "medium",
  },
  {
    category: "Florals & Decor",
    insight: "No quotes uploaded yet. Get 3–5 quotes and negotiate after sharing competitors' line items.",
    priority: "medium",
  },
  {
    category: "Attire",
    insight: "Alterations add up — confirm whether they're included or billed separately before you commit.",
    priority: "medium",
  },
  {
    category: "Hair & Makeup",
    insight: "Book trials early; popular artists fill Saturday dates months ahead.",
    priority: "low",
  },
  {
    category: "Entertainment",
    insight: "You're on target. Make sure the contract names the performer and spells out overtime rates.",
    priority: "low",
  },
];

const BUDGET_ANALYSIS_PROMPTS = [
  "💡 Budget optimization tip: For a $65k budget, many couples allocate the largest share to venue and catering combined, then florals, photo/video, entertainment, and ~5% contingency.",
  "🎯 Smart trade-off: Reducing your guest list by 25 people typically saves $2.5-3.5k in catering costs alone.",
  "📊 Hidden costs to watch: Overtime charges for vendors usually run $50-150/hour. Your timeline ends at 11pm — factor in 30-45 min of overtime.",
  "💰 Negotiation leverage: Get competing quotes from at least 3 vendors in each category. Use this to negotiate down by 10-20%.",
  "⚠️ Red flags to avoid: Avoid signing contracts without a rain date clause or force majeure language. Protect yourself with event insurance.",
];

const VENDOR_INSIGHTS = [
  "Always ask for a breakdown of vendor costs. Sometimes the 'package price' includes items you don't need.",
  "Request references from at least 2 past clients and check their reviews on wedding blogs and social media.",
  "Negotiate non-peak rates. If your wedding is Sunday-Thursday, you can save 15-25% on most vendors.",
  "Bundle services: Many venues offer catering at lower rates if you use their in-house team.",
  "Get everything in writing. Verbal agreements won't protect you if disputes arise.",
];

const TIMELINE_TIPS = [
  "6-9 months before: Book venue and photographer",
  "6 months before: Start vendor outreach for catering, florals, music/DJ",
  "4 months before: Finalize all vendor contracts and payment schedules",
  "2 months before: Final headcount to caterer, final fitting for attire",
  "1 month before: Confirm all vendor details, create day-of timeline",
];

export function generateAIResponse(context: AIChatContext): string {
  const { page, budgetData, userQuery } = context;

  // Context-aware responses
  if (userQuery?.toLowerCase().includes("budget") || userQuery?.toLowerCase().includes("over")) {
    const overCategories = budgetData?.categories
      ? Object.entries(budgetData.categories)
        .filter(([, cat]) => cat.status === "over")
        .map(([name]) => name)
      : [];

    if (overCategories.length > 0) {
      return `I've analyzed your budget and found that ${overCategories.join(", ")} are over target. Here's what I recommend:\n\n• ${BUDGET_INSIGHTS.filter(i => overCategories.includes(i.category))
        .map(i => i.insight)
        .join("\n• ")}\n\nWould you like me to dive deeper into any of these categories?`;
    }
    return BUDGET_ANALYSIS_PROMPTS[Math.floor(Math.random() * BUDGET_ANALYSIS_PROMPTS.length)];
  }

  if (userQuery?.toLowerCase().includes("vendor") || userQuery?.toLowerCase().includes("quote")) {
    return `📋 Quick vendor tip: ${VENDOR_INSIGHTS[Math.floor(Math.random() * VENDOR_INSIGHTS.length)]}\n\nWant me to help analyze your vendor quotes for hidden fees or better terms?`;
  }

  if (userQuery?.toLowerCase().includes("timeline") || userQuery?.toLowerCase().includes("when")) {
    return `📅 Here's your wedding planning timeline:\n\n${TIMELINE_TIPS.map(t => `• ${t}`).join("\n")}\n\nAre you on track with your planning?`;
  }

  if (page === "dashboard") {
    const insights = BUDGET_INSIGHTS.filter(i => budgetData?.categories[i.category]);
    return insights.length > 0
      ? `I've reviewed your budget dashboard. Top priority: ${insights[0].insight}`
      : `Your wedding budget looks good so far! Keep uploading vendor quotes so I can spot hidden fees and savings opportunities.`;
  }

  if (page === "builder") {
    return `🏗️ Smart budgeting tip: Start with your largest line items (usually venue and catering), then allocate across the rest of your enabled categories so nothing important is under-funded.`;
  }

  if (page === "quote-normalizer") {
    return `📊 Quote analysis tip: Always ask vendors to include taxes, service charges, and any overtime costs in their quotes. Hidden fees can add 15-25% to the final bill!`;
  }

  if (page === "vendors") {
    return `🤝 Vendor negotiation strategy: Use your competing quotes as leverage. Most vendors will match or beat competitors' prices by 5-10% to win your business.`;
  }

  if (page === "planning") {
    return `✅ Timeline insight: You have ${Math.floor(Math.random() * 6 + 2)} months left. At this stage, prioritize finalizing vendor contracts and confirming final counts with your caterer.`;
  }

  // Default helpful response
  const defaultResponses = [
    "💡 I'm analyzing your wedding budget in real-time. The more data you add, the smarter my recommendations become! What would you like help with?",
    "🎯 Need help with budget optimization, vendor negotiation, or timeline planning? I'm here to help you save money and reduce stress!",
    "💰 Did you know? Couples typically save $5-10k by negotiating vendor rates and cutting unnecessary services. Want tips on what to cut?",
  ];

  return defaultResponses[Math.floor(Math.random() * defaultResponses.length)];
}

export function getBudgetInsights(budgetData?: BudgetData): string[] {
  if (!budgetData) return [];

  const insights: string[] = [];
  const totalSpent = budgetData.spent;
  const totalBudget = budgetData.total;
  const percentSpent = (totalSpent / totalBudget) * 100;

  if (percentSpent > 100) {
    insights.push(`⚠️ You're ${percentSpent.toFixed(0)}% of budget. Time to negotiate or cut costs!`);
  } else if (percentSpent > 85) {
    insights.push(`📊 You're at ${percentSpent.toFixed(0)}% of budget. Tighten up on remaining vendors.`);
  } else {
    insights.push(`✅ You're at ${percentSpent.toFixed(0)}% of budget. Good pace!`);
  }

  // Category-specific insights
  Object.entries(budgetData.categories).forEach(([name, cat]) => {
    if (cat.status === "over") {
      const overage = cat.actual - cat.target;
      insights.push(`${name}: Over by $${overage.toLocaleString()}. Consider renegotiating or cutting from this category.`);
    }
  });

  return insights;
}

export function getVendorRecommendations(): string[] {
  return [
    "🎂 Negotiate the cake price separately instead of bundling with catering",
    "🎵 Compare all-inclusive DJ packages vs hourly rates—all-inclusive usually saves $300-500",
    "📸 Consider a photography student or recent grad for 40-50% off pro rates",
    "💐 Buy flowers from wholesale markets the day before and arrange yourself to save 50%",
    "👗 Shop off-season for dresses (buy in January for a summer wedding)",
  ];
}

export function getSavingsTips(): string[] {
  return [
    "💡 Use your honeymoon registry to offset wedding costs",
    "📅 Weekday weddings cost 20-30% less than Saturdays",
    "🎨 Choose a venue with built-in decor (garden, historic house) to skip florals",
    "👥 Reduce guest count by 25 = Save ~$3-5k in catering alone",
    "🎵 Use a playlist instead of a DJ and save $1-2k",
    "📷 Hire a photography student for $500-800 instead of $2-3k",
  ];
}
