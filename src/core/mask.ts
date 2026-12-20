// Privacy: mask emails and phone numbers with same-length placeholders before text leaves the server.
// Same length keeps every quote offset aligned with the original request.

function pad(label: string, n: number): string {
  if (n <= label.length) return 'x'.repeat(n);
  return label + '_'.repeat(n - label.length);
}

export function maskPII(text: string): string {
  let out = text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => pad('EMAIL', m.length));
  out = out.replace(/\+?\d[\d\s().-]{7,}\d/g, (m) => ((m.match(/\d/g) || []).length >= 9 ? pad('PHONE', m.length) : m));
  return out;
}
