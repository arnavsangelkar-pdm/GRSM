import { NextRequest, NextResponse } from 'next/server';
import { extractIntakeFromPages } from '@/lib/openai';
import { validateIntake } from '@/lib/validate';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { pages } = body;

    if (!pages || !Array.isArray(pages)) {
      return NextResponse.json({ error: 'Invalid pages data' }, { status: 400 });
    }

    const intake = await extractIntakeFromPages(pages);
    
    // Log the raw intake for debugging
    console.log('Raw intake from OpenAI:', JSON.stringify(intake, null, 2));
    
    const validatedIntake = validateIntake(intake);

    return NextResponse.json({ intake: validatedIntake });
  } catch (error) {
    console.error('Error extracting intake:', error);
    
    const errorDetails = error instanceof Error ? error.message : 'Unknown error';
    
    return NextResponse.json(
      {
        error: 'Failed to extract intake',
        details: errorDetails,
        rawResponse: error instanceof Error && error.message.includes('parse') 
          ? 'Check server logs for raw OpenAI response' 
          : undefined,
      },
      { status: 500 }
    );
  }
}

