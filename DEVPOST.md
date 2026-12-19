# Frostline: Devpost submission draft

## Inspiration
Every winter storm follows the same pattern. Phone lines jam, people post for help on social media, and responders can't tell a stranded driver with a child from someone who needs groceries. Meanwhile neighbours with 4x4s and spare rooms want to help but don't know who needs them.

## What it does
Frostline is one live platform for winter emergencies, connecting residents, volunteers and emergency responders.

- **SOS in seconds.** Three quick steps, or one tap to send just your location. It attaches GPS and the live wind chill.
- **Transparent triage.** Every request is scored from 0 to 100, and every point has a reason the responder can read, like "wind chill −31°C: frostbite in under 30 minutes (+12)". There's no black box.
- **Live tracking.** The person in trouble watches help arrive, chats with the crew and sees what to do while they wait.
- **Responder console.** A night-shift command centre: priority queue, live map, assign, dispatch, and send volunteers.
- **Weather operations.** Every warm place and hospital is rated hour by hour for ice, cold, wind, snow and visibility, with radar playback.
- **Volunteers.** Matched to nearby non-critical jobs by skill and distance. Critical calls never go to volunteers.
- **Warm places.** Real shelters from FEMA's live National Shelter System and OpenStreetMap, plus warming centres responders open for a storm with live capacity. One tap for directions or to call ahead.
- **Prepare.** Personalised kits, a frostbite calculator and offline safety guides.
- **Host homes.** Neighbours offer a spare warm room. Only responders see the offers; a dispatcher asks the best fit, the host says yes or no, and only then does the guest get the address.
- **Works offline.** If there's no signal, the SOS is saved on the phone and sends itself when the signal returns.
- **Storm drill.** Simulates a blizzard so responders can rehearse, and so it can be demoed on a calm day.
- **Roles enforced by the server.** The public never sees names, phone numbers or exact locations.

## How we built it
Next.js 16, React 19, TypeScript and Tailwind CSS 4, deployed on Vercel. Maps use Leaflet with Esri basemaps. Live data comes from the FEMA National Shelter System (open shelters), Open-Meteo (forecast), the US National Weather Service (official alerts), RainViewer (radar) and OpenStreetMap (place names, hospitals, fire stations). Authentication uses scrypt and signed cookies. A service worker and a local queue keep SOS working offline.

## Tools we used, and what we wrote
<!-- Edit this honestly before submitting. -->
- **AI:** Frostline was built with Claude Code (Anthropic's AI coding assistant), directed by me. I chose the problem, the features, the roles and permissions model, and the design direction, and I tested and reviewed the work.
- **Libraries:** Next.js, React, Tailwind CSS, Leaflet, Lucide icons.
- **APIs and data:** FEMA National Shelter System, Open-Meteo, NWS, RainViewer, OpenStreetMap (Nominatim, Overpass), Esri basemap tiles.
- **Written for this project during the hackathon:** all application code, including the triage rules, the cold-exposure maths, the permission model, the offline queue and every page.

## Challenges
- Making triage explainable instead of a black box.
- Keeping SOS working with no signal.
- Making sure privacy is enforced by the server, not just hidden in the UI.
- Public map and OpenStreetMap services failing during development, which needed fallbacks.

## What we learned
<!-- Add your own: e.g. how wind chill and frostbite timing are calculated, how responders triage, designing for stressed users. -->

## What's next
SMS fallback for SOS, real agency onboarding instead of access codes, push notifications, and multi-language support.

## Try it
- Live: https://frostline-blue.vercel.app
- Code: https://github.com/Temiloluwagboyega/frostline
- Sign in with the one-click demo accounts (Dispatcher, Paramedic, Volunteer…) and turn on **Run storm drill**.
