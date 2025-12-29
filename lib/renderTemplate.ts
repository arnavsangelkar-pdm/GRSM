import Mustache from 'mustache';
import { LetterFieldsWithAnalysis } from './packetTypes';

/**
 * Deterministically renders a template with LetterFieldsWithAnalysis data.
 * Ensures placeholders remain untouched and arrays render properly.
 */
export function renderTemplate(
  template: string,
  letterFields: LetterFieldsWithAnalysis,
  firmDefaults?: {
    lead_counsel_name?: string;
    lead_counsel_contact?: string;
    associate_name?: string;
    paralegal_name?: string;
    letter_date?: string;
  }
): string {
  // Merge letterFields with firm defaults
  const context = {
    ...letterFields,
    closing: {
      ...letterFields.closing,
      signature_name: firmDefaults?.lead_counsel_name || letterFields.closing.signature_name,
      signature_contact: firmDefaults?.lead_counsel_contact || letterFields.closing.signature_contact,
    },
    email_header: {
      ...letterFields.email_header,
      date_line: firmDefaults?.letter_date || letterFields.email_header.date_line,
    },
  };

  // Render with Mustache
  let rendered = Mustache.render(template, context);

  // Post-process to ensure proper spacing:
  // - Arrays should have blank lines between paragraphs
  // - Bullets should render with - in Markdown (already handled by template)
  // - Remove extra blank lines (more than 2 consecutive)
  rendered = rendered.replace(/\n{3,}/g, '\n\n');

  // Ensure placeholders remain untouched (they should already be in the data)
  return rendered;
}

