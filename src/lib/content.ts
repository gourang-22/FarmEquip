export const categories = [
  {
    slug: "tractors",
    name: "Tractors",
    use: "Power for ploughing, hauling and field preparation.",
    group: "Field preparation",
  },
  {
    slug: "harvesters",
    name: "Harvesters",
    use: "Cut, thresh and collect mature grain in one pass.",
    group: "Harvesting",
  },
  {
    slug: "rotavators",
    name: "Rotavators",
    use: "Break up soil and prepare a fine, even seedbed.",
    group: "Soil cultivation",
  },
  {
    slug: "sprayers",
    name: "Sprayers",
    use: "Apply crop treatments evenly across planted rows.",
    group: "Crop care",
  },
  {
    slug: "seed-drills",
    name: "Seed Drills",
    use: "Sow seed at consistent spacing and depth.",
    group: "Sowing",
  },
  {
    slug: "water-pumps",
    name: "Water Pumps",
    use: "Move water from the source to your fields.",
    group: "Irrigation",
  },
] as const;
export function categorySlug(value: unknown) {
  return categories.find((c) => c.slug === value)?.slug;
}
export type Role = "farmer" | "owner";
export const journeys = {
  farmer: [
    ["Discover nearby equipment", "Choose a machine for the work ahead."],
    ["Compare rental costs", "Review equipment details and the owner’s rate."],
    ["Check availability", "Find dates that fit your field schedule."],
    [
      "Submit a rental request",
      "Send your preferred dates to the equipment owner.",
    ],
    [
      "Receive owner confirmation",
      "Once the owner accepts, coordinate collection and use.",
    ],
  ],
  owner: [
    [
      "Create an equipment listing",
      "Describe your machine and the work it can do.",
    ],
    [
      "Set pricing and availability",
      "Choose a rental rate and the dates you can share.",
    ],
    ["Receive rental requests", "Review the requested machine and dates."],
    ["Accept or decline", "Decide whether each request fits your schedule."],
    [
      "Complete rentals and earn",
      "Coordinate the return and track completed rentals.",
    ],
  ],
};
export const faqs = [
  [
    "What is FarmEquip?",
    "FarmEquip connects farmers and local equipment owners so communities can share the cost and use of agricultural machinery.",
  ],
  [
    "How do I rent equipment?",
    "Open the farmer portal, explore equipment, choose available dates and review the estimate before sending a request.",
  ],
  [
    "How can I list my equipment?",
    "Open the Equipment Owner Demo and choose Add Equipment. Enter the machine’s details, photos, price and availability, then publish it to your demo marketplace.",
  ],
  [
    "How are rental prices determined?",
    "Owners will set their own rates. Farmers will be able to review the terms before sending a request.",
  ],
  [
    "How does booking confirmation work?",
    "A rental request needs the owner’s acceptance before it becomes a confirmed booking.",
  ],
  [
    "Can I cancel a rental request?",
    "Open a pending request in My Bookings and choose Cancel request. Further cancellation options are planned for a later phase.",
  ],
  [
    "How can I explore the demo?",
    "Choose a farmer or owner demo below the walkthrough. Each opens a separate preview session without registration.",
  ],
];
