import { z } from 'zod';

export const withSource = <T extends z.ZodTypeAny>(inner: T) =>
  z.object({ value: inner, source_pages: z.array(z.number()).default([]) });

export const PacketIntakeSchema = z.object({
  header: z.object({
    case_caption: withSource(z.string().nullable()),
    court: withSource(z.string().nullable()),
    venue: withSource(z.string().nullable()),
    case_number: withSource(z.string().nullable()),
    filing_date: withSource(z.string().nullable()),
    judge: withSource(z.string().nullable()),
    department: withSource(z.string().nullable()),
  }),
  parties: z.object({
    plaintiff: withSource(z.string().nullable()),
    defendants: withSource(z.array(z.string()).default([])),
    defendant_entity_details: z.object({
      named_entity: withSource(z.string().nullable()),
    }),
  }),
  counsel: z.object({
    plaintiff_counsel: withSource(z.string().nullable()),
    plaintiff_counsel_firm: withSource(z.string().nullable()),
    plaintiff_counsel_email: withSource(z.string().nullable()),
    plaintiff_counsel_phone: withSource(z.string().nullable()),
  }),
  claims: z.object({
    causes_of_action: withSource(z.array(z.string()).default([])),
    statutes_cited: withSource(z.array(z.string()).default([])),
    nature_of_action: withSource(z.string().nullable()),
    incident_date: withSource(z.string().nullable()),
    incident_location: withSource(z.string().nullable()),
  }),
  damages: z.object({
    statement_of_damages: z.object({
      general: withSource(z.string().nullable()),
      medical_to_date: withSource(z.string().nullable()),
      loss_of_earnings_to_date: withSource(z.string().nullable()),
      other: withSource(z.string().nullable()),
    }),
    prayer_relief_summary: withSource(z.array(z.string()).default([])),
  }),
  deadlines_and_hearings: z.object({
    responsive_pleading_rule: withSource(z.string().nullable()),
    cmc_date_time: withSource(z.string().nullable()),
    cmc_department: withSource(z.string().nullable()),
  }),
  service: z.object({
    service_packet_summary: withSource(z.string().nullable()),
    date_of_service_or_transmittal: withSource(z.string().nullable()),
  }),
});

export const LetterFieldsWithAnalysisSchema = z.object({
  email_header: z.object({
    to_line: z.string(),
    company_line: z.string(),
    from_line: z.string(),
    date_line: z.string(),
    re_line: z.string(),
    insured_line: z.string(),
    claimant_line: z.string(),
    claim_number_line: z.string(),
    case_number_line: z.string(),
  }),
  salutation: z.string(),
  intro_paragraphs: z.array(z.string()),
  case_summary_paragraphs: z.array(z.string()),
  analysis_section: z.object({
    heading: z.string(),
    subsections: z.array(z.object({
      title: z.string(),
      bullets: z.array(z.string()),
    })),
  }),
  next_steps_paragraphs: z.array(z.string()),
  closing: z.object({
    firm_name: z.string(),
    signature_name: z.string(),
    signature_contact: z.string(),
  }),
  placeholders_used: z.array(z.string()),
});

