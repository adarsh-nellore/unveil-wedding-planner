import type { ElementType } from "react";
import {
  Building2,
  UtensilsCrossed,
  Camera,
  Film,
  Flower2,
  Shirt,
  Wand2,
  Music2,
  Car,
  BookOpen,
  Mail,
  Cake,
  CalendarDays,
  Lightbulb,
  ClipboardList,
  Plane,
  Gift,
  QrCode,
} from "lucide-react";

/**
 * Canonical budget categories — same order as Budget Builder toggles (18).
 * Dashboard, vendor tips, and AI copy should align with these display names.
 */
export const BUDGET_CATEGORY_DEFS: { id: string; name: string; Icon: ElementType }[] = [
  { id: "venue", name: "Venue", Icon: Building2 },
  { id: "catering", name: "Catering", Icon: UtensilsCrossed },
  { id: "photography", name: "Photography", Icon: Camera },
  { id: "videography", name: "Videography", Icon: Film },
  { id: "florals", name: "Florals & Decor", Icon: Flower2 },
  { id: "attire", name: "Attire", Icon: Shirt },
  { id: "beauty", name: "Hair & Makeup", Icon: Wand2 },
  { id: "entertainment", name: "Entertainment", Icon: Music2 },
  { id: "transportation", name: "Transportation", Icon: Car },
  { id: "officiant", name: "Officiant", Icon: BookOpen },
  { id: "stationery", name: "Stationery", Icon: Mail },
  { id: "cake", name: "Cake & Desserts", Icon: Cake },
  { id: "rehearsal", name: "Rehearsal Dinner", Icon: CalendarDays },
  { id: "lighting", name: "Lighting & AV", Icon: Lightbulb },
  { id: "planner", name: "Wedding Planner", Icon: ClipboardList },
  { id: "honeymoon", name: "Honeymoon", Icon: Plane },
  { id: "favors", name: "Favors", Icon: Gift },
  { id: "photobooth", name: "Photo Booth", Icon: QrCode },
];

export const BUDGET_CATEGORY_NAMES = BUDGET_CATEGORY_DEFS.map((c) => c.name);

export const DEFAULT_ENABLED_CATEGORY_IDS = new Set([
  "venue",
  "catering",
  "photography",
  "florals",
  "attire",
]);
