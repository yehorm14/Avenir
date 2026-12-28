export const NOT_PUBLISHED = "Not published";

export const pounds = (amount: number | null) =>
  amount === null
    ? NOT_PUBLISHED
    : `£${Math.round(amount).toLocaleString("en-GB")}`;

/** For axis marks: £45k. */
export const shortPounds = (amount: number) =>
  amount ? `£${Math.round(amount / 1000)}k` : "£0";

export const wholeNumber = (value: number | null) =>
  value === null ? NOT_PUBLISHED : Math.round(value).toLocaleString("en-GB");

/** A fraction as a signed percentage: 0.026 is +2.6%. */
export function signedPercent(fraction: number | null) {
  if (fraction === null) return NOT_PUBLISHED;
  const size = Math.abs(fraction * 100).toFixed(1);
  if (size === "0.0") return "0.0%";
  return `${fraction > 0 ? "+" : "−"}${size}%`;
}

const isPlural = (name: string) => {
  const first = name.split(/ and | in |,| or /)[0];
  return /[^s]s\b/.test(first) || /[^s]s$/.test(name);
};

/** A job name inside a sentence: "a software developer", but "care workers and home carers". */
export function asWorker(name: string) {
  const inSentence = /^[A-Z]{2}/.test(name)
    ? name
    : name[0].toLowerCase() + name.slice(1);
  if (isPlural(name)) return inSentence;
  return `${/^([aeio]|HR\b|NHS\b)/i.test(name) ? "an" : "a"} ${inSentence}`;
}
