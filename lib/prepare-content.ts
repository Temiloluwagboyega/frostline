export type Household = "drives" | "kids" | "pets" | "older" | "medical" | "renter";

export const HOUSEHOLD_OPTIONS: { id: Household; label: string }[] = [
  { id: "drives", label: "I drive in winter" },
  { id: "kids", label: "I have kids" },
  { id: "pets", label: "We have pets" },
  { id: "older", label: "Someone is 65 or older" },
  { id: "medical", label: "Someone uses powered medical equipment" },
  { id: "renter", label: "I rent my home" },
];

export interface KitItem {
  id: string;
  label: string;
  detail?: string;
  /** Only shown when this household option is on. */
  when?: Household;
}

export interface KitSection {
  id: string;
  title: string;
  why: string;
  /** Whole section only shown when this household option is on. */
  when?: Household;
  items: KitItem[];
}

export const KIT: KitSection[] = [
  {
    id: "home",
    title: "Home kit",
    why: "Enough to stay warm, fed and informed for three days without power or shops.",
    items: [
      { id: "water", label: "Water", detail: "4 litres per person per day, for 3 days" },
      { id: "food", label: "Non-perishable food for 3 days", detail: "Food that needs no cooking is best" },
      { id: "opener", label: "Manual can opener" },
      { id: "torch", label: "Torch and spare batteries", detail: "Safer than candles" },
      { id: "powerbank", label: "Charged power bank" },
      { id: "blankets", label: "Blankets or sleeping bags for everyone" },
      { id: "firstaid", label: "First aid kit" },
      { id: "radio", label: "Battery or wind-up radio", detail: "For alerts when phones and internet are down" },
      { id: "coalarm", label: "Carbon monoxide alarm with fresh batteries", detail: "One on every floor and near bedrooms" },
      { id: "valve", label: "Know where your main water valve is" },
      { id: "landlord", label: "Landlord's emergency number saved in your phone", when: "renter" },
      { id: "renters-ins", label: "Check your renter's insurance covers burst pipes", when: "renter" },
    ],
  },
  {
    id: "car",
    title: "Car kit",
    why: "If you get stuck, this is what keeps you warm and visible until help arrives.",
    when: "drives",
    items: [
      { id: "scraper", label: "Ice scraper and snow brush" },
      { id: "shovel", label: "Small shovel" },
      { id: "grit", label: "Sand or cat litter for grip" },
      { id: "carblanket", label: "Blankets" },
      { id: "jumpleads", label: "Jump leads" },
      { id: "cable", label: "Phone charging cable" },
      { id: "snacks", label: "Snacks and water" },
      { id: "warmwear", label: "Warm hat, gloves and boots" },
      { id: "hivis", label: "High-visibility vest" },
      { id: "halftank", label: "Keep the tank at least half full", detail: "Stops the fuel line freezing and keeps the heater running if you're stuck" },
    ],
  },
  {
    id: "meds",
    title: "Medicines and care",
    why: "Pharmacies close and deliveries stop during storms.",
    items: [
      { id: "meds7", label: "7 days of every prescription medicine" },
      { id: "medlist", label: "Written list of medicines and doses" },
      { id: "glasses", label: "Spare glasses, hearing aid batteries" },
      { id: "copies", label: "Copies of ID and insurance in a waterproof bag" },
      { id: "backup-batt", label: "Backup battery for medical equipment", detail: "Know how many hours it lasts", when: "medical" },
      { id: "priority-list", label: "Registered on your power company's medical priority list", when: "medical" },
      { id: "warm-room", label: "One room that can be kept warm for an older person", when: "older" },
    ],
  },
  {
    id: "pets",
    title: "Pets",
    why: "Many shelters only take pets in carriers. Plan for it now.",
    when: "pets",
    items: [
      { id: "petfood", label: "3 days of pet food and water" },
      { id: "carrier", label: "Carrier or lead for every pet" },
      { id: "petmeds", label: "Pet medicines and vet records" },
      { id: "paws", label: "Booties or paw balm to protect from salt and ice" },
    ],
  },
  {
    id: "kids",
    title: "Kids",
    why: "Children lose heat faster than adults and need comfort when routines break.",
    when: "kids",
    items: [
      { id: "formula", label: "Baby formula, nappies and wipes", detail: "If you have a baby" },
      { id: "kidlayers", label: "Extra warm layers and dry socks for each child" },
      { id: "games", label: "Games, books or toys that need no power" },
      { id: "kidcontact", label: "Kids know a trusted adult's phone number by heart" },
    ],
  },
];

export const PERSONAL_TIPS: { when: Household; tip: string }[] = [
  { when: "medical", tip: "Call your power company and ask to be put on their medical priority list. Ask how long your equipment's backup battery lasts and plan where you'd go if the power is off longer." },
  { when: "older", tip: "Agree a daily check-in time with a neighbour or relative while the cold lasts. People over 65 can get hypothermia indoors without noticing." },
  { when: "drives", tip: "Before any winter trip, tell someone your route and when you expect to arrive. If you get stuck, stay with the car." },
  { when: "kids", tip: "Dress children in one more layer than an adult would wear, and check their hands, feet and ears often when they play outside." },
  { when: "pets", tip: "Find out which warming centres near you accept pets now, not during the storm." },
  { when: "renter", tip: "Ask your landlord who to call if the heating fails out of hours, and keep the heating on low if you go away so the pipes don't freeze." },
];

export interface Guide {
  id: string;
  title: string;
  summary: string;
  danger?: string;
  blocks: { heading: string; points: string[] }[];
}

export const GUIDES: Guide[] = [
  {
    id: "hypothermia",
    title: "Recognise hypothermia",
    summary: "Body temperature dropping below 35°C. It can happen indoors in a cold home.",
    danger: "If the person stops shivering, becomes confused or very drowsy, call your local emergency number.",
    blocks: [
      { heading: "Mild", points: ["Shivering", "Cold, pale skin", "Fast breathing", "Tiredness and clumsy hands"] },
      { heading: "Moderate", points: ["Violent shivering, or shivering that stops", "Confusion, slurred speech", "Slow, shallow breathing", "Drowsiness"] },
      { heading: "Severe", points: ["No shivering", "Loss of consciousness", "Weak or no pulse"] },
      {
        heading: "What to do",
        points: [
          "Move them somewhere warm, out of the wind.",
          "Replace wet clothes with dry ones and wrap them in blankets, covering the head.",
          "Warm the centre of the body first: chest, neck, armpits and groin.",
          "Give warm, sweet drinks only if they are fully awake. No alcohol.",
          "Handle them gently. Don't rub their arms or legs.",
          "If they aren't breathing, start CPR and keep going until help arrives.",
        ],
      },
    ],
  },
  {
    id: "frostbite",
    title: "Frostbite",
    summary: "Skin and the tissue underneath freezing. Fingers, toes, nose, ears and cheeks go first.",
    danger: "Get medical help for blistered, hard or grey-black skin.",
    blocks: [
      { heading: "Signs", points: ["Pins and needles, then numbness", "Skin turns white, grey-yellow or waxy", "Skin feels hard or stiff", "Blisters after rewarming"] },
      {
        heading: "What to do",
        points: [
          "Get indoors and check for hypothermia first. It's more dangerous.",
          "Rewarm in warm (not hot) water, about 37–39°C, for 15–30 minutes.",
          "Don't rub the skin or use a heater, fire or hot water bottle on it. Numb skin burns easily.",
          "Don't rewarm if there's a chance it will freeze again before you reach shelter.",
          "Don't walk on frostbitten feet unless you have to.",
        ],
      },
    ],
  },
  {
    id: "co",
    title: "Carbon monoxide",
    summary: "A gas you can't see or smell. Generators, grills and heaters used indoors kill people every winter.",
    danger: "If an alarm sounds or anyone feels ill, get everyone outside into fresh air, then call your local emergency number.",
    blocks: [
      { heading: "Symptoms", points: ["Headache", "Dizziness", "Nausea or vomiting", "Tiredness and confusion", "Several people or pets feeling ill at once"] },
      {
        heading: "Stay safe",
        points: [
          "Never run a generator, grill, camp stove or charcoal indoors, in a garage or under a window.",
          "Keep generators at least 6 m from doors, windows and vents.",
          "Never warm the house with a gas oven.",
          "Clear snow from vents and your car's exhaust pipe.",
          "Test CO alarms monthly.",
        ],
      },
    ],
  },
  {
    id: "driving",
    title: "Driving in snow, and if you get stuck",
    summary: "The safest winter trip is the one you don't take. If you must go, prepare.",
    blocks: [
      {
        heading: "Before you go",
        points: ["Check road conditions and closures.", "Clear all snow from windows, lights and the roof.", "Tell someone your route and arrival time.", "Leave with at least half a tank."],
      },
      {
        heading: "On the road",
        points: ["Drive slowly and leave three times the normal gap.", "Brake gently and early. Bridges freeze first.", "If you skid, ease off the pedals and steer where you want to go."],
      },
      {
        heading: "If you get stuck",
        points: [
          "Stay with the car. It's shelter, and easier to find than a person.",
          "Call for help and share your location.",
          "Tie something bright to the aerial or door.",
          "Clear the exhaust pipe, then run the engine 10 minutes each hour with a window open a crack.",
          "Move your arms and legs and huddle with others for warmth.",
        ],
      },
    ],
  },
  {
    id: "outage",
    title: "Power outage",
    summary: "Heat, light and medical equipment can stop at once.",
    blocks: [
      {
        heading: "What to do",
        points: [
          "Gather everyone in one room, close the doors and cover windows with blankets.",
          "Use torches, not candles.",
          "Keep the fridge and freezer closed. Food stays cold about 4 hours in a fridge, 48 in a full freezer.",
          "Unplug electronics to avoid damage when power returns.",
          "If the room falls below 10°C or someone needs powered equipment, go to a warming centre.",
        ],
      },
    ],
  },
  {
    id: "pipes",
    title: "Frozen and burst pipes",
    summary: "Water expands as it freezes and splits pipes. The flood comes when it thaws.",
    blocks: [
      { heading: "Prevent", points: ["Keep the heating on, even low, when you're away.", "Open cupboard doors under sinks on outside walls.", "Let a cold tap drip during extreme cold.", "Insulate pipes in lofts, garages and crawl spaces."] },
      {
        heading: "If a pipe freezes",
        points: ["Turn off the water at the main valve.", "Thaw it slowly with a hair dryer or warm towels, starting nearest the tap.", "Never use a flame."],
      },
      { heading: "If a pipe bursts", points: ["Turn off the main water valve.", "Switch off electricity to wet areas, only if you're standing somewhere dry.", "Call a plumber and your landlord or insurer."] },
    ],
  },
  {
    id: "shovel",
    title: "Shovelling safely",
    summary: "Shovelling heavy snow in the cold is hard work for the heart.",
    danger: "Stop and call your local emergency number for chest pain, tightness or shortness of breath.",
    blocks: [
      {
        heading: "How",
        points: [
          "Warm up first and take breaks every 15 minutes.",
          "Push snow instead of lifting it. Lift small loads with your legs, not your back.",
          "Don't shovel after a heavy meal or alcohol.",
          "If you have heart problems or are over 65, ask a neighbour or volunteer for help.",
        ],
      },
    ],
  },
  {
    id: "neighbours",
    title: "Checking on neighbours",
    summary: "Older people and those living alone are most at risk in a cold snap.",
    blocks: [
      {
        heading: "What to check",
        points: [
          "Is their home warm enough? Aim for at least 18°C in the main room.",
          "Do they have food, water and their medicines?",
          "Is their path clear of snow and ice?",
          "Does their phone work and is it charged?",
          "If they don't answer and you're worried, request a wellness check in Frostline.",
        ],
      },
    ],
  },
];

export const WEAR_BY_BAND: { max: number; wear: string }[] = [
  { max: -40, wear: "Stay indoors if you can. If you must go out: every inch covered, face mask or balaclava, goggles, insulated mitts, insulated boots. Keep trips under 10 minutes." },
  { max: -28, wear: "Cover all skin. Balaclava or scarf over the face, insulated hat over the ears, mitts rather than gloves, three layers on top and two on the legs." },
  { max: -10, wear: "Warm hat, scarf, gloves, insulated waterproof coat and boots. Base layer that wicks sweat. Avoid cotton." },
  { max: 0, wear: "Hat, gloves and a warm coat. Waterproof boots with good grip for ice." },
  { max: 99, wear: "A warm layer is enough. Watch for ice where it's shaded." },
];
