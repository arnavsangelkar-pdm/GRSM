export type WithSource<T> = { value: T; source_pages: number[] };

export type PacketIntake = {
  header: {
    case_caption: WithSource<string | null>;
    court: WithSource<string | null>;
    venue: WithSource<string | null>;
    case_number: WithSource<string | null>;
    filing_date: WithSource<string | null>;
    judge: WithSource<string | null>;
    department: WithSource<string | null>;
  };
  parties: {
    plaintiff: WithSource<string | null>;
    defendants: WithSource<string[]>;
    defendant_entity_details: {
      named_entity: WithSource<string | null>;
    };
  };
  counsel: {
    plaintiff_counsel: WithSource<string | null>;
    plaintiff_counsel_firm: WithSource<string | null>;
    plaintiff_counsel_email: WithSource<string | null>;
    plaintiff_counsel_phone: WithSource<string | null>;
  };
  claims: {
    causes_of_action: WithSource<string[]>;
    statutes_cited: WithSource<string[]>;
    nature_of_action: WithSource<string | null>;
    incident_date: WithSource<string | null>;
    incident_location: WithSource<string | null>;
  };
  damages: {
    statement_of_damages: {
      general: WithSource<string | null>;
      medical_to_date: WithSource<string | null>;
      loss_of_earnings_to_date: WithSource<string | null>;
      other: WithSource<string | null>;
    };
    prayer_relief_summary: WithSource<string[]>;
  };
  deadlines_and_hearings: {
    responsive_pleading_rule: WithSource<string | null>;
    cmc_date_time: WithSource<string | null>;
    cmc_department: WithSource<string | null>;
  };
  service: {
    service_packet_summary: WithSource<string | null>;
    date_of_service_or_transmittal: WithSource<string | null>;
  };
};

export type LetterFieldsWithAnalysis = {
  email_header: {
    to_line: string;
    company_line: string;
    from_line: string;
    date_line: string;
    re_line: string;
    insured_line: string;
    claimant_line: string;
    claim_number_line: string;
    case_number_line: string;
  };
  salutation: string;
  intro_paragraphs: string[];
  case_summary_paragraphs: string[];
  analysis_section: {
    heading: string;
    subsections: { title: string; bullets: string[] }[];
  };
  next_steps_paragraphs: string[];
  closing: {
    firm_name: string;
    signature_name: string;
    signature_contact: string;
  };
  placeholders_used: string[];
};

