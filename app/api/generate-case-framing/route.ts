import { NextRequest, NextResponse } from 'next/server';
import { generateCaseFraming } from '@/lib/openai';
import { Intake } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { intake } = body;

    if (!intake) {
      return NextResponse.json({ error: 'No intake provided' }, { status: 400 });
    }

    const caseFraming = await generateCaseFraming(intake as Intake);

    return NextResponse.json({ case_framing: caseFraming });
  } catch (error) {
    console.error('Error generating case framing:', error);
    return NextResponse.json(
      {
        error: 'Failed to generate case framing',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

