/**
 * Shared enum unions.
 *
 * Previously these came from the generated Prisma client. With Mongoose the
 * schema holds the runtime enum and this file holds the TypeScript union, so
 * the two must agree — the arrays are exported from the model files and the
 * types are derived from them rather than written twice.
 */
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  RESERVATION_STATUSES,
} from "@/lib/db/models/commerce";
import { INQUIRY_STATUSES, INQUIRY_TYPES, ROLES } from "@/lib/db/models/people";
import { ARTWORK_STATUSES, PHYSICAL_LOCATIONS } from "@/lib/db/models/catalogue";

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export type InquiryType = (typeof INQUIRY_TYPES)[number];
export type Role = (typeof ROLES)[number];
export type ArtworkStatus = (typeof ARTWORK_STATUSES)[number];
export type PhysicalLocation = (typeof PHYSICAL_LOCATIONS)[number];
