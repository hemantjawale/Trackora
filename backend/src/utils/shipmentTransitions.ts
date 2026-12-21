import type { ShipmentStatus } from '../generated/prisma/enums';

export const SHIPMENT_STATUS_TRANSITIONS: Record<ShipmentStatus, ShipmentStatus[]> = {
  CREATED: ['PICKED_UP', 'AT_SORTING_FACILITY', 'FAILED_RETRY_RETURNED'],
  PICKED_UP: ['AT_SORTING_FACILITY', 'IN_TRANSIT', 'FAILED_RETRY_RETURNED'],
  AT_SORTING_FACILITY: ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'FAILED_RETRY_RETURNED'],
  IN_TRANSIT: ['AT_SORTING_FACILITY', 'OUT_FOR_DELIVERY', 'FAILED_RETRY_RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED_RETRY_RETURNED'],
  FAILED_RETRY_RETURNED: ['PICKED_UP', 'AT_SORTING_FACILITY', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'],
  DELIVERED: [],
};

export function getValidNextStatuses(currentStatus: ShipmentStatus): ShipmentStatus[] {
  return SHIPMENT_STATUS_TRANSITIONS[currentStatus] ?? [];
}

export function isValidStatusTransition(from: ShipmentStatus, to: ShipmentStatus): boolean {
  if (from === to) return true;
  return getValidNextStatuses(from).includes(to);
}
