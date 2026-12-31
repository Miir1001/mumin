import { Badge, type BadgeTone } from "@/components/ui/badge";

export type PublicationStatus = "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED" | "DELETED";
export type AppointmentStatus = "PENDING" | "CONFIRMED" | "DECLINED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

const tones: Record<PublicationStatus | AppointmentStatus, BadgeTone> = {
  DRAFT: "neutral", PUBLISHED: "success", UNPUBLISHED: "warning", SUSPENDED: "error", DELETED: "neutral",
  PENDING: "warning", CONFIRMED: "success", DECLINED: "error", CANCELLED: "neutral", COMPLETED: "accent", NO_SHOW: "error",
};

/** The caller supplies translated text; the tone follows from the status. */
export function StatusBadge({ status, label }: { status: PublicationStatus | AppointmentStatus; label: string }) {
  return <Badge tone={tones[status]}>{label}</Badge>;
}
