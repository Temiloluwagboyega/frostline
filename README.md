# Frostline

**One live platform for winter emergencies: residents ask for help, responders triage and dispatch, volunteers pick up the jobs that don't need an ambulance.**

Built for Hackstead: Winterfest, whose theme is Winter Emergency Services.

**Live:** https://frostline-blue.vercel.app

## The problem

When a blizzard or extreme cold hits, help requests arrive faster than responders can sort them. Information is scattered across weather sites, social media and phone lines. People who need a warm room, a lift or a delivery of insulin end up in the same queue as someone with hypothermia.

## What Frostline does

One request, start to finish:

1. A driver stuck in a drift presses **SOS**. GPS, live wind chill, and who is with them (a child, someone on oxygen) are attached.
2. Frostline **triages** it from 0 to 100 and **shows every reason**: "Wind chill −31°C: frostbite in under 30 min (+12)". It's rule-based and transparent, with no black box.
3. It jumps to the top of the **responder console**. A unit takes it and sets an ETA. Simpler jobs are matched to **volunteers** by skill and distance.
4. The driver **tracks** help arriving live, messages the crew and sees **what to do while they wait**.

## Features

| Area | What it does |
| --- | --- |
| **SOS** | Three quick steps, or one tap to send just your location. Live triage preview. Works with no signal: the request is saved on the phone and sends itself when you reconnect. |
| **Tracking** | Live status (Reported, Assigned, On the way, On scene, Resolved), ETA countdown, crew chat, nearest warm places, share link for family. |
| **Responder console** | Dark command-centre view: priority queue, counters, live map, explainable triage, assign and status controls, volunteer suggestions, weather warnings, alert sound. |
| **Live map** | Help requests, road hazards (black ice, closures, drifts, downed lines), warm places, and real hospitals, fire stations and police from OpenStreetMap. Animated precipitation radar with a playback timeline. Anyone can report or confirm a hazard. |
| **Warm places** | Warming centres, overnight shelters, charging points and medical posts, with live capacity bars. Staff update occupancy, residents report "full", anyone can add a place. |
| **Volunteers** | Sign up with your skills (4x4, first aid, spare room, generator…). See nearby non-critical requests ranked by how well you match, take one, and update progress. |
| **Prepare** | Personalised home, car, medicine, pet and kids kits, a readiness score, a wind-chill and frostbite calculator, offline safety guides, and a printable family plan. |
| **Weather** | Live conditions and a 5-day forecast. Official US National Weather Service alerts, plus warnings Frostline raises from the forecast everywhere else. |
| **Weather operations** | For responders: every warm place, hospital and fire station rated hour by hour for the next 24 hours (ice accretion, wind chill, wind, gusts, snow, visibility, rain), ranked by risk. Radar playback and an incident heat layer. |
| **Real shelters** | Warm places merges four sources, each labelled: FEMA's National Shelter System (official shelters open right now, US-wide, live), OpenStreetMap (permanent shelters worldwide, with phone and website), places responders add (live capacity), and demo listings for Buffalo. |
| **Host homes** | Neighbours offer a spare room with beds and house rules (children, pets, step-free). Only responders see the offers. A dispatcher asks the best-fitting host, the host accepts or declines, and only then does the guest get the address, directions and a chat with the host. |
| **Accounts and roles** | Residents, volunteers, responders and dispatchers each see different things, and the server enforces it (see below). |
| **Storm drill** | One switch simulates a clearly labelled blizzard, so responders can rehearse and the app can be demoed on a calm day. |
| **Installable PWA** | Add to the home screen. Guides, checklists and SOS keep working offline. |

## Who sees what

The rules live on the server (`lib/visibility.ts` and the API routes), not just in the page.

| Role | How you join | What you see and can do |
| --- | --- | --- |
| Anyone | No account needed | Ask for help, the public map with names, phone numbers and messages removed and locations blurred to about 100 m |
| Reporter | The phone that sent the request (a private token) | Their own request in full, chat with the crew, cancel it |
| Resident | Sign up | The same, across devices |
| Volunteer | Sign up with skills and location | Nearby non-critical requests; the exact location, name and chat only after taking one; can't take critical calls |
| Host | A volunteer who offers a spare warm room | Gets asked to take someone in and accepts or declines; the guest sees the address only after they accept; nobody but responders sees the offer |
| Responder | Sign up with an agency access code and unit | The console with full details, filtered to their service's call types by default; assign themselves, update status, send volunteers |
| Dispatcher | Agency dispatch code | Everything, plus resetting the demo |

### Demo accounts

The sign-in page has one-click buttons for each role. To sign in by hand, use any of these emails with the password `frostline-demo`:
- dispatch@frostline.demo
- medic12@frostline.demo
- engine4@frostline.demo
- utility3@frostline.demo
- jo@frostline.demo
- sam@frostline.demo
- aisha@frostline.demo (host)

Demo agency codes for sign-up: `BUFFALO-EMS`, `BUFFALO-FIRE`, `BUFFALO-POLICE`, `BUFFALO-UTILITY`, `BUFFALO-ROADS`, `BUFFALO-DISPATCH`.

## How it's built

- **Next.js 16** (App Router), React 19, TypeScript and Tailwind CSS 4. The frontend and the API live in one app.
- **Leaflet** maps with Esri Canvas basemaps.
- **Open-Meteo** for the forecast, **US National Weather Service** for official alerts, **RainViewer** for radar, **OpenStreetMap** (Nominatim and Overpass) for place names and emergency services.
- **Storage:** in memory by default; set the Upstash Redis variables in `.env.example` so all devices share live data.
- **Auth:** scrypt password hashing and HMAC-signed, httpOnly session cookies (`lib/auth.ts`). Set `AUTH_SECRET` in production.
- **Type:** Big Shoulders, drawn for Chicago's civic signage, for readings and headings; Public Sans, from the US Web Design System, for text.
- **Offline:** a service worker plus a local queue for SOS requests.

### Code map

```
app/            pages: / sos track/[id] map warm volunteer prepare console, plus api/*
components/     Shell, map, sos, console, warm, volunteer, prepare
lib/triage.ts   the transparent triage rules
lib/cold.ts     wind chill (Environment Canada / NWS formula) and frostbite bands
lib/store.ts    memory or Redis persistence
lib/seed.ts     demo city data (Buffalo, NY)
public/sw.js    offline support
```

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

The demo city is Buffalo, NY, pre-filled with sample requests, hazards and warm places. All of it is demo data. Press **Use my location** to switch to where you are. Turn on **Run storm drill** to see the app under blizzard conditions. Responders can press **Reset demo** in the console.

## Important

Frostline is a hackathon prototype, not a replacement for emergency services. If someone's life is in danger, call 911 (US and Canada) or 112 (Europe).

## Credits

Map data © OpenStreetMap contributors (ODbL). Tiles © Esri. Weather data from Open-Meteo (CC BY 4.0) and the US National Weather Service. Radar © RainViewer. Icons from Lucide.
