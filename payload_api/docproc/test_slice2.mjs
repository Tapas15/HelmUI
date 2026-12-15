import assert from 'node:assert/strict';
import { extractDigitalPdfToMarkdown, extractJsonToMarkdown, extractTextToMarkdown } from '../../apps/api/src/lib/document-extract.ts';

function makeSimplePdf(lines) {
  // Minimal one-page PDF with text objects using Tj.
  const esc = (s) => s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
  const content = ['BT','/F1 12 Tf','72 720 Td'];
  lines.forEach((line,i)=>{ if(i>0) content.push('0 -18 Td'); content.push(`(${esc(line)}) Tj`); });
  content.push('ET');
  const stream = content.join('\n');
  const objects = [];
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');
  objects.push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj');
  objects.push('3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj');
  objects.push('4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj');
  objects.push(`5 0 obj << /Length ${Buffer.byteLength(stream,'latin1')} >> stream\n${stream}\nendstream endobj`);
  let pdf = '%PDF-1.4\n';
  const xref = [0];
  for (const obj of objects) { xref.push(Buffer.byteLength(pdf,'latin1')); pdf += obj + '\n'; }
  const xrefStart = Buffer.byteLength(pdf,'latin1');
  pdf += `xref\n0 ${objects.length+1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i=1;i<xref.length;i++) pdf += String(xref[i]).padStart(10,'0') + ' 00000 n \n';
  pdf += `trailer << /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return Buffer.from(pdf,'latin1');
}

{
  const buf = makeSimplePdf(['Hello Helm', 'Digital PDF line 2']);
  const r = extractDigitalPdfToMarkdown('file_test_pdf', buf);
  assert.equal(r.pageCount, 1);
  assert.equal(r.pages[0].sourceRef, 'file:file_test_pdf#page=1');
  assert.match(r.markdown, /<!-- source: file:file_test_pdf#page=1 -->/);
  assert.match(r.markdown, /## Page 1/);
  assert.match(r.markdown, /Hello Helm/);
  assert.match(r.markdown, /Digital PDF line 2/);
  assert.equal(r.extractor, 'slice2-pdf-text-v1');
}

{
  const r = extractTextToMarkdown('file_txt', 'notes.txt', Buffer.from('Line 1\r\nLine 2\r\n', 'utf8'));
  assert.equal(r.pageCount, 1);
  assert.equal(r.pages[0].sourceRef, 'file:file_txt#section=1');
  assert.match(r.markdown, /Line 1\nLine 2/);
  assert.equal(r.extractor, 'slice2-text-normalize-v1');
}

{
  const r = extractTextToMarkdown('file_md', 'notes.md', Buffer.from('# Title\n\nBody', 'utf8'));
  assert.equal(r.extractor, 'slice2-markdown-normalize-v1');
  assert.match(r.markdown, /# Title/);
}

{
  const r = extractJsonToMarkdown('file_json', Buffer.from(JSON.stringify({a:1,b:{c:'x'},arr:[1,2]}, null, 2), 'utf8'));
  assert.equal(r.pageCount, 1);
  assert.match(r.markdown, /## JSON Document/);
  assert.match(r.markdown, /### Structure/);
  assert.match(r.markdown, /\| \$\.a \| 1 \|/);
  assert.match(r.markdown, /```json/);
  assert.equal(r.extractor, 'slice2-json-markdown-v1');
}

{
  let threw = false;
  try { extractJsonToMarkdown('file_bad', Buffer.from('{nope', 'utf8')); } catch (e) { threw = true; assert.match(String(e.message||e), /invalid_json/); }
  assert.equal(threw, true);
}

console.log('slice2 extract tests: PASS');
