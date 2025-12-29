import { z } from 'zod';

const TieredContentSchema = z.object({
  core: z.array(z.string()).default([]),
  optional: z.array(z.string()).default([]),
  extra: z.array(z.string()).default([]),
});

const TieredBulletsSchema = z.object({
  core: z.array(z.string()).default([]),
  optional: z.array(z.string()).default([]),
  extra: z.array(z.string()).default([]),
}).optional();

const ReportSectionSchema = z.object({
  id: z.string(),
  number: z.string(),
  title: z.string(),
  paragraphs: TieredContentSchema,
  bullets: TieredBulletsSchema,
  citations_used: z.array(z.string()).optional(),
});

export const ReportLetterFieldsSchema = z.object({
  header_block: z.object({
    via_email_line: z.string(),
    re_line: z.string(),
    court_line: z.string(),
    case_no_line: z.string(),
    claim_no_line: z.string(),
    file_no_line: z.string(),
  }),
  salutation_line: z.string(),
  pre_message: z.array(z.string()),
  sections: z.array(ReportSectionSchema),
  works_cited: z.array(z.object({
    id: z.string(),
    title: z.string(),
    url: z.string(),
    accessed_date: z.string(),
  })),
  placeholders_used: z.array(z.string()),
  closing_block: z.object({
    closing_line: z.string(),
    firm_name: z.string(),
    signature_name: z.string(),
    signature_title_line: z.string(),
  }),
});

