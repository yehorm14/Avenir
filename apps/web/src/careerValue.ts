import type { Career } from "./types";

export const directPlanSocs = [
  "2134",
  "3544",
  "2133",
  "2135",
  "2422",
  "2421",
  "2433",
];
export const value = (c: Career, key: string) => {
  const m = c.metrics[key];
  return !m || m.status === "pending" || m.flags?.includes("suppressed")
    ? null
    : m.value;
};
