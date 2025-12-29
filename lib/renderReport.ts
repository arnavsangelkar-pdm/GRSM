import { ReportLetterFields } from './reportTypes';
import { flattenSelectedContent, selectContentForLength } from './lengthManager';

/**
 * Deterministically renders an IAL V6-style report from ReportLetterFields into Markdown.
 * Applies length management to ensure 2-3 pages.
 */
export function renderReport(report: ReportLetterFields): string {
  // Apply length management
  const lengthManagedReport = selectContentForLength(report);
  const flattened = flattenSelectedContent(lengthManagedReport);

  const lines: string[] = [];

  // Render "VIA EMAIL ONLY" header
  lines.push('VIA EMAIL ONLY');
  lines.push('');

  // Render header block
  lines.push(lengthManagedReport.header_block.re_line);
  lines.push(lengthManagedReport.header_block.court_line);
  lines.push(lengthManagedReport.header_block.case_no_line);
  lines.push(lengthManagedReport.header_block.claim_no_line);
  lines.push(lengthManagedReport.header_block.file_no_line);
  lines.push(''); // Blank line

  // Render salutation
  lines.push(lengthManagedReport.salutation_line);
  lines.push(''); // Blank line

  // Render pre-message (introductory paragraphs before numbered sections)
  if (lengthManagedReport.pre_message && lengthManagedReport.pre_message.length > 0) {
    lengthManagedReport.pre_message.forEach(para => {
      lines.push(para);
      lines.push(''); // Blank line between paragraphs
    });
  }

  // Render sections
  flattened.sections.forEach(section => {
    renderSection(section, lines);
  });

  // Render closing
  lines.push('');
  lines.push(lengthManagedReport.closing_block.closing_line);
  lines.push('');
  lines.push(lengthManagedReport.closing_block.firm_name);
  lines.push(lengthManagedReport.closing_block.signature_name);
  lines.push(lengthManagedReport.closing_block.signature_title_line);
  lines.push('');

  // Render Works Cited (only if research mode was ON and citations exist)
  if (flattened.works_cited && flattened.works_cited.length > 0) {
    lines.push('');
    lines.push('WORKS CITED');
    lines.push('');
    flattened.works_cited.forEach(citation => {
      lines.push(`${citation.id}: ${citation.title} — ${citation.url} (accessed ${citation.accessed_date})`);
    });
  }

  return lines.join('\n');
}

function renderSection(section: { id: string; number: string; title: string; paragraphs: string[]; bullets?: string[] }, lines: string[]): void {
  // Render section number and title
  lines.push(`${section.number}. ${section.title}`);
  lines.push('');

  // Render paragraphs
  if (section.paragraphs && section.paragraphs.length > 0) {
    section.paragraphs.forEach(para => {
      lines.push(para);
      lines.push(''); // Blank line between paragraphs
    });
  }

  // Render bullets
  if (section.bullets && section.bullets.length > 0) {
    section.bullets.forEach(bullet => {
      lines.push(`- ${bullet}`);
    });
    lines.push(''); // Blank line after bullets
  }
}

