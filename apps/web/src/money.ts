export const money = (v: number | null | undefined) =>
  v == null
    ? "Not available"
    : new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "GBP",
        maximumFractionDigits: 0,
      }).format(v);
export const percent = (v: number | null | undefined) =>
  v == null ? "Not available" : `${v > 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;
