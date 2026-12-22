import type { ShipmentStatus } from '../generated/prisma/enums';

/**
 * Strict shipment lifecycle state machine:
 * - No backward transitions (e.g., DELIVERED -> CREATED, PICKED_UP -> CREATED).
 * - Allows sorting facility loops: IN_TRANSIT <-> AT_SORTING_FACILITY.
 * - Allows delivery retries: OUT_FOR_DELIVERY -> FAILED -> RETRY -> OUT_FOR_DELIVERY.
 * - DELIVERED allows post-delivery RETURNED; RETURNED is terminal.
 */
export const SHIPMENT_STATUS_TRANSITIONS: Record<ShipmentStatus, ShipmentStatus[]> = {
  CREATED: ['PICKED_UP'],
  PICKED_UP: ['AT_SORTING_FACILITY'],
  AT_SORTING_FACILITY: ['IN_TRANSIT'],
  IN_TRANSIT: ['AT_SORTING_FACILITY', 'OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED'],
  FAILED: ['RETRY', 'RETURNED'],
  RETRY: ['OUT_FOR_DELIVERY', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  RETURNED: [],
  FAILED_RETRY_RETURNED: [],
};

export function getValidNextStatuses(currentStatus: ShipmentStatus): ShipmentStatus[] {
  return SHIPMENT_STATUS_TRANSITIONS[currentStatus] ?? [];
}

export function isValidStatusTransition(from: ShipmentStatus, to: ShipmentStatus): boolean {
  return getValidNextStatuses(from).includes(to);
}
