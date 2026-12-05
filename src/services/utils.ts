// ═══════════════════════════════════════════
//  AquaGo – Utility Helpers
// ═══════════════════════════════════════════

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '–';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function capitalize(str: string): string {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

export function getTomorrowDate(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().split('T')[0];
}

export function generateTransactionRef(): string {
  return 'TXN' + Math.floor(Math.random() * 9000000 + 1000000);
}

export function formatCardNumber(value: string): string {
  const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  const parts: string[] = [];
  for (let i = 0; i < v.length; i += 4) {
    parts.push(v.substr(i, 4));
  }
  return parts.join(' ');
}

export function formatExpiry(value: string): string {
  let v = value.replace(/\D/g, '');
  if (v.length >= 2) v = v.substr(0, 2) + '/' + v.substr(2);
  return v.substr(0, 5);
}
