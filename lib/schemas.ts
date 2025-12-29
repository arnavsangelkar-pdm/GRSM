import { z } from 'zod';

export const withSource = <T extends z.ZodTypeAny>(inner: T) =>
  z.object({ value: inner, source_pages: z.array(z.number()).default([]) });

export const IntakeSchema = z.object({
  case_caption: withSource(z.string().nullable()),
  court: withSource(z.string().nullable()),
  case_number: withSource(z.string().nullable()),
  filing_date: withSource(z.string().nullable()),
  plaintiff: withSource(z.string().nullable()),
  defendants: withSource(z.array(z.string()).default([])),
  venue: withSource(z.string().nullable()),
  causes_of_action: withSource(z.array(z.string()).default([])),
  statutes_cited: withSource(z.array(z.string()).default([])),
  alleged_damages: z.object({
    paid_amount: withSource(z.string().nullable()),
    repair_estimate: withSource(z.string().nullable()),
  }),
  parties_addresses: z.object({
    plaintiff_property_address: withSource(z.string().nullable()),
    contractor_business_address: withSource(z.string().nullable()),
  }),
});

export const DerivedEmailFieldsSchema = z.object({
  adjuster_name: z.string(),
  adjuster_title: z.string(),
  carrier_company: z.string(),
  carrier_short: z.string(),
  law_firm_name: z.string(),
  law_firm_name_short: z.string(),
  law_firm_acronym: z.string(),
  letter_date: z.string(),
  insured_name: z.string(),
  claimant_name: z.string(),
  claim_number: z.string(),
  case_number: z.string(),
  adjuster_salutation: z.string(),
  venue_experience_line: z.string(),
  case_type_line: z.string(),
  case_arises_from: z.string(),
  venue_line: z.string(),
  responsive_pleading_due_line: z.string(),
  insured_contact_line: z.string(),
  initial_docs_line: z.string(),
});

