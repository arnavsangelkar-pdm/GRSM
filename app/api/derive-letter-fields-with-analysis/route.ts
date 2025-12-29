import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { PacketIntake, LetterFieldsWithAnalysis } from '@/lib/packetTypes';
import { LetterFieldsWithAnalysisSchema } from '@/lib/packetSchemas';
import { z } from 'zod';

if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is not set in environment variables');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { intake } = body;

    if (!intake) {
      return NextResponse.json({ error: 'No intake provided' }, { status: 400 });
    }

    const systemMessage = `You draft GRSM-style first communication + initial case analysis letters.`;

    const developerMessage = `Use ONLY the PacketIntake object.

You MAY write "initial analysis" that is strictly grounded in pleaded claims, stated damages, and procedural posture.

Do NOT add defenses not supported by intake. Do NOT speculate on liability facts beyond the complaint's allegations.

Include subsections (at minimum):
- Liability (allegations + theory at high level)
- Damages (use Statement of Damages numbers if present)
- Procedure / Deadlines (30-day response language + CMC info if present)
- Recommended Next Steps (insured contact, records request, service verification, ICC call)

If adjuster/carrier/claim number/insured are not in the packet, insert bracket placeholders like "[Adjuster Name]", "[Carrier]", "[Claim Number]", "[Insured Name]".

Keep the tone matching the Initial Letter Template Draft V2 style: professional, confident, adjuster-facing.

Output JSON only matching schema.

Hardcode firm defaults:
- email_header.from_line = "Gordon Rees Scully Mansukhani, LLP"
- closing.firm_name = "Gordon Rees Scully Mansukhani, LLP"

For email_header.date_line, use today's date in format "Month Day, Year" (e.g., "January 15, 2024").

For email_header.re_line, use "First Communication & Initial Case Analysis".

For email_header.to_line, use "[Adjuster Name]" placeholder.

For email_header.company_line, use "[Carrier / TPA Company]" placeholder.

For email_header.insured_line, use insured from intake or "[Insured Name]" placeholder.

For email_header.claimant_line, use plaintiff from intake or "[Claimant Name]" placeholder.

For email_header.claim_number_line, use "[Claim Number]" placeholder.

For email_header.case_number_line, use case_number from intake or "[Case Number]" placeholder.

For salutation, use "Dear [Adjuster Name]," if adjuster is unknown, otherwise use the adjuster name.

For intro_paragraphs, write 1-2 professional paragraphs thanking for selection and introducing the firm.

For case_summary_paragraphs, write 2-3 paragraphs summarizing the case based on intake facts (nature of action, incident date/location if present, parties).

For analysis_section.heading, use "Initial Case Analysis".

For analysis_section.subsections, create at least 4 subsections:
1. Title: "Liability" - bullets about allegations and theory
2. Title: "Damages" - bullets about Statement of Damages amounts
3. Title: "Procedure / Deadlines" - bullets about responsive pleading rule and CMC info
4. Title: "Recommended Next Steps" - bullets about insured contact, records request, service verification, ICC call

For next_steps_paragraphs, write 1-2 paragraphs about initial steps and ICC call scheduling.

For closing.signature_name, use "[Lead Counsel Name]" placeholder.

For closing.signature_contact, use "[Lead Counsel Contact]" placeholder.

For placeholders_used, list all bracket placeholders you inserted (e.g., ["[Adjuster Name]", "[Carrier]", "[Claim Number]"]).

Output JSON with this exact structure:
{
  "email_header": {
    "to_line": "",
    "company_line": "",
    "from_line": "Gordon Rees Scully Mansukhani, LLP",
    "date_line": "",
    "re_line": "First Communication & Initial Case Analysis",
    "insured_line": "",
    "claimant_line": "",
    "claim_number_line": "",
    "case_number_line": ""
  },
  "salutation": "",
  "intro_paragraphs": [],
  "case_summary_paragraphs": [],
  "analysis_section": {
    "heading": "Initial Case Analysis",
    "subsections": [
      {
        "title": "",
        "bullets": []
      }
    ]
  },
  "next_steps_paragraphs": [],
  "closing": {
    "firm_name": "Gordon Rees Scully Mansukhani, LLP",
    "signature_name": "",
    "signature_contact": ""
  },
  "placeholders_used": []
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: systemMessage },
        { role: 'user', content: `${developerMessage}\n\nPacketIntake JSON:\n${JSON.stringify(intake, null, 2)}` },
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
      if (parsed && typeof parsed === 'object' && !parsed.email_header && Object.keys(parsed).length === 1) {
        const firstKey = Object.keys(parsed)[0];
        if (parsed[firstKey] && typeof parsed[firstKey] === 'object' && parsed[firstKey].email_header) {
          parsed = parsed[firstKey];
        }
      }

      // Ensure firm defaults are set
      parsed.email_header = parsed.email_header || {};
      parsed.email_header.from_line = parsed.email_header.from_line || 'Gordon Rees Scully Mansukhani, LLP';
      parsed.closing = parsed.closing || {};
      parsed.closing.firm_name = parsed.closing.firm_name || 'Gordon Rees Scully Mansukhani, LLP';

      // Validate with Zod
      const validated = LetterFieldsWithAnalysisSchema.parse(parsed);
      return NextResponse.json({ letterFields: validated });
    } catch (error) {
      console.error('Failed to parse or validate OpenAI response:', content);
      if (error instanceof z.ZodError) {
        throw new Error(`Validation failed: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
      }
      throw new Error(`Failed to parse JSON response: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error deriving letter fields with analysis:', error);
    return NextResponse.json(
      {
        error: 'Failed to derive letter fields with analysis',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

