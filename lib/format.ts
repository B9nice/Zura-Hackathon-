export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function timeUntil(value: string): string {
  const diff = new Date(value).getTime() - Date.now();
  if (diff <= 0) return "expired";
  const hours = Math.floor(diff / 3600_000);
  const minutes = Math.floor((diff % 3600_000) / 60_000);
  return hours > 0 ? `${hours}h ${minutes}m left` : `${minutes}m left`;
}

export function statusLabel(status: string): string {
  return (
    {
      active: "Active",
      completed: "Completed",
      pending: "Pending",
      confirmed: "Confirmed",
      expired: "Expired",
      cancelled: "Cancelled",
      rejected: "Rejected",
      flagged: "Flagged",
    } as Record<string, string>
  )[status] ?? status.replace(/_/g, " ");
}

export function eventLabel(eventType: string): string {
  return (
    {
      created: "Chain created",
      handover_initiated: "Handover initiated",
      handover_confirmed: "Receipt confirmed",
      delivery_completed: "Delivery completed",
      flagged: "Suspicious activity flagged",
      evidence_attached: "Evidence attached",
    } as Record<string, string>
  )[eventType] ?? eventType.replace(/_/g, " ");
}

export function shortHash(hash: string | null | undefined): string {
  if (!hash) return "—";
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}
