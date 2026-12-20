export interface ParsedTextGiftItem {
  title: string;
  price: number | null;
  url: string;
  note: string;
}

export function slugify(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

export function parseEstimatedPrice(priceText: string | undefined): number | null {
  if (!priceText) return null;
  const normalized = priceText.replace(/\s+/g, ' ').replace(',', '.');
  const matches = normalized.match(/\d+(?:\.\d{1,2})?/g);
  if (!matches || matches.length === 0) return null;
  const numbers = matches.map(Number).filter((n) => !Number.isNaN(n) && n > 0 && n < 100000);
  if (numbers.length === 0) return null;
  if (numbers.length >= 2) {
    return Math.round(((numbers[0] + numbers[1]) / 2) * 100) / 100;
  }
  return numbers[0];
}

export function parseTextList(rawText: string): ParsedTextGiftItem[] {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines.map((line) => {
    let working = line.replace(/^([-*•–—]+|\d+[.)])\s*/, '').trim();

    let url = '';
    const urlMatch = working.match(/https?:\/\/[^\s)]+/i);
    if (urlMatch) {
      url = urlMatch[0];
      working = working.replace(url, '').replace(/\(\s*\)/g, '').trim();
    }

    let price: number | null = null;
    const priceMatch = working.match(/(?:~|env\.?\s*|environ\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)/i);
    if (priceMatch) {
      price = parseFloat(priceMatch[1].replace(',', '.'));
      working = working.replace(priceMatch[0], '').trim();
    }

    let note = '';
    const parenMatch = working.match(/\(([^)]{2,})\)/);
    if (parenMatch) {
      note = parenMatch[1].trim();
      working = working.replace(parenMatch[0], '').trim();
    }

    if (!note && working.includes(' - ')) {
      const idx = working.indexOf(' - ');
      const right = working.slice(idx + 3).trim();
      if (right.length > 0 && right.length <= 60) {
        note = right;
        working = working.slice(0, idx).trim();
      }
    }

    const title = working
      .replace(/^[–—:,\s-]+|[–—:,\s-]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim() || 'Idée cadeau';

    return { title, price, url, note };
  });
}
