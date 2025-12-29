import { ReportLetterFields, ReportSection, TieredContent } from './reportTypes';

// Heuristic constants for page estimation
const WORDS_PER_PAGE = 500; // Conservative estimate accounting for headings, bullets, spacing
const MIN_WORDS = 900;  // ~2 pages
const MAX_WORDS = 1450; // ~3 pages

/**
 * Estimates word count of a string (simple whitespace-based)
 */
function estimateWordCount(text: string): number {
  return text.trim().split(/\s+/).filter(w => w.length > 0).length;
}

/**
 * Estimates total word count of a report (including header, sections, works cited)
 */
function estimateReportWordCount(report: ReportLetterFields): number {
  let count = 0;

  // Header block
  count += estimateWordCount(report.header_block.via_email_line);
  count += estimateWordCount(report.header_block.re_line);
  count += estimateWordCount(report.header_block.court_line);
  count += estimateWordCount(report.header_block.case_no_line);
  count += estimateWordCount(report.header_block.claim_no_line);
  count += estimateWordCount(report.header_block.file_no_line);

  // Salutation
  count += estimateWordCount(report.salutation_line);

  // Sections (only included content)
  report.sections.forEach(section => {
    // Section title counts as ~5 words (heading penalty)
    count += 5;
    
    // Paragraphs
    section.paragraphs.core.forEach(p => count += estimateWordCount(p));
    section.paragraphs.optional.forEach(p => count += estimateWordCount(p));
    section.paragraphs.extra.forEach(p => count += estimateWordCount(p));

    // Bullets (each bullet counts as ~3 words base + content)
    if (section.bullets) {
      section.bullets.core.forEach(b => count += 3 + estimateWordCount(b));
      section.bullets.optional.forEach(b => count += 3 + estimateWordCount(b));
      section.bullets.extra.forEach(b => count += 3 + estimateWordCount(b));
    }
  });

  // Works Cited (if present)
  if (report.works_cited && report.works_cited.length > 0) {
    count += 2; // "WORKS CITED" heading
    report.works_cited.forEach(citation => {
      count += estimateWordCount(`${citation.id}: ${citation.title} — ${citation.url}`);
      count += 5; // Formatting overhead
    });
  }

  // Closing
  count += estimateWordCount(report.closing_block.closing_line);
  count += estimateWordCount(report.closing_block.firm_name);
  count += estimateWordCount(report.closing_block.signature_name);
  count += estimateWordCount(report.closing_block.signature_title_line);

  return count;
}

/**
 * Estimates word count for a section's content
 */
function estimateSectionWordCount(section: ReportSection, includeOptional: boolean = false, includeExtra: boolean = false): number {
  let count = 5; // Section title overhead
  
  // Paragraphs
  count += section.paragraphs.core.reduce((sum, p) => sum + estimateWordCount(p), 0);
  if (includeOptional) {
    count += section.paragraphs.optional.reduce((sum, p) => sum + estimateWordCount(p), 0);
  }
  if (includeExtra) {
    count += section.paragraphs.extra.reduce((sum, p) => sum + estimateWordCount(p), 0);
  }
  
  // Bullets
  if (section.bullets) {
    count += section.bullets.core.reduce((sum, b) => sum + 3 + estimateWordCount(b), 0);
    if (includeOptional) {
      count += section.bullets.optional.reduce((sum, b) => sum + 3 + estimateWordCount(b), 0);
    }
    if (includeExtra) {
      count += section.bullets.extra.reduce((sum, b) => sum + 3 + estimateWordCount(b), 0);
    }
  }
  
  return count;
}

/**
 * Selects content for all sections to fit within word count constraints.
 * Priority order for expansion: Section 4 (proof), Section 8 (actions), Section 7 (venue), Section 5/6 (intel)
 */
export function selectContentForLength(
  report: ReportLetterFields,
  minWords: number = MIN_WORDS,
  maxWords: number = MAX_WORDS
): ReportLetterFields {
  // First pass: include only core content
  const coreOnlyReport: ReportLetterFields = {
    ...report,
    sections: report.sections.map(section => ({
      ...section,
      paragraphs: { core: section.paragraphs.core, optional: [], extra: [] },
      bullets: section.bullets ? {
        core: section.bullets.core,
        optional: [],
        extra: [],
      } : undefined,
    })),
  };

  let currentWordCount = estimateReportWordCount(coreOnlyReport);

  // If already above max, we need to compress (remove optional/extra)
  if (currentWordCount > maxWords) {
    // This shouldn't happen with core content, but handle it
    return coreOnlyReport;
  }

  // If below minimum, expand sections in priority order
  // Research sections (5-7) are prioritized higher when they contain citations
  // Check if research sections have citations to determine if research mode is on
  const researchSectionIds = ['plaintiff_intel', 'counsel_intel', 'venue'];
  const hasResearchContent = report.sections.some(section => 
    researchSectionIds.includes(section.id) && 
    (section.citations_used?.length > 0 || 
     section.paragraphs.core.some(p => /\(C\d+\)/.test(p)))
  );

  const expansionPriority = hasResearchContent
    ? [
        // When research is available, prioritize research sections higher
        { id: 'plaintiff_intel', index: 4 }, // Section 5: Plaintiff Intelligence (HIGH PRIORITY)
        { id: 'counsel_intel', index: 5 },   // Section 6: Counsel Intelligence (HIGH PRIORITY)
        { id: 'venue', index: 6 },          // Section 7: Venue and Jury (HIGH PRIORITY)
        { id: 'proof', index: 3 },          // Section 4: Key Proof Elements
        { id: 'actions', index: 7 },        // Section 8: Immediate Defense Actions
      ]
    : [
        // Default priority when research is not available
        { id: 'proof', index: 3 },          // Section 4: Key Proof Elements
        { id: 'actions', index: 7 },        // Section 8: Immediate Defense Actions
        { id: 'venue', index: 6 },          // Section 7: Venue and Jury
        { id: 'plaintiff_intel', index: 4 }, // Section 5: Plaintiff Intelligence
        { id: 'counsel_intel', index: 5 },   // Section 6: Counsel Intelligence
      ];

  const selectedSections = report.sections.map((section, idx) => {
    // Check if this section should be expanded
    const priorityMatch = expansionPriority.find(p => p.index === idx);
    const shouldExpand = priorityMatch && currentWordCount < minWords;
    
    // Research sections get more lenient treatment - allow slightly over maxWords for valuable research
    const isResearchSection = researchSectionIds.includes(section.id);
    const hasResearchCitations = isResearchSection && (
      section.citations_used?.length > 0 || 
      section.paragraphs.core.some(p => /\(C\d+\)/.test(p))
    );
    const effectiveMaxWords = hasResearchCitations ? maxWords + 200 : maxWords; // Allow 200 extra words for research sections
    
    if (shouldExpand || currentWordCount < minWords) {
      // Try adding optional content
      const withOptionalCount = currentWordCount + estimateSectionWordCount(section, true, false) - estimateSectionWordCount(section, false, false);
      
      if (withOptionalCount <= effectiveMaxWords) {
        currentWordCount = withOptionalCount;
        // Extract citations from included content
        const allIncludedText = [
          ...section.paragraphs.core,
          ...section.paragraphs.optional,
          ...(section.bullets?.core || []),
          ...(section.bullets?.optional || []),
        ].join(' ');
        const citationMatches = allIncludedText.match(/\(C\d+\)/g) || [];
        const uniqueCitations = Array.from(new Set(citationMatches.map(m => m.slice(1, -1))));
        
        return {
          ...section,
          paragraphs: {
            core: section.paragraphs.core,
            optional: section.paragraphs.optional,
            extra: [],
          },
          bullets: section.bullets ? {
            core: section.bullets.core,
            optional: section.bullets.optional,
            extra: [],
          } : undefined,
          citations_used: uniqueCitations,
        };
      }
      
      // If optional would exceed max, try adding extra if we're still below min
      // Research sections get priority for extra content
      if (currentWordCount < minWords || (hasResearchCitations && withOptionalCount <= effectiveMaxWords)) {
        const withExtraCount = currentWordCount + estimateSectionWordCount(section, true, true) - estimateSectionWordCount(section, false, false);
        if (withExtraCount <= effectiveMaxWords) {
          currentWordCount = withExtraCount;
          // Extract citations from all included content
          const allIncludedText = [
            ...section.paragraphs.core,
            ...section.paragraphs.optional,
            ...section.paragraphs.extra,
            ...(section.bullets?.core || []),
            ...(section.bullets?.optional || []),
            ...(section.bullets?.extra || []),
          ].join(' ');
          const citationMatches = allIncludedText.match(/\(C\d+\)/g) || [];
          const uniqueCitations = Array.from(new Set(citationMatches.map(m => m.slice(1, -1))));
          
          return {
            ...section,
            paragraphs: {
              core: section.paragraphs.core,
              optional: section.paragraphs.optional,
              extra: section.paragraphs.extra,
            },
            bullets: section.bullets ? {
              core: section.bullets.core,
              optional: section.bullets.optional,
              extra: section.bullets.extra,
            } : undefined,
            citations_used: uniqueCitations,
          };
        }
      }
    }

    // Default: core only
    const allIncludedText = [
      ...section.paragraphs.core,
      ...(section.bullets?.core || []),
    ].join(' ');
    const citationMatches = allIncludedText.match(/\(C\d+\)/g) || [];
    const uniqueCitations = Array.from(new Set(citationMatches.map(m => m.slice(1, -1))));
    
    return {
      ...section,
      paragraphs: { core: section.paragraphs.core, optional: [], extra: [] },
      bullets: section.bullets ? {
        core: section.bullets.core,
        optional: [],
        extra: [],
      } : undefined,
      citations_used: uniqueCitations,
    };
  });

  // Filter works_cited to only include citations actually used
  const allCitationsUsed = new Set<string>();
  selectedSections.forEach(section => {
    (section.citations_used || []).forEach(cid => allCitationsUsed.add(cid));
  });

  const filteredWorksCited = report.works_cited.filter(c => allCitationsUsed.has(c.id));

  // Deduplicate by URL
  const urlMap = new Map<string, typeof report.works_cited[0]>();
  filteredWorksCited.forEach(citation => {
    if (!urlMap.has(citation.url)) {
      urlMap.set(citation.url, citation);
    }
  });

  return {
    ...report,
    sections: selectedSections,
    works_cited: Array.from(urlMap.values()),
  };
}

/**
 * Flattens selected content from a report for rendering
 */
export function flattenSelectedContent(report: ReportLetterFields): {
  sections: Array<{
    id: string;
    number: string;
    title: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  works_cited: typeof report.works_cited;
} {
  return {
    sections: report.sections.map(section => ({
      id: section.id,
      number: section.number,
      title: section.title,
      paragraphs: [
        ...section.paragraphs.core,
        ...section.paragraphs.optional,
        ...section.paragraphs.extra,
      ],
      bullets: section.bullets ? [
        ...section.bullets.core,
        ...section.bullets.optional,
        ...section.bullets.extra,
      ] : undefined,
    })),
    works_cited: report.works_cited,
  };
}

