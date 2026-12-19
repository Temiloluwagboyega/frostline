import type { IncidentType } from "./types";

/** What to do while help is coming. Short, plain, and in the order that matters. */
export const WHILE_YOU_WAIT: Record<IncidentType, string[]> = {
  stranded_vehicle: [
    "Stay with the car. It is easier to find than a person on foot.",
    "Clear snow from the exhaust pipe before running the engine.",
    "Run the engine and heater for 10 minutes each hour, with a window open a crack.",
    "Turn on the inside light while the engine runs so rescuers can see you.",
    "Move your arms and legs to keep blood flowing. Huddle together if you are not alone.",
  ],
  no_heat: [
    "Gather everyone in one small room and close the doors.",
    "Put on layers, a hat and dry socks. Use blankets and sleeping bags.",
    "Never use an oven, grill or outdoor heater to warm the house.",
    "Cover windows with blankets and block draughts under doors with towels.",
    "If the room drops below 10°C, go to a warming centre.",
  ],
  power_outage: [
    "Keep fridge and freezer doors closed.",
    "Use torches, not candles, if you can.",
    "Run generators outside only, at least 6 m from doors and windows.",
    "Unplug electronics so they are not damaged when power comes back.",
    "If someone needs powered medical equipment, say so in your report.",
  ],
  medical_cold: [
    "Move the person somewhere warm and out of the wind.",
    "Remove wet clothing and wrap them in dry blankets, covering the head.",
    "Warm the chest, neck and groin first, not the hands and feet.",
    "Give warm, sweet drinks only if they are awake and can swallow.",
    "Do not rub frostbitten skin or use hot water. If they stop breathing, start CPR.",
  ],
  co_alarm: [
    "Get everyone outside into fresh air now, including pets.",
    "Leave the door open behind you if it is safe.",
    "Do not go back in until responders say it is safe.",
    "Tell responders if anyone has a headache, dizziness or nausea.",
  ],
  fall_injury: [
    "Do not move the person if you think the neck or back is hurt.",
    "Put a coat or blanket under and over them to stop heat loss from the ground.",
    "Press firmly on any bleeding with a clean cloth.",
    "Keep them talking and note what time the fall happened.",
  ],
  shelter_needed: [
    "Head to the nearest open warming centre shown below.",
    "While you travel, go into shops, stations or lobbies to warm up.",
    "Keep your head, hands and feet covered. Change out of wet socks.",
    "Keep your phone in an inside pocket so the battery lasts longer.",
  ],
  road_blocked: [
    "Stay well back from fallen trees and anything touching power lines.",
    "Turn on hazard lights and warn other drivers if it is safe.",
    "Do not try to drive through deep drifts or standing water.",
  ],
  flooding: [
    "Turn off the main water valve if you can reach it safely.",
    "Switch off electricity to wet areas at the breaker, only if you are dry.",
    "Move valuables and medicines upstairs or onto high shelves.",
  ],
  wellness_check: [
    "Try calling them once more and leave a message.",
    "Tell us their address, age and any health conditions you know about.",
    "If you can see them through a window and they are not moving, choose a cold injury report instead.",
  ],
  supplies: [
    "List exactly what you need, including medicine names and doses.",
    "Ration water and medicine until the delivery arrives.",
    "Keep your phone on so the volunteer can reach you.",
  ],
  other: [
    "Stay somewhere warm and dry if you can.",
    "Keep your phone charged and on.",
    "If anyone's life is in danger, also call your local emergency number.",
  ],
};
