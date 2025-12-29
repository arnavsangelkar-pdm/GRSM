export type TieredContent = {
  core: string[];      // always include
  optional: string[];  // include if need more length
  extra: string[];     // include only if still too short
};

export type ReportSection = {
  id: string;          // "engagement", "snapshot", "damages", "proof", "plaintiff_intel", "counsel_intel", "venue", "actions"
  number: string;      // "1", "2", etc. (for IAL V6, no subsections)
  title: string;       // Section title matching IAL V6
  paragraphs: TieredContent;
  bullets?: {
    core: string[];
    optional: string[];
    extra: string[];
  };
  citations_used?: string[]; // ["C1","C2"] - citations referenced in included content
};

export type ReportLetterFields = {
  header_block: {
    via_email_line: string;  // "VIA EMAIL ONLY"
    re_line: string;         // "Re: [Caption]"
    court_line: string;      // "Court: [Court]"
    case_no_line: string;    // "Case No.: [Case Number]"
    claim_no_line: string;   // "Claim No.: [Claim Number]"
    file_no_line: string;    // "GRSM File No.: [File No.]"
  };
  salutation_line: string;   // "Dear [Adjuster Name]:"
  pre_message: string[];      // Introductory paragraphs before numbered sections
  sections: ReportSection[];
  works_cited: { id: string; title: string; url: string; accessed_date: string }[];
  placeholders_used: string[];
  closing_block: {
    closing_line: string;    // "Very truly yours,"
    firm_name: string;       // "GORDON REES SCULLY MANSUKHANI, LLP"
    signature_name: string;  // "[Partner Name]"
    signature_title_line: string; // "Lead Counsel"
  };
};

