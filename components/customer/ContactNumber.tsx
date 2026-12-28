// The contact setting is free text ("Admin", "63022 50978", "+91 ..."), so only turn it
// into a call link when it really is a 10-digit Indian mobile.
export function ContactNumber({ value }: { value: string }) {
  const digits = value.replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(digits) ? <a href={`tel:+91${digits}`} className="text-brand-deep underline underline-offset-2">{value}</a> : <>{value}</>;
}
