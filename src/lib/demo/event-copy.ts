/** Display-time translation for demo event titles stored in Italian. */
export function translateDemoEventTitle(
  title: string,
  t: (text: string) => string,
) {
  const match = /^Festa da (.+)$/.exec(title);
  if (!match) return t(title);
  return t("Festa da {name}").replaceAll("{name}", match[1]);
}
