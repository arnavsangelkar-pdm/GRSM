import OpenAI from 'openai';
import { Intake, CaseFraming } from './types';

// Normalize intake to ensure all required fields exist
function normalizeIntake(data: any): Intake {
  const defaultField = { value: null, source_pages: [] };
  const defaultArrayField = { value: [], source_pages: [] };
  
  return {
    case_caption: data.case_caption || defaultField,
    court: data.court || defaultField,
    case_number: data.case_number || defaultField,
    filing_date: data.filing_date || defaultField,
    plaintiff: data.plaintiff || defaultField,
    defendants: data.defendants || defaultArrayField,
    venue: data.venue || defaultField,
    causes_of_action: data.causes_of_action || defaultArrayField,
    statutes_cited: data.statutes_cited || defaultArrayField,
    alleged_damages: data.alleged_damages || {
      paid_amount: defaultField,
      repair_estimate: defaultField,
    },
    parties_addresses: data.parties_addresses || {
      plaintiff_property_address: defaultField,
      contractor_business_address: defaultField,
    },
  };
}

if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is not set in environment variables');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function extractIntakeFromPages(pages: { page: number; text: string }[]): Promise<Intake> {
  const formattedText = pages
    .map(p => `--- Page ${p.page} ---\n${p.text}`)
    .join('\n\n');

  const systemMessage = `You extract facts from legal complaints. Output MUST be valid JSON only. No prose.`;

  const jsonSchemaExample = `{
  "case_caption": { "value": "John Doe v. ABC Construction", "source_pages": [1] },
  "court": { "value": "Superior Court of Washington", "source_pages": [1] },
  "case_number": { "value": "2024-12345", "source_pages": [1] },
  "filing_date": { "value": "January 15, 2024", "source_pages": [1] },
  "plaintiff": { "value": "John Doe", "source_pages": [1] },
  "defendants": { "value": ["ABC Construction LLC", "XYZ Contractors"], "source_pages": [1, 2] },
  "venue": { "value": "King County", "source_pages": [1] },
  "causes_of_action": { "value": ["Breach of Contract", "Consumer Protection Act"], "source_pages": [3] },
  "statutes_cited": { "value": ["RCW 18.27", "RCW 19.86"], "source_pages": [3] },
  "alleged_damages": {
    "paid_amount": { "value": "$82,065.00", "source_pages": [4] },
    "repair_estimate": { "value": "$25,000", "source_pages": [4] }
  },
  "parties_addresses": {
    "plaintiff_property_address": { "value": "123 Main St, Seattle, WA 98101", "source_pages": [2] },
    "contractor_business_address": { "value": "456 Business Ave, Seattle, WA 98102", "source_pages": [2] }
  }
}`;

  const developerMessage = `Extract only what is explicitly stated in the complaint text.

Do NOT infer, estimate, assume, or add facts.

For every field, include source_pages listing the page numbers where the value appears.

If a value is not present, set value: null (or [] for list fields) and source_pages: [].

Normalize money amounts as strings exactly as seen (e.g., "$82,065.00").

Causes of action should be a list of claim names as written (e.g., "Breach of Contract", "Consumer Protection Act").

Statutes cited should include RCW references if present.

You MUST return a JSON object with this exact structure (all fields required):

${jsonSchemaExample}

Return ONLY the JSON object, no other text.`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: systemMessage },
      { role: 'user', content: `${developerMessage}\n\nComplaint text:\n\n${formattedText}` },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.1,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response from OpenAI');
  }

  try {
    let parsed = JSON.parse(content);
    
    // Handle case where OpenAI wraps the JSON in a key (e.g., { "intake": {...} })
    if (parsed && typeof parsed === 'object' && !parsed.case_caption && Object.keys(parsed).length === 1) {
      const firstKey = Object.keys(parsed)[0];
      if (parsed[firstKey] && typeof parsed[firstKey] === 'object' && parsed[firstKey].case_caption) {
        parsed = parsed[firstKey];
      }
    }
    
    // Normalize to ensure all required fields exist
    return normalizeIntake(parsed);
  } catch (error) {
    console.error('Failed to parse OpenAI response:', content);
    throw new Error(`Failed to parse JSON response: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function generateLetterFromIntake(intake: Intake, template: string): Promise<string> {
  const systemMessage = `You draft an initial insurance defense "initial letter" to an adjuster using only provided intake fields.`;

  const developerMessage = `You must ONLY use facts from the provided intake JSON. No external research. No additional facts.

If a critical field is missing (null/empty), insert a bracket placeholder like [CASE NUMBER] rather than inventing.

Keep tone professional, concise, and similar to law firm correspondence.

Output as Markdown only.`;

  // Helper function to extract value from intake
  const getValue = (path: string): string => {
    const parts = path.split('.');
    let current: any = intake;
    
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return `[${path.toUpperCase().replace(/\./g, ' ')}]`;
      }
    }
    
    // Handle the Intake structure where values are in { value, source_pages }
    if (current && typeof current === 'object' && 'value' in current) {
      const val = current.value;
      if (Array.isArray(val)) {
        return val.length > 0 ? val.join(', ') : `[${path.toUpperCase().replace(/\./g, ' ')}]`;
      }
      return val || `[${path.toUpperCase().replace(/\./g, ' ')}]`;
    }
    
    if (Array.isArray(current)) {
      return current.length > 0 ? current.join(', ') : `[${path.toUpperCase().replace(/\./g, ' ')}]`;
    }
    
    return current || `[${path.toUpperCase().replace(/\./g, ' ')}]`;
  };

  // Pre-process template to show example values
  let processedTemplate = template;
  const placeholderRegex = /\{\{([^}]+)\}\}/g;
  const placeholders = Array.from(template.matchAll(placeholderRegex));
  
  const examples: string[] = [];
  placeholders.forEach((match) => {
    const path = match[1].trim();
    const value = getValue(path);
    examples.push(`${path} → ${value}`);
  });

  const userMessage = `Intake JSON:
${JSON.stringify(intake, null, 2)}

Template:
${template}

Fill the template placeholders using ONLY the intake JSON. Replace {{field_name}} with the actual values from the intake. For nested fields, use dot notation like {{alleged_damages.paid_amount.value}}. For arrays, join them with commas. If a value is null or empty, use [PLACEHOLDER] format.

Example mappings:
${examples.join('\n')}

Output the filled template as Markdown.`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: systemMessage },
      { role: 'user', content: `${developerMessage}\n\n${userMessage}` },
    ],
    temperature: 0.3,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response from OpenAI');
  }

  return content;
}

export async function generateCaseFraming(intake: Intake): Promise<CaseFraming> {
  const systemMessage = `You are an insurance defense legal assistant preparing an initial case framing for an adjuster.`;

  const developerMessage = `Using ONLY the provided intake facts, generate a structured case framing.

You MAY:
- Restate allegations in narrative form
- Classify claims by type (contract, statutory, bond)
- Identify high-level exposure categories explicitly pleaded (e.g., CPA treble damages, attorney fees)
- Describe procedural posture (venue, filing date, responsive pleading pending)

You MAY NOT:
- Add defenses
- Add facts not in the complaint
- Research law beyond what is pleaded
- Speculate on likelihood of success

Output JSON only in this exact shape:
{
  "case_overview": "",
  "claims_summary": "",
  "exposure_flags": [],
  "procedural_posture": ""
}

This is derived, not hallucinated.`;

  const intakeJson = JSON.stringify(intake, null, 2);

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: systemMessage },
      { role: 'user', content: `${developerMessage}\n\nIntake JSON:\n\n${intakeJson}` },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.2,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response from OpenAI');
  }

  try {
    let parsed = JSON.parse(content);
    
    // Handle case where OpenAI wraps the JSON in a key
    if (parsed && typeof parsed === 'object' && !parsed.case_overview && Object.keys(parsed).length === 1) {
      const firstKey = Object.keys(parsed)[0];
      if (parsed[firstKey] && typeof parsed[firstKey] === 'object' && parsed[firstKey].case_overview) {
        parsed = parsed[firstKey];
      }
    }
    
    // Ensure all required fields exist
    return {
      case_overview: parsed.case_overview || '',
      claims_summary: parsed.claims_summary || '',
      exposure_flags: Array.isArray(parsed.exposure_flags) ? parsed.exposure_flags : [],
      procedural_posture: parsed.procedural_posture || '',
    };
  } catch (error) {
    console.error('Failed to parse case framing response:', content);
    throw new Error(`Failed to parse JSON response: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function generateLetterFromIntakeAndFraming(
  intake: Intake,
  caseFraming: CaseFraming,
  template: string
): Promise<string> {
  const systemMessage = `You draft an initial insurance defense letter to an adjuster. You must sound like a real law firm - professional, confident, and appropriately detailed.`;

  const developerMessage = `You have access to:
1. Intake facts (raw extracted data from the complaint)
2. Case framing (derived analysis of the case)

You MUST:
- Use ONLY facts from the intake and analysis from the case framing
- Sound like a real insurance defense law firm
- Use professional adjuster language (e.g., "file", "ICC call", "reporting window")
- Incorporate exposure flags naturally (e.g., mention CPA treble damages if flagged)
- Keep tone confident and professional
- Use the exact template structure provided

You MAY NOT:
- Add facts not in the intake
- Research law beyond what is provided
- Speculate beyond what is in the case framing
- Invent defenses or strategies

If a critical field is missing (null/empty), insert a bracket placeholder like [CASE NUMBER] rather than inventing.

Output as Markdown only.`;

  // Helper function to extract value from intake
  const getValue = (path: string): string => {
    const parts = path.split('.');
    let current: any = intake;
    
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return `[${path.toUpperCase().replace(/\./g, ' ')}]`;
      }
    }
    
    // Handle the Intake structure where values are in { value, source_pages }
    if (current && typeof current === 'object' && 'value' in current) {
      const val = current.value;
      if (Array.isArray(val)) {
        return val.length > 0 ? val.join(', ') : `[${path.toUpperCase().replace(/\./g, ' ')}]`;
      }
      return val || `[${path.toUpperCase().replace(/\./g, ' ')}]`;
    }
    
    if (Array.isArray(current)) {
      return current.length > 0 ? current.join(', ') : `[${path.toUpperCase().replace(/\./g, ' ')}]`;
    }
    
    return current || `[${path.toUpperCase().replace(/\./g, ' ')}]`;
  };

  // Pre-process template to show example values
  const placeholderRegex = /\{\{([^}]+)\}\}/g;
  const placeholders = Array.from(template.matchAll(placeholderRegex));
  
  const examples: string[] = [];
  placeholders.forEach((match) => {
    const path = match[1].trim();
    const value = getValue(path);
    examples.push(`${path} → ${value}`);
  });

  const userMessage = `Intake JSON:
${JSON.stringify(intake, null, 2)}

Case Framing:
${JSON.stringify(caseFraming, null, 2)}

Template:
${template}

Fill the template placeholders using the intake JSON. For nested fields, use dot notation like {{alleged_damages.paid_amount.value}}. For arrays, join them with commas. If a value is null or empty, use [PLACEHOLDER] format.

Incorporate the case framing analysis naturally into the letter where appropriate, especially:
- Use exposure_flags to highlight statutory claims and enhanced damages
- Use procedural_posture for venue and filing context
- Use case_overview and claims_summary to inform the narrative

Example mappings:
${examples.join('\n')}

Output the filled template as Markdown.`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: systemMessage },
      { role: 'user', content: `${developerMessage}\n\n${userMessage}` },
    ],
    temperature: 0.3,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response from OpenAI');
  }

  return content;
}

