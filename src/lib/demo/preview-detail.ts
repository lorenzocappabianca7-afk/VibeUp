/** Turns the Italian preview line into the current language. */
export function translatePreviewDetail(
  detail: string,
  t: (text: string) => string,
) {
  if (!detail) return detail;
  return detail
    .split(" · ")
    .map((part) => {
      const guests = /^(\d+) ospit[ei]$/.exec(part);
      if (!guests) return t(part);
      const count = guests[1];
      return count === "1"
        ? t("1 ospite")
        : t("{count} ospiti").replaceAll("{count}", count);
    })
    .join(" · ");
}
