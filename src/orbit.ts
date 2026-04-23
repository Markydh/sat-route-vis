import { twoline2satrec } from "../node_modules/satellite.js/dist/io.js";
import {
  eciToGeodetic,
  degreesLat,
  degreesLong,
} from "../node_modules/satellite.js/dist/transforms.js";
import {
  gstime,
  propagate,
} from "../node_modules/satellite.js/dist/propagation.js";
import type { SatPosition, SatRecord } from "./types";

export function propagateSat(sat: SatRecord, time: Date): SatPosition | null {
  const satrec = twoline2satrec(sat.line1, sat.line2);
  const result = propagate(satrec, time);

  if (!result || !result.position) return null;

  const gmst = gstime(time);
  const geo = eciToGeodetic(result.position, gmst);

  return {
    id: sat.id,
    name: sat.name,
    lon: degreesLong(geo.longitude),
    lat: degreesLat(geo.latitude),
    heightMeters: geo.height * 1000,
  };
}

export function propagateAll(sats: SatRecord[], time: Date): SatPosition[] {
  return sats
    .map((sat) => propagateSat(sat, time))
    .filter((x): x is SatPosition => x !== null);
}
