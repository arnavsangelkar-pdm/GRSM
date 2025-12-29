import { z } from 'zod';

export const CitationSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().url(),
  accessed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  snippet: z.string().optional(),
});

export const ResearchBundleSchema = z.object({
  counsel: z.object({
    summary: z.array(z.string()),
    citations: z.array(CitationSchema),
  }),
  plaintiff: z.object({
    summary: z.array(z.string()),
    citations: z.array(CitationSchema),
  }),
  venue_and_judge: z.object({
    summary: z.array(z.string()),
    citations: z.array(CitationSchema),
  }),
  legal_authorities: z.object({
    summary: z.array(z.string()),
    citations: z.array(CitationSchema),
  }),
  verdict_trends: z.object({
    summary: z.array(z.string()),
    citations: z.array(CitationSchema),
  }),
  works_cited: z.array(CitationSchema),
});

