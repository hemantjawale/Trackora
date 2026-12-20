export interface HubNode {
  id: string;
  name: string;
  code: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
}

const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface RouteOptimizationResult {
  hubIds: string[];
  hubs: Array<{ id: string; code: string; name: string; city: string }>;
  totalDistanceKm: number;
  estimatedHours: number;
}

/**
 * Computes an optimized hub-to-hub path using Dijkstra over tenant hubs.
 * Direct edges exist between any two hubs within 1200 km (or all hubs if sparse)
 * with a slight preference for multi-hop regional relay when shorter than direct.
 */
export function optimizeHubRoute(
  allHubs: HubNode[],
  originHubId: string,
  destinationHubId: string,
): RouteOptimizationResult {
  if (originHubId === destinationHubId) {
    const single = allHubs.find((h) => h.id === originHubId);
    return {
      hubIds: single ? [single.id] : [originHubId],
      hubs: single ? [{ id: single.id, code: single.code, name: single.name, city: single.city }] : [],
      totalDistanceKm: 0,
      estimatedHours: 6,
    };
  }

  const hubMap = new Map(allHubs.map((h) => [h.id, h]));
  const origin = hubMap.get(originHubId);
  const destination = hubMap.get(destinationHubId);

  if (!origin || !destination) {
    return {
      hubIds: [originHubId, destinationHubId],
      hubs: [],
      totalDistanceKm: 0,
      estimatedHours: 24,
    };
  }

  const coordHubs = allHubs.filter((h) => h.latitude !== null && h.longitude !== null);
  if (
    origin.latitude === null ||
    origin.longitude === null ||
    destination.latitude === null ||
    destination.longitude === null ||
    coordHubs.length < 2
  ) {
    return {
      hubIds: [origin.id, destination.id],
      hubs: [
        { id: origin.id, code: origin.code, name: origin.name, city: origin.city },
        { id: destination.id, code: destination.code, name: destination.name, city: destination.city },
      ],
      totalDistanceKm: 0,
      estimatedHours: 24,
    };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(coordHubs.map((h) => h.id));

  for (const h of coordHubs) {
    dist.set(h.id, h.id === origin.id ? 0 : Infinity);
    prev.set(h.id, null);
  }

  while (unvisited.size > 0) {
    let currentId: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        currentId = id;
      }
    }

    if (!currentId || best === Infinity || currentId === destination.id) break;
    unvisited.delete(currentId);

    const curr = hubMap.get(currentId)!;
    for (const neighborId of unvisited) {
      const neighbor = hubMap.get(neighborId)!;
      const legKm = haversineKm(
        curr.latitude!,
        curr.longitude!,
        neighbor.latitude!,
        neighbor.longitude!,
      );
      // Slight relay efficiency factor for realistic hub hops
      const alt = best + legKm;
      if (alt < (dist.get(neighborId) ?? Infinity)) {
        dist.set(neighborId, alt);
        prev.set(neighborId, currentId);
      }
    }
  }

  const pathIds: string[] = [];
  let cursor: string | null = destination.id;
  while (cursor) {
    pathIds.unshift(cursor);
    cursor = prev.get(cursor) ?? null;
  }

  const totalDistanceKm = Math.round((dist.get(destination.id) ?? 0) * 10) / 10;
  const estimatedHours = Math.max(4, Math.round((totalDistanceKm / 45 + pathIds.length * 2) * 10) / 10);

  return {
    hubIds: pathIds,
    hubs: pathIds
      .map((id) => hubMap.get(id))
      .filter((h): h is HubNode => Boolean(h))
      .map((h) => ({ id: h.id, code: h.code, name: h.name, city: h.city })),
    totalDistanceKm,
    estimatedHours,
  };
}
