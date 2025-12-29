export type Citation = {
  id: string;            // "C1", "C2", ...
  title: string;
  url: string;
  accessed_date: string; // ISO yyyy-mm-dd
  snippet?: string;
};

export type ResearchBundle = {
  counsel: { summary: string[]; citations: Citation[] };
  plaintiff: { summary: string[]; citations: Citation[] };
  venue_and_judge: { summary: string[]; citations: Citation[] };
  legal_authorities: { summary: string[]; citations: Citation[] };
  verdict_trends: { summary: string[]; citations: Citation[] };
  works_cited: Citation[]; // deduped
};

