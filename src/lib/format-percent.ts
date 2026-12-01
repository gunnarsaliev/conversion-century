// "69,4%" in Bulgarian, "69.4%" in English. Bulgarian uses a decimal comma.
// By default up to two decimals, trailing zeros dropped. Pass `decimals` for
// a fixed number of decimals.
export function formatPercent(
  value: number | string,
  locale: string,
  decimals?: number,
): string {
  const number = new Intl.NumberFormat(locale === "bg" ? "bg-BG" : "en-US", {
    minimumFractionDigits: decimals ?? 0,
    maximumFractionDigits: decimals ?? 2,
    useGrouping: false,
  }).format(Number(value));
  return `${number}%`;
}
