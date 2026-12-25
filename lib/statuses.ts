export const STATUSES = ["New", "Contacted", "Joined", "Not interested"] as const;
export type Status = (typeof STATUSES)[number];
