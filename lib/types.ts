export type WithSource<T> = { value: T; source_pages: number[] };

export type Intake = {
  case_caption: WithSource<string | null>;
  court: WithSource<string | null>;
  case_number: WithSource<string | null>;
  filing_date: WithSource<string | null>;
  plaintiff: WithSource<string | null>;
  defendants: WithSource<string[]>;
  venue: WithSource<string | null>;
  causes_of_action: WithSource<string[]>;
  statutes_cited: WithSource<string[]>;
  alleged_damages: {
    paid_amount: WithSource<string | null>;
    repair_estimate: WithSource<string | null>;
  };
  parties_addresses: {
    plaintiff_property_address: WithSource<string | null>;
    contractor_business_address: WithSource<string | null>;
  };
};

export type DerivedEmailFields = {
  adjuster_name: string;
  adjuster_title: string;
  carrier_company: string;
  carrier_short: string;
  law_firm_name: string;
  law_firm_name_short: string;
  law_firm_acronym: string;
  letter_date: string;
  insured_name: string;
  claimant_name: string;
  claim_number: string;
  case_number: string;
  adjuster_salutation: string;
  venue_experience_line: string;
  case_type_line: string;
  case_arises_from: string;
  venue_line: string;
  responsive_pleading_due_line: string;
  insured_contact_line: string;
  initial_docs_line: string;
};

export type PageText = {
  page: number;
  text: string;
};

export type CaseFraming = {
  case_overview: string;
  claims_summary: string;
  exposure_flags: string[];
  procedural_posture: string;
};
