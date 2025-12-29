import { ReportLetterFields, ReportSection } from './reportTypes';

/**
 * Normalizes section numbering to ensure sequential numbering after sections are toggled on/off.
 * This handles subsections within sections 1, 2, and 4.
 */
export function normalizeNumbering(report: ReportLetterFields): ReportLetterFields {
  try {
    const normalizedSections = report.sections.map((section, sectionIndex) => {
      // Handle Section 1 subsections (1.1, 1.2, 1.3, etc.)
      if (section.number === '1' && section.subsections && Array.isArray(section.subsections)) {
        const normalizedSubsections = section.subsections.map((sub, subIndex) => ({
          ...sub,
          number: `1.${subIndex + 1}`,
        }));
        return {
          ...section,
          subsections: normalizedSubsections,
        };
      }

      // Handle Section 2 subsections (2.1, 2.2, 2.3, etc.)
      if (section.number === '2' && section.subsections && Array.isArray(section.subsections)) {
        const normalizedSubsections = section.subsections.map((sub, subIndex) => ({
          ...sub,
          number: `2.${subIndex + 1}`,
        }));
        return {
          ...section,
          subsections: normalizedSubsections,
        };
      }

      // Handle Section 4 subsections (4.1, 4.2, 4.3, etc.)
      if (section.number === '4' && section.subsections && Array.isArray(section.subsections)) {
        const normalizedSubsections = section.subsections.map((sub, subIndex) => ({
          ...sub,
          number: `4.${subIndex + 1}`,
        }));
        return {
          ...section,
          subsections: normalizedSubsections,
        };
      }

      return section;
    });

    return {
      ...report,
      sections: normalizedSections,
    };
  } catch (error) {
    console.error('Error in normalizeNumbering:', error);
    // Return original report if normalization fails
    return report;
  }
}

