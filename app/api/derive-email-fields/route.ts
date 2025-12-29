import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { Intake } from '@/lib/types';
import { validateDerivedEmailFields } from '@/lib/validate';

if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is not set in environment variables');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { intake, pages } = body;

    if (!intake) {
      return NextResponse.json({ error: 'No intake provided' }, { status: 400 });
    }

    if (!pages || !Array.isArray(pages)) {
      return NextResponse.json({ error: 'No pages provided' }, { status: 400 });
    }

    const formattedText = pages
      .map((p: { page: number; text: string }) => `--- Page ${p.page} ---\n${p.text}`)
      .join('\n\n');

    const systemMessage = `You draft first communication emails to adjusters. Output MUST be JSON only.`;

    const developerMessage = `Use ONLY provided intake + complaint text.

You MAY synthesize a short "arises from" paragraph by combining explicit allegations.

You MAY choose a generic "case type line" based on pleaded claims (e.g., "construction defect and contract" if that's supported by allegations).

You MAY include standard boilerplate (ICC call, verify service date) but MUST NOT invent dates/names/facts.

If unknown, return bracket placeholders like "[Adjuster Name]", "[Claim Number]", "[Insured Name]", "[Date]", "[the insured]".

Do NOT add strategy, defenses, judge research, plaintiff background, or outside law.

Output must match DerivedEmailFieldsSchema exactly.

Hardcode these firm defaults:
- law_firm_name = "Gordon Rees Scully Mansukhani, LLP"
- law_firm_name_short = "Gordon Rees Scully Mansukhani"
- law_firm_acronym = "GRSM"

If carrier is unknown from complaint, set carrier_short = "[Carrier]" and carrier_company = "[Carrier / TPA Company]".

For adjuster_salutation, use "[Adjuster Name]" if adjuster_name is a placeholder, otherwise use the adjuster_name.

For venue_experience_line, create a line like "handling construction defect cases in [Venue]" based on venue and causes of action.

For case_type_line, synthesize from causes_of_action (e.g., "construction defect and contract" or "breach of contract and consumer protection").

For case_arises_from, create a short narrative combining explicit allegations from the complaint.

For venue_line, use the venue from intake or "[Venue]".

For responsive_pleading_due_line, use "[Date]" placeholder (we'll verify service date).

For insured_contact_line, use "[the insured]" placeholder.

For initial_docs_line, suggest relevant documents based on case type (e.g., "contract documents, project communications, and any relevant photographs").

For letter_date, use today's date in format "Month Day, Year" (e.g., "January 15, 2024").

For claimant_name, use plaintiff from intake or "[Claimant Name]".

For insured_name, use first defendant from intake or "[Insured Name]".

For case_number, use case_number from intake or "[Case Number]".

For claim_number, use "[Claim Number]" placeholder.

Output JSON only with this exact structure:
{
  "adjuster_name": "",
  "adjuster_title": "",
  "carrier_company": "",
  "carrier_short": "",
  "law_firm_name": "Gordon Rees Scully Mansukhani, LLP",
  "law_firm_name_short": "Gordon Rees Scully Mansukhani",
  "law_firm_acronym": "GRSM",
  "letter_date": "",
  "insured_name": "",
  "claimant_name": "",
  "claim_number": "",
  "case_number": "",
  "adjuster_salutation": "",
  "venue_experience_line": "",
  "case_type_line": "",
  "case_arises_from": "",
  "venue_line": "",
  "responsive_pleading_due_line": "",
  "insured_contact_line": "",
  "initial_docs_line": ""
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: systemMessage },
        { role: 'user', content: `${developerMessage}\n\nIntake JSON:\n${JSON.stringify(intake, null, 2)}\n\nComplaint text:\n\n${formattedText}` },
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
      if (parsed && typeof parsed === 'object' && !parsed.adjuster_name && Object.keys(parsed).length === 1) {
        const firstKey = Object.keys(parsed)[0];
        if (parsed[firstKey] && typeof parsed[firstKey] === 'object' && parsed[firstKey].adjuster_name) {
          parsed = parsed[firstKey];
        }
      }

      // Ensure firm defaults are set
      parsed.law_firm_name = parsed.law_firm_name || 'Gordon Rees Scully Mansukhani, LLP';
      parsed.law_firm_name_short = parsed.law_firm_name_short || 'Gordon Rees Scully Mansukhani';
      parsed.law_firm_acronym = parsed.law_firm_acronym || 'GRSM';

      const validated = validateDerivedEmailFields(parsed);
      return NextResponse.json({ derived: validated });
    } catch (error) {
      console.error('Failed to parse OpenAI response:', content);
      throw new Error(`Failed to parse JSON response: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error deriving email fields:', error);
    return NextResponse.json(
      {
        error: 'Failed to derive email fields',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

