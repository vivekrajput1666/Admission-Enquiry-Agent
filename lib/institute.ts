import data from "@/data/institute.json";

export const institute = data;
export type Course = (typeof data.courses)[number];

export const formatInr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const courseOptions = [
  ...data.courses.map((c) => ({ value: c.id, label: c.name })),
  { value: "not-sure", label: "Not sure yet" },
];

export const courseLabel = (id: string) =>
  courseOptions.find((c) => c.value === id)?.label ?? id;
