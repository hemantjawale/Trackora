import { SHIPMENT_STATUS_LABELS, type ShipmentStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<ShipmentStatus, string> = {
  CREATED: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20',
  PICKED_UP: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
  AT_SORTING_FACILITY: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
  IN_TRANSIT: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
  OUT_FOR_DELIVERY: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/20',
  DELIVERED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  FAILED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
  RETRY: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/25',
  RETURNED: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/25',
  FAILED_RETRY_RETURNED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
};

export function StatusBadge({
  status,
  className,
}: {
  status: ShipmentStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        STATUS_STYLES[status],
        className,
      )}
    >
      {SHIPMENT_STATUS_LABELS[status]}
    </span>
  );
}
