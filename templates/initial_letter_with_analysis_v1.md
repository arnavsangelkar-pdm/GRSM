VIA EMAIL

{{email_header.to_line}}
{{email_header.company_line}}
{{email_header.from_line}}
{{email_header.date_line}}
{{email_header.re_line}}
{{email_header.insured_line}}
{{email_header.claimant_line}}
{{email_header.claim_number_line}}
{{email_header.case_number_line}}

{{salutation}}

{{#intro_paragraphs}}
{{.}}

{{/intro_paragraphs}}

{{#case_summary_paragraphs}}
{{.}}

{{/case_summary_paragraphs}}

**{{analysis_section.heading}}**

{{#analysis_section.subsections}}
**{{title}}**

{{#bullets}}
- {{.}}
{{/bullets}}

{{/analysis_section.subsections}}

{{#next_steps_paragraphs}}
{{.}}

{{/next_steps_paragraphs}}

Very truly yours,

{{closing.firm_name}}
{{closing.signature_name}}
{{closing.signature_contact}}

