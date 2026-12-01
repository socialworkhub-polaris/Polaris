import fs from 'fs';
import path from 'path';

/**
 * Reads an HTML file from `public/` and extracts the inner body markup,
 * stripping outer `<!doctype>`, `<html>`, `<head>`, and `<body>` wrappers
 * so it can be safely embedded inside Next.js App Router pages.
 */
export function readPublicLegalHtml(filename: string): string {
  const filePath = path.join(process.cwd(), 'public', filename);
  const raw = fs.readFileSync(filePath, 'utf8');

  const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const inner = bodyMatch ? bodyMatch[1] : raw;

  return inner
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<\/?(html|head|body)[^>]*>/gi, '')
    .trim();
}
