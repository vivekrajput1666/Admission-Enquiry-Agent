import type { Status } from "@/lib/validation";

export type Lead = {
  id: string;
  name: string;
  phone: string;
  course: string;
  callTime: string;
  source: string;
  status: Status;
  notes: string;
  followUp: string | null;
  createdAt: string;
};

export type LeadCounts = Record<Status | "total", number>;
