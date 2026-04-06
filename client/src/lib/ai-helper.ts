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
    category: "Venue & Catering",
    insight: "Your catering is trending 8% over budget. Consider reducing guest count by 15-20 or opting for a buffet style instead of plated service to save $3-5k.",
    priority: "high",
  },
  {
    category: "Photography & Video",
    insight: "You're under budget here! You could allocate extra funds to a drone shot package or same-day edited highlight reel for about $800 more.",
    priority: "low",
  },
  {
    category: "Florals & Decor",
    insight: "No quotes uploaded yet. Pro tip: get 3-5 quotes from different florists and negotiate on the price after showing them competitors' proposals.",
    priority: "medium",
  },
  {
    category: "Attire & Beauty",
    insight: "You're slightly over. Consider negotiating alteration costs with your dress designer or looking into group discounts for bridesmaids' hair & makeup.",
    priority: "medium",
  },
  {
    category: "Entertainment",
    insight: "You're exactly on target! This is well planned. Make sure your DJ contract includes a rain date clause and backup power options.",
    priority: "low",
  },
];

const BUDGET_ANALYSIS_PROMPTS = [
  "💡 Budget optimization tip: For a $65k budget, aim for 40-50% on venue & catering, 15% on florals & decor, 10% on photography, 8% on entertainment, and keep 5% as contingency.",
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
    return `🏗️ Smart budgeting tip: Start with your largest expense (usually venue & catering at 40-50% of total), then allocate the rest. This helps ensure nothing gets cut short later.`;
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
