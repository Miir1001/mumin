import type { Names } from "@/types/admin";
import type { Locale } from "@/i18n/routing";
import type { AppointmentStatus } from "@/components/dashboard/status-badge";

export type User = {
  full_name: string; phone_number: string; email: string; role: "SUPER_ADMIN" | "BUSINESS_OWNER" | "CUSTOMER"; language: Locale;
  notify_sms: boolean; notify_email: boolean; email_verified: boolean; telegram_connected: boolean; unread: number;
};

export type OwnVisit = {
  id: number; service_names: Names; price: number; employee_name: string; starts_at: string; ends_at: string;
  status: AppointmentStatus; note: string; reason: string; cancelled_by_customer: boolean; can_cancel: boolean; can_review: boolean;
  business: { slug: string; name: string; category: string; cover_url: string; phone: string; address: string; is_public: boolean };
};

/** What the business and the Super Admin see. */
export type Visit = {
  id: number; business_id: number; business_name: string; customer_name: string; customer_phone: string; note: string;
  service_names: Names; price: number; employee: number | null; employee_name: string; starts_at: string; ends_at: string;
  status: AppointmentStatus; reason: string; cancelled_by_customer: boolean; created_at: string; has_started: boolean;
};
export type Block = { id: number; employee: number | null; employee_name: string; starts_at: string; ends_at: string; note: string };
export type Calendar = {
  accepts_bookings: boolean; employees: { id: number; name: string }[]; appointments: Visit[]; blocks: Block[];
};

export type Availability = { accepts_bookings: boolean; cancel_hours: number; days: { date: string; times: string[] }[] };

export type Review = { id: number; author: string; service_names: Names; rating: number; text: string; reply: string; created_at: string };
export type ReviewPage = { count: number; page: number; page_count: number; results: Review[]; ratings: number[] };
export type OwnerReview = Review & { business_id: number; business_name: string };
export type ReviewStatus = "PENDING" | "PUBLISHED" | "HIDDEN" | "REMOVED";
export type AdminReview = OwnerReview & { customer_name: string; customer_phone: string; status: ReviewStatus; review_note: string };
export type OwnReview = {
  id: number; business_name: string; business_slug: string; rating: number; text: string; reply: string;
  status: Exclude<ReviewStatus, "REMOVED">; review_note: string; created_at: string;
};
export type ReportReason = "WRONG_INFO" | "FAKE" | "OFFENSIVE" | "BAD_EXPERIENCE" | "OTHER";
export type Report = {
  id: number; business_id: number; business_name: string; reporter_name: string; reporter_phone: string; reason: ReportReason;
  review: { id: number; rating: number; text: string; status: ReviewStatus } | null;
  text: string; status: "OPEN" | "RESOLVED" | "DISMISSED"; note: string; created_at: string;
};

export type Notice = { id: number; text: string; link: string; is_read: boolean; created_at: string };
export type SavedSpecialist = { id: number; name: string; specialty: string; business_slug: string; business_name: string };
