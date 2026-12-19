import { DEMO_CENTER } from "./catalog";
import { triage } from "./triage";
import { hashPassword } from "./password";
import type { DB, Hazard, Incident, IncidentType, Shelter, Status, User, Volunteer, Vulnerability } from "./types";

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const at = (dLat: number, dLng: number) => ({ lat: DEMO_CENTER.lat + dLat, lng: DEMO_CENTER.lng + dLng });

let refCounter = 4810;
export function nextRef() {
  refCounter += 1 + Math.floor(Math.random() * 3);
  return `FL-${refCounter}`;
}

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

interface SeedIncident {
  type: IncidentType;
  description: string;
  pos: { lat: number; lng: number };
  address: string;
  people: number;
  vulnerable: Vulnerability[];
  outdoors: boolean;
  hasHeat: boolean;
  minutesAgo: number;
  status: Status;
  name: string;
  assignee?: Incident["assignee"];
}

const weather = { tempC: -14, windChillC: -27, windKph: 38, snowfallCm: 2.4 };

const SEED: SeedIncident[] = [
  {
    type: "shelter_needed",
    description: "Pipes burst and the house is flooding and freezing. Me and my daughter (6) need somewhere warm tonight. We have a small dog.",
    pos: at(-0.008, 0.026), address: "East Side, Sycamore St", people: 2, vulnerable: ["child", "pet"], outdoors: false, hasHeat: false,
    minutesAgo: 14, status: "reported", name: "Marisol T.",
  },
  {
    type: "stranded_vehicle",
    description: "Car slid into the ditch on the I-190 ramp. Two of us inside, engine running, fuel is low.",
    pos: at(0.031, -0.021), address: "I-190 ramp near Niagara St", people: 2, vulnerable: [], outdoors: true, hasHeat: true,
    minutesAgo: 9, status: "reported", name: "Dana R.",
  },
  {
    type: "medical_cold",
    description: "Found a man sitting at the bus shelter, confused and slurring, stopped shivering.",
    pos: at(-0.012, 0.018), address: "Bus shelter, Main St & Utica St", people: 1, vulnerable: ["elderly"], outdoors: true, hasHeat: false,
    minutesAgo: 4, status: "en_route", name: "Passer-by",
    assignee: { kind: "responder", name: "Medic 12", unit: "EMS", etaMinutes: 6 },
  },
  {
    type: "no_heat",
    description: "Furnace died last night. My mother uses an oxygen concentrator and the house is at 9°C.",
    pos: at(-0.041, -0.006), address: "Riverside, Tonawanda St", people: 2, vulnerable: ["elderly", "medical_device"], outdoors: false, hasHeat: false,
    minutesAgo: 22, status: "assigned", name: "Kofi A.",
    assignee: { kind: "responder", name: "Engine 4", unit: "Fire", etaMinutes: 14 },
  },
  {
    type: "power_outage",
    description: "Whole block dark since 6am. We have a baby and the house is getting cold.",
    pos: at(0.018, 0.041), address: "Kensington Ave", people: 4, vulnerable: ["child"], outdoors: false, hasHeat: false,
    minutesAgo: 47, status: "reported", name: "Priya S.",
  },
  {
    type: "wellness_check",
    description: "Elderly neighbour lives alone, hasn't answered the door since yesterday. Walkway not shovelled.",
    pos: at(-0.022, -0.032), address: "Lafayette Ave", people: 1, vulnerable: ["elderly"], outdoors: false, hasHeat: true,
    minutesAgo: 31, status: "assigned", name: "Marcus T.",
    assignee: { kind: "volunteer", name: "Jo (4x4, first aid)", etaMinutes: 10 },
  },
  {
    type: "fall_injury",
    description: "Slipped on ice outside the pharmacy, can't get up, think wrist is broken.",
    pos: at(0.006, -0.011), address: "Elmwood Ave pharmacy", people: 1, vulnerable: [], outdoors: true, hasHeat: false,
    minutesAgo: 13, status: "on_scene", name: "Lena W.",
    assignee: { kind: "responder", name: "Medic 7", unit: "EMS" },
  },
  {
    type: "supplies",
    description: "Snowed in, running out of insulin and baby formula. Can't drive.",
    pos: at(0.044, 0.012), address: "Hertel Ave", people: 3, vulnerable: ["child"], outdoors: false, hasHeat: true,
    minutesAgo: 58, status: "reported", name: "Ahmed K.",
  },
  {
    type: "road_blocked",
    description: "Tree down across the road with a wire tangled in it.",
    pos: at(-0.035, 0.029), address: "Fillmore Ave", people: 0, vulnerable: [], outdoors: true, hasHeat: true,
    minutesAgo: 70, status: "resolved", name: "Anonymous",
    assignee: { kind: "responder", name: "Utility crew 3", unit: "Power" },
  },
  {
    type: "co_alarm",
    description: "CO alarm going off, running a generator in the garage. Two of us have a headache.",
    pos: at(0.012, -0.044), address: "Black Rock, Amherst St", people: 2, vulnerable: [], outdoors: false, hasHeat: true,
    minutesAgo: 2, status: "reported", name: "Sam O.",
  },
  {
    type: "flooding",
    description: "Pipe burst in the basement, water rising fast.",
    pos: at(-0.008, 0.052), address: "Bailey Ave", people: 3, vulnerable: ["pet"], outdoors: false, hasHeat: true,
    minutesAgo: 38, status: "reported", name: "Grace M.",
  },
];

function buildIncident(s: SeedIncident): Incident {
  const t = triage({ ...s, weather });
  const createdAt = ago(s.minutesAgo);
  const flow: Status[] = ["reported", "assigned", "en_route", "on_scene", "resolved"];
  const idx = flow.indexOf(s.status);
  const timeline = flow.slice(0, idx + 1).map((st, i) => ({
    at: ago(Math.max(0, s.minutesAgo - i * Math.max(1, Math.floor(s.minutesAgo / (idx + 2))))),
    status: st,
    note: st === "reported" ? "Request received and triaged" : `Status changed to ${st.replace("_", " ")}`,
    by: st === "reported" ? "Frostline" : s.assignee?.name ?? "Dispatch",
  }));
  return {
    id: newId(),
    ref: nextRef(),
    type: s.type,
    description: s.description,
    ...s.pos,
    address: s.address,
    people: s.people,
    vulnerable: s.vulnerable,
    outdoors: s.outdoors,
    hasHeat: s.hasHeat,
    name: s.name,
    volunteerOk: ["shelter_needed", "no_heat", "supplies", "wellness_check", "power_outage", "flooding", "stranded_vehicle"].includes(s.type),
    priority: t.priority,
    score: t.score,
    reasons: t.reasons,
    status: s.status,
    assignee: s.assignee ? { ...s.assignee, userId: DEMO_ASSIGNEE_USER[s.assignee.name] } : undefined,
    reporterToken: newId() + newId(),
    weather,
    timeline,
    messages: [],
    createdAt,
    updatedAt: timeline[timeline.length - 1].at,
  };
}

const SHELTERS: Omit<Shelter, "id" | "updatedAt">[] = [
  { name: "Northside Community Centre", kind: "warming", ...at(0.028, 0.006), address: "Hertel Ave & Delaware Ave", hours: "Open 24 hours during the storm", capacity: 80, occupancy: 52, status: "open", amenities: ["Hot drinks", "Phone charging", "Cots", "Accessible"], petsAllowed: true },
  { name: "Central Library warming room", kind: "warming", ...at(-0.001, 0.004), address: "Downtown, Lafayette Sq", hours: "8am – 10pm", capacity: 60, occupancy: 60, status: "full", amenities: ["Wi-Fi", "Phone charging", "Accessible"], petsAllowed: false },
  { name: "Eastside Church overnight shelter", kind: "overnight", ...at(-0.015, 0.038), address: "Broadway & Fillmore", hours: "6pm – 8am", capacity: 45, occupancy: 18, status: "open", amenities: ["Beds", "Hot meals", "Showers"], petsAllowed: false },
  { name: "West Side Fire Hall", kind: "charging", ...at(0.014, -0.033), address: "Niagara St", hours: "Open 24 hours", capacity: 30, occupancy: 9, status: "open", amenities: ["Phone charging", "Oxygen refills", "First aid"], petsAllowed: true },
  { name: "South Park Recreation Hall", kind: "warming", ...at(-0.052, 0.011), address: "South Park Ave", hours: "7am – 11pm", capacity: 100, occupancy: 37, status: "open", amenities: ["Hot drinks", "Cots", "Kids' corner", "Accessible"], petsAllowed: true },
  { name: "Riverside High School gym", kind: "overnight", ...at(-0.046, -0.019), address: "Tonawanda St", hours: "Opens at 5pm", capacity: 150, occupancy: 0, status: "closed", amenities: ["Beds", "Hot meals", "Accessible"], petsAllowed: true },
  { name: "University medical tent", kind: "medical", ...at(0.039, 0.035), address: "Main St campus", hours: "Open 24 hours", capacity: 25, occupancy: 11, status: "open", amenities: ["Nurses on site", "Warming blankets", "Accessible"], petsAllowed: false },
];

const HAZARDS: Omit<Hazard, "id" | "createdAt">[] = [
  { kind: "ice", ...at(0.008, -0.018), note: "Sheet of ice on the bridge deck", confirmations: 7 },
  { kind: "closed", ...at(0.034, -0.027), note: "Ramp closed by police, two cars stuck", confirmations: 4 },
  { kind: "drift", ...at(-0.028, 0.045), note: "Waist-deep drift across both lanes", confirmations: 3 },
  { kind: "downed_line", ...at(-0.036, 0.027), note: "Line down across the sidewalk, sparking", confirmations: 5 },
  { kind: "crash", ...at(0.021, 0.022), note: "Jack-knifed truck blocking the right lane", confirmations: 2 },
  { kind: "plowed", ...at(-0.004, -0.006), note: "Main roads downtown plowed and salted", confirmations: 6 },
  { kind: "ice", ...at(-0.019, 0.006), note: "Black ice on the hill, cars sliding", confirmations: 4 },
];

const VOLUNTEERS: Omit<Volunteer, "id" | "createdAt">[] = [
  { name: "Jo P.", skills: ["four_wheel_drive", "first_aid"], ...at(-0.02, -0.025), available: false, tasksDone: 6 },
  { name: "Luis M.", skills: ["snow_clearing", "supplies"], ...at(0.03, 0.01), available: true, tasksDone: 3 },
  { name: "Aisha B.", skills: ["spare_room", "translation"], ...at(-0.01, 0.03), available: true, tasksDone: 2 },
  { name: "Tom H.", skills: ["generator", "four_wheel_drive"], ...at(0.015, -0.04), available: true, tasksDone: 9 },
  { name: "Mei L.", skills: ["first_aid", "supplies"], ...at(0.04, 0.03), available: true, tasksDone: 4 },
];

/** Demo accounts, one per role, so judges can try every view. Password: frostline-demo */
const DEMO_USERS: Omit<User, "passwordHash" | "salt" | "createdAt">[] = [
  { id: "u-dispatch", email: "dispatch@frostline.demo", name: "Rosa (dispatch)", role: "dispatcher", agency: "Erie County dispatch", unit: "Dispatch 1" },
  { id: "u-medic12", email: "medic12@frostline.demo", name: "Medic 12 crew", role: "responder", agency: "Buffalo EMS", unit: "Medic 12", service: "EMS" },
  { id: "u-engine4", email: "engine4@frostline.demo", name: "Engine 4 crew", role: "responder", agency: "Buffalo Fire Department", unit: "Engine 4", service: "Fire" },
  { id: "u-utility3", email: "utility3@frostline.demo", name: "Utility crew 3", role: "responder", agency: "Regional power utility", unit: "Utility crew 3", service: "Utility" },
  { id: "u-jo", email: "jo@frostline.demo", name: "Jo P.", role: "volunteer" },
  { id: "u-sam", email: "sam@frostline.demo", name: "Sam O.", role: "resident" },
  { id: "u-aisha", email: "aisha@frostline.demo", name: "Aisha B.", role: "volunteer" },
];

const DEMO_ASSIGNEE_USER: Record<string, string> = {
  "Medic 12": "u-medic12",
  "Engine 4": "u-engine4",
  "Utility crew 3": "u-utility3",
  "Jo (4x4, first aid)": "u-jo",
};

// Hash once per process; scrypt is deliberately slow.
let demoHash: { salt: string; passwordHash: string } | null = null;

export function seedDB(): DB {
  demoHash ??= hashPassword("frostline-demo");
  const volunteers = VOLUNTEERS.map((v, i) => ({ ...v, id: newId(), createdAt: ago(600 + i * 90) }));
  const jo = volunteers.find((v) => v.name === "Jo P.")!;
  jo.userId = "u-jo";
  // Two neighbours offering a warm room. Only responders and the host see these.
  const aisha = volunteers.find((v) => v.name === "Aisha B.")!;
  aisha.userId = "u-aisha";
  aisha.host = { active: true, address: "Spare room, Fillmore Ave (demo)", beds: 3, bedsFree: 3, petsOk: true, kidsOk: true, accessible: false, smokeFree: true, until: "storm", note: "Ground floor room, we have a generator.", updatedAt: ago(90) };
  const tom = volunteers.find((v) => v.name === "Tom H.")!;
  tom.host = { active: true, address: "Basement suite, Niagara St (demo)", beds: 2, bedsFree: 2, petsOk: false, kidsOk: true, accessible: true, smokeFree: true, until: "tonight", updatedAt: ago(200) };
  const users: User[] = DEMO_USERS.map((u) => ({
    ...u,
    ...demoHash!,
    volunteerId: u.id === "u-jo" ? jo.id : u.id === "u-aisha" ? aisha.id : undefined,
    createdAt: ago(60 * 24 * 7),
  }));
  return {
    users,
    incidents: SEED.map(buildIncident),
    hazards: HAZARDS.map((h, i) => ({ ...h, id: newId(), createdAt: ago(15 + i * 11) })),
    shelters: SHELTERS.map((s, i) => ({ ...s, id: newId(), updatedAt: ago(3 + i * 4), source: "demo" as const, capacityKnown: true })),
    volunteers,
    seededAt: new Date().toISOString(),
  };
}
