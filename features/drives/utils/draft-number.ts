/**
 * A number typed into a drive form, for the live preview only: the parsed
 * value when it is a real, finite number, otherwise null ("Not set").
 * `parseFloat("")` is NaN and `parseFloat("1e999")` is Infinity — neither
 * may reach the preview (UI audit F15). Submission keeps its own validation.
 */
export function draftNumber(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const text = raw.trim();
  if (text === "") return null;
  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? value : null;
}
