import type { HazardKind, IncidentType, Priority, Service, ShelterKind, Skill, Status, Vulnerability } from "./types";

export const INCIDENT_TYPES: Record<
  IncidentType,
  { label: string; short: string; base: number; hint: string; volunteerFriendly: boolean }
> = {
  medical_cold: { label: "Hypothermia or frostbite", short: "Cold injury", base: 70, hint: "Shivering, confusion, numb or white skin", volunteerFriendly: false },
  co_alarm: { label: "Carbon monoxide alarm or symptoms", short: "CO alarm", base: 75, hint: "Headache, dizziness, alarm sounding", volunteerFriendly: false },
  stranded_vehicle: { label: "Stuck or stranded in a vehicle", short: "Stranded vehicle", base: 50, hint: "Car in a ditch, snowed in, out of fuel", volunteerFriendly: true },
  no_heat: { label: "No heat at home", short: "No heat", base: 45, hint: "Furnace failed, can't afford fuel, broken boiler", volunteerFriendly: true },
  power_outage: { label: "Power outage", short: "Power out", base: 35, hint: "Lights and heating are off", volunteerFriendly: true },
  fall_injury: { label: "Fall on ice or injury", short: "Fall / injury", base: 50, hint: "Slipped, can't get up, possible fracture", volunteerFriendly: false },
  shelter_needed: { label: "Need a warm place to stay", short: "Needs shelter", base: 45, hint: "Outside with nowhere to go", volunteerFriendly: true },
  road_blocked: { label: "Road blocked or dangerous", short: "Road blocked", base: 25, hint: "Fallen tree, drift, crash, downed line", volunteerFriendly: false },
  flooding: { label: "Burst pipe or flooding", short: "Flooding", base: 30, hint: "Water coming in, frozen pipe burst", volunteerFriendly: true },
  wellness_check: { label: "Check on someone", short: "Wellness check", base: 35, hint: "Neighbour or relative not answering", volunteerFriendly: true },
  supplies: { label: "Need food, medicine or supplies", short: "Supplies", base: 25, hint: "Can't get out to buy essentials", volunteerFriendly: true },
  other: { label: "Something else", short: "Other", base: 30, hint: "Describe what's happening", volunteerFriendly: false },
};

export const VULNERABILITIES: Record<Vulnerability, { label: string; weight: number }> = {
  elderly: { label: "Someone over 65", weight: 12 },
  child: { label: "A baby or child", weight: 12 },
  medical_device: { label: "Relies on powered medical equipment", weight: 18 },
  disability: { label: "Someone with limited mobility", weight: 10 },
  pregnant: { label: "Someone pregnant", weight: 10 },
  pet: { label: "Pets", weight: 2 },
};

export const STATUS_FLOW: Status[] = ["reported", "assigned", "en_route", "on_scene", "resolved"];

export const STATUS_META: Record<Status, { label: string; resident: string }> = {
  reported: { label: "Reported", resident: "We have your request" },
  assigned: { label: "Assigned", resident: "Someone has taken your request" },
  en_route: { label: "On the way", resident: "Help is on the way" },
  on_scene: { label: "On scene", resident: "Help has arrived" },
  resolved: { label: "Resolved", resident: "Marked as resolved" },
  cancelled: { label: "Cancelled", resident: "Request cancelled" },
};

export const PRIORITY_META: Record<Priority, { label: string; color: string; ring: string }> = {
  critical: { label: "Critical", color: "var(--color-rescue)", ring: "rgba(255,91,20,.35)" },
  high: { label: "High", color: "var(--color-amber)", ring: "rgba(240,169,43,.35)" },
  medium: { label: "Medium", color: "var(--color-glacier)", ring: "rgba(47,127,191,.3)" },
  low: { label: "Low", color: "var(--color-slate)", ring: "rgba(110,129,148,.3)" },
};

export const HAZARD_META: Record<HazardKind, { label: string; color: string }> = {
  ice: { label: "Black ice", color: "#5FB6E8" },
  closed: { label: "Road closed", color: "#E0322B" },
  drift: { label: "Snow drift", color: "#B9D9EE" },
  downed_line: { label: "Downed power line", color: "#F0A92B" },
  crash: { label: "Crash", color: "#FF5B14" },
  plowed: { label: "Recently plowed", color: "#1F9D6E" },
  flooding: { label: "Flooding", color: "#2F7FBF" },
};

export const SHELTER_KIND: Record<ShelterKind, { label: string }> = {
  warming: { label: "Warming centre" },
  overnight: { label: "Overnight shelter" },
  charging: { label: "Charging point" },
  medical: { label: "Medical post" },
};

export const SKILLS: Record<Skill, { label: string; helps: IncidentType[] }> = {
  four_wheel_drive: { label: "4x4 or truck", helps: ["stranded_vehicle", "supplies", "shelter_needed", "wellness_check"] },
  first_aid: { label: "First aid trained", helps: ["wellness_check", "no_heat", "shelter_needed"] },
  snow_clearing: { label: "Shovel or snowblower", helps: ["stranded_vehicle", "wellness_check"] },
  spare_room: { label: "Spare warm room", helps: ["no_heat", "power_outage", "shelter_needed"] },
  generator: { label: "Generator or heater", helps: ["power_outage", "no_heat"] },
  supplies: { label: "Food, water, blankets", helps: ["supplies", "no_heat", "power_outage"] },
  translation: { label: "Speaks another language", helps: ["wellness_check", "other"] },
};

/** Buffalo, NY: lake-effect snow capital, used as the demo city. */
export const DEMO_CENTER = { lat: 42.8864, lng: -78.8784, name: "Buffalo, NY" };

/** Which request types each service is normally sent to. Dispatchers see everything. */
export const SERVICE_TYPES: Record<Service, IncidentType[]> = {
  EMS: ["medical_cold", "fall_injury", "co_alarm", "wellness_check", "no_heat", "shelter_needed", "other"],
  Fire: ["co_alarm", "stranded_vehicle", "flooding", "no_heat", "medical_cold", "road_blocked", "other"],
  Police: ["stranded_vehicle", "road_blocked", "wellness_check", "shelter_needed", "other"],
  Utility: ["power_outage", "road_blocked", "no_heat", "co_alarm"],
  "Public works": ["road_blocked", "flooding", "stranded_vehicle", "supplies"],
};

export const ROLE_LABEL = {
  resident: "Resident",
  volunteer: "Volunteer",
  responder: "Responder",
  dispatcher: "Dispatcher",
} as const;
