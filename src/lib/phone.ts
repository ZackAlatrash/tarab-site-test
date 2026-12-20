/**
 * The number behind a tap-to-call link, worked out from the number as the editor typed it,
 * so the editor only fills it in once. "+31 6 40764788" → "+31640764788"; "06 40764788" → "+31640764788".
 */
export function dialNumber(display: string): string {
  let s = display.trim().replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  else if (s.startsWith('0')) s = `+31${s.slice(1)}`;
  return s;
}
