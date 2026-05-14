export interface VendorAngle {
  title: string;
  body: string;
}

export interface VendorTip {
  name: string;
  angles: VendorAngle[];
}

/** Match dashboard / builder category display name (case-insensitive). */
export function getVendorTipByCategoryName(categoryName: string): VendorTip | undefined {
  const key = categoryName.trim().toLowerCase();
  return VENDOR_TIPS.find((t) => t.name.trim().toLowerCase() === key);
}

export const VENDOR_TIPS: VendorTip[] = [
  {
    name: "Venue",
    angles: [
      {
        title: "Off-peak day or month = 15–30% off the same room",
        body: "Fridays, Sundays, and January–March move the needle the most. Ask explicitly: 'What's your weekday rate?' — many venues never publish it.",
      },
      {
        title: "Force them to itemize overtime, setup, and breakdown",
        body: "These three line items routinely add 10–15% on top of the headline rate. Get a fixed overtime $/hr and the cutoff time in writing before you sign.",
      },
      {
        title: "Watch the preferred-vendor lock-in",
        body: "If catering or AV is mandated in-house, the per-head price is often inflated to cross-subsidize the rental. Compare per-head against 2 outside caterers before agreeing.",
      },
    ],
  },
  {
    name: "Catering",
    angles: [
      {
        title: "Quotes vary 30%+ — get three, normalize on food cost only",
        body: "Strip out service (18–22%), gratuity, rentals, and cake-cutting. Compare strictly on $/head for food and beverage. The cheapest headline often loses on adjusted total.",
      },
      {
        title: "Service charge ≠ tip — confirm in writing",
        body: "Many contracts add a 20% service charge AND a separate optional gratuity. Ask whether staff receives the service charge; if not, gratuity is on top.",
      },
      {
        title: "Trade plated for stations or family-style",
        body: "Stations cut staffing 20–30%, family-style cuts plating labor. Same perceived experience, lower headcount cost.",
      },
    ],
  },
  {
    name: "Photography",
    angles: [
      {
        title: "Weekday or off-season → ask for 15–20% off",
        body: "Studios fill weekends first. Anything else is leverage. Frame as 'I love your work, what's your weekday rate?' rather than asking for a discount.",
      },
      {
        title: "Name the lead shooter in the contract",
        body: "Studios sometimes substitute. Put the named photographer + a substitution clause (full refund or your choice of replacement) in writing.",
      },
      {
        title: "Skip the album, keep the digital rights",
        body: "Printed albums often add $800–$2,000 for marked-up prints. Take a full digital + print rights package; you can print better and cheaper yourself.",
      },
    ],
  },
  {
    name: "Videography",
    angles: [
      {
        title: "Highlight reel + raw footage beats a 'full edit'",
        body: "A 3–5 minute highlight is what gets watched. Full ceremony edits are $1k+ extra and rarely rewatched. Ask for raw footage in case you want more later.",
      },
      {
        title: "Music licensing is the silent gotcha",
        body: "Demo reels use copyrighted tracks; what you get is library music. Ask which licensed catalog (Musicbed, Soundstripe, etc.) and whether you can suggest songs.",
      },
      {
        title: "Bundle photo + video → 10–15% off both",
        body: "Many photographers have a sibling videographer. One contract, one logistics meeting, and shared discounts.",
      },
    ],
  },
  {
    name: "Florals & Decor",
    angles: [
      {
        title: "Lock a written substitution policy",
        body: "Seasonal availability changes the look entirely. Get 'same palette, similar texture' as a clause; otherwise you're at the florist's discretion.",
      },
      {
        title: "Repurpose ceremony arrangements at reception",
        body: "Have the florist move aisle/altar pieces to the head table or sweetheart table. One arrangement budget instead of two — usually saves $1.5–3k.",
      },
      {
        title: "Greenery + a few statement blooms ≠ all roses",
        body: "Heavy floral arrangements scale linearly with stem cost. Mostly greenery with focal flowers costs 30–40% less and reads as elevated, not sparse.",
      },
    ],
  },
  {
    name: "Attire",
    angles: [
      {
        title: "Budget alterations as a separate $400–$800 line",
        body: "They're almost never bundled. Confirm the alteration cost range and timeline (3 fittings is normal) before signing for the dress.",
      },
      {
        title: "Sample sale → 40–60% off, same designer",
        body: "Trunk shows and end-of-season sample sales discount past-season dresses heavily. Bring measurements and be ready to commit on the spot.",
      },
      {
        title: "Resell, don't preserve",
        body: "Preservation runs $250–500 and the dress is still in a box forever. Selling on PreOwnedWedding / StillWhite recovers 30–50% of the dress cost.",
      },
    ],
  },
  {
    name: "Hair & Makeup",
    angles: [
      {
        title: "Trial first, then negotiate the party rate",
        body: "Do the bridal trial standalone (often $150–250). If you love it, then commit and bundle the bridesmaids. Many artists drop per-person rates when 4+ are booked.",
      },
      {
        title: "Travel + parking fees stack fast",
        body: "Some artists charge $1–2/mile both ways, plus venue parking. Get the all-in number — a $400 quote can become $550 the day-of.",
      },
      {
        title: "Touch-up kit > a return trip",
        body: "Ask for a touch-up bag (lipstick, blot powder, pins). Cheaper and faster than booking the artist to stay for reception.",
      },
    ],
  },
  {
    name: "Entertainment",
    angles: [
      {
        title: "Lock the specific performer by name",
        body: "Agencies sell on a brand but rotate DJs. Put your specific DJ/band leader in the contract with a substitution clause.",
      },
      {
        title: "Overtime is the biggest hidden cost",
        body: "Standard rate often $150–300/hr at the end of the night. Decide your cutoff in advance and write it in; or pre-negotiate a flat overtime rate.",
      },
      {
        title: "DJ + MC beats a band on cost and energy",
        body: "Bands run $4–10k and tire out late. A great DJ (with optional saxophonist or percussionist) costs 30–50% less and keeps the floor full longer.",
      },
    ],
  },
];
