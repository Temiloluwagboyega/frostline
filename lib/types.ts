export type IncidentType =
  | "stranded_vehicle"
  | "no_heat"
  | "power_outage"
  | "medical_cold"
  | "fall_injury"
  | "road_blocked"
  | "flooding"
  | "co_alarm"
  | "shelter_needed"
  | "wellness_check"
  | "supplies"
  | "other";

export type Status = "reported" | "assigned" | "en_route" | "on_scene" | "resolved" | "cancelled";
export type Priority = "critical" | "high" | "medium" | "low";
export type Vulnerability = "elderly" | "child" | "medical_device" | "disability" | "pregnant" | "pet";

export interface TimelineEntry {
  at: string;
  status?: Status;
  note: string;
  by: string;
}

export interface Message {
  at: string;
  from: "reporter" | "responder" | "volunteer" | "system";
  name?: string;
  text: string;
}

export interface Assignee {
  kind: "responder" | "volunteer";
  userId?: string;
  name: string;
  unit?: string;
  etaMinutes?: number;
}

export interface WeatherSnapshot {
  tempC: number;
  windChillC: number;
  windKph: number;
  snowfallCm: number;
}

export interface Incident {
  id: string;
  ref: string;
  type: IncidentType;
  description: string;
  lat: number;
  lng: number;
  address?: string;
  people: number;
  vulnerable: Vulnerability[];
  outdoors: boolean;
  hasHeat: boolean;
  name?: string;
  phone?: string;
  /** Lets the person who reported it follow and update it without an account. Never sent to other clients. */
  reporterToken?: string;
  reporterUserId?: string;
  /** True when sensitive fields were removed for the viewer. */
  redacted?: boolean;
  volunteerOk: boolean;
  priority: Priority;
  score: number;
  reasons: string[];
  status: Status;
  assignee?: Assignee;
  /** A local host home offered to this person by a dispatcher. */
  placement?: Placement;
  weather?: WeatherSnapshot;
  timeline: TimelineEntry[];
  messages: Message[];
  createdAt: string;
  updatedAt: string;
}

export type HazardKind = "ice" | "closed" | "drift" | "downed_line" | "crash" | "plowed" | "flooding";

export interface Hazard {
  id: string;
  kind: HazardKind;
  lat: number;
  lng: number;
  note: string;
  confirmations: number;
  createdAt: string;
}

export type ShelterKind = "warming" | "overnight" | "charging" | "medical";
export type ShelterStatus = "open" | "full" | "closed";

export interface Shelter {
  id: string;
  name: string;
  kind: ShelterKind;
  lat: number;
  lng: number;
  address: string;
  hours: string;
  capacity: number;
  occupancy: number;
  status: ShelterStatus;
  amenities: string[];
  petsAllowed: boolean;
  phone?: string;
  updatedAt: string;
  /** Where this listing comes from. Missing means demo data. */
  source?: ShelterSource;
  /** Who runs it or listed it (an agency, the Red Cross, an OSM operator tag). */
  org?: string;
  website?: string;
  /** False when the source doesn't publish capacity: show "call ahead" instead of a bar. */
  capacityKnown?: boolean;
  /** Listings from outside feeds can't be edited in Frostline. */
  readOnly?: boolean;
}

export type ShelterSource = "demo" | "agency" | "fema" | "osm";

export type Skill = "four_wheel_drive" | "first_aid" | "snow_clearing" | "spare_room" | "generator" | "supplies" | "translation";

export interface Volunteer {
  id: string;
  userId?: string;
  name: string;
  skills: Skill[];
  lat: number;
  lng: number;
  available: boolean;
  tasksDone: number;
  createdAt: string;
  /** A warm room this volunteer offers. Only responders, dispatchers and the host ever see it. */
  host?: HostOffer;
}

export interface HostOffer {
  active: boolean;
  /** Exact address, shared with the guest only after the host accepts. */
  address: string;
  beds: number;
  bedsFree: number;
  petsOk: boolean;
  kidsOk: boolean;
  accessible: boolean;
  smokeFree: boolean;
  until: "tonight" | "storm" | "week";
  note?: string;
  updatedAt: string;
}

export interface Placement {
  volunteerId: string;
  hostUserId?: string;
  hostName: string;
  status: "offered" | "accepted" | "declined" | "ended";
  offeredBy: string;
  at: string;
  /** Filled in only once the host accepts. */
  address?: string;
  lat?: number;
  lng?: number;
  note?: string;
}

export type Role = "resident" | "volunteer" | "responder" | "dispatcher";
export type Service = "EMS" | "Fire" | "Police" | "Utility" | "Public works";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** Responders and dispatchers */
  agency?: string;
  unit?: string;
  service?: Service;
  volunteerId?: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export type PublicUser = Omit<User, "passwordHash" | "salt">;

export interface DB {
  users: User[];
  incidents: Incident[];
  hazards: Hazard[];
  shelters: Shelter[];
  volunteers: Volunteer[];
  seededAt: string;
}

export interface WeatherAlert {
  id: string;
  event: string;
  severity: string;
  headline: string;
  description: string;
  instruction?: string;
  onset?: string;
  ends?: string;
  area?: string;
  source: "nws" | "derived";
}

export interface WeatherReport {
  lat: number;
  lng: number;
  place?: string;
  current: {
    tempC: number;
    feelsC: number;
    windKph: number;
    gustKph: number;
    snowDepthCm: number;
    snowfallCm: number;
    humidity: number;
    code: number;
    isDay: boolean;
    visibilityM: number;
  };
  hourly: { time: string; tempC: number; snowfallCm: number; precipProb: number; windKph: number }[];
  daily: { date: string; minC: number; maxC: number; snowCm: number; code: number }[];
  alerts: WeatherAlert[];
  frostbiteMinutes: number | null;
  risk: { level: Priority; label: string; summary: string };
}

export interface Place {
  id: string;
  name: string;
  kind: "hospital" | "fire_station" | "police" | "shelter" | "pharmacy" | "fuel";
  lat: number;
  lng: number;
}
