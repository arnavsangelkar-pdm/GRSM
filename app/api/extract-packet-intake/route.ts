import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { PacketIntake } from '@/lib/packetTypes';
import { PacketIntakeSchema } from '@/lib/packetSchemas';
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
    const { pages } = body;

    if (!pages || !Array.isArray(pages)) {
      return NextResponse.json({ error: 'Invalid pages data' }, { status: 400 });
    }

    const formattedText = pages
      .map((p: { page: number; text: string }) => `--- Page ${p.page} ---\n${p.text}`)
      .join('\n\n');

    const systemMessage = `You extract facts from court filing PDF packets. Output JSON only.`;

    const developerMessage = `Use ONLY provided page text.

Do NOT infer. Do NOT invent.

For each populated value, include source_pages where it appears.

Extract damages from any "Statement of Damages" pages if present.

Extract "incident date" and "incident location" if explicitly pleaded.

Extract judge/department and CMC date/time if present in notices.

Extract responsive pleading language if present (e.g., summons 30-day language).

Output must match schema exactly. JSON only.

If a field is missing, set value: null (or [] for arrays) and source_pages: [].

Output JSON with this exact structure:
{
  "header": {
    "case_caption": { "value": null, "source_pages": [] },
    "court": { "value": null, "source_pages": [] },
    "venue": { "value": null, "source_pages": [] },
    "case_number": { "value": null, "source_pages": [] },
    "filing_date": { "value": null, "source_pages": [] },
    "judge": { "value": null, "source_pages": [] },
    "department": { "value": null, "source_pages": [] }
  },
  "parties": {
    "plaintiff": { "value": null, "source_pages": [] },
    "defendants": { "value": [], "source_pages": [] },
    "defendant_entity_details": {
      "named_entity": { "value": null, "source_pages": [] }
    }
  },
  "counsel": {
    "plaintiff_counsel": { "value": null, "source_pages": [] },
    "plaintiff_counsel_firm": { "value": null, "source_pages": [] },
    "plaintiff_counsel_email": { "value": null, "source_pages": [] },
    "plaintiff_counsel_phone": { "value": null, "source_pages": [] }
  },
  "claims": {
    "causes_of_action": { "value": [], "source_pages": [] },
    "statutes_cited": { "value": [], "source_pages": [] },
    "nature_of_action": { "value": null, "source_pages": [] },
    "incident_date": { "value": null, "source_pages": [] },
    "incident_location": { "value": null, "source_pages": [] }
  },
  "damages": {
    "statement_of_damages": {
      "general": { "value": null, "source_pages": [] },
      "medical_to_date": { "value": null, "source_pages": [] },
      "loss_of_earnings_to_date": { "value": null, "source_pages": [] },
      "other": { "value": null, "source_pages": [] }
    },
    "prayer_relief_summary": { "value": [], "source_pages": [] }
  },
  "deadlines_and_hearings": {
    "responsive_pleading_rule": { "value": null, "source_pages": [] },
    "cmc_date_time": { "value": null, "source_pages": [] },
    "cmc_department": { "value": null, "source_pages": [] }
  },
  "service": {
    "service_packet_summary": { "value": null, "source_pages": [] },
    "date_of_service_or_transmittal": { "value": null, "source_pages": [] }
  }
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: systemMessage },
        { role: 'user', content: `${developerMessage}\n\nPage text:\n\n${formattedText}` },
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
      
      // Handle case where OpenAI wraps the JSON in a key
      if (parsed && typeof parsed === 'object' && !parsed.header && Object.keys(parsed).length === 1) {
        const firstKey = Object.keys(parsed)[0];
        if (parsed[firstKey] && typeof parsed[firstKey] === 'object' && parsed[firstKey].header) {
          parsed = parsed[firstKey];
        }
      }

      // Validate with Zod
      const validated = PacketIntakeSchema.parse(parsed);
      return NextResponse.json({ intake: validated });
    } catch (error) {
      console.error('Failed to parse or validate OpenAI response:', content);
      if (error instanceof z.ZodError) {
        throw new Error(`Validation failed: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
      }
      throw new Error(`Failed to parse JSON response: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error extracting packet intake:', error);
    return NextResponse.json(
      {
        error: 'Failed to extract packet intake',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

