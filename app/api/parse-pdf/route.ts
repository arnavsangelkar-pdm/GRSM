import { NextRequest, NextResponse } from 'next/server';
import pdfParse from 'pdf-parse';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const data = await pdfParse(buffer);
    
    // Split text by pages - pdf-parse doesn't provide per-page text directly
    // We'll approximate by splitting on page breaks or use a simple approach
    // For better accuracy, we'd need pdfplumber, but for MVP we'll use the full text
    // and estimate pages based on text length
    
    const totalPages = data.numpages;
    const fullText = data.text;
    
    // Simple approach: divide text roughly by pages
    // In production, you'd want to use a library that provides per-page text
    const textPerPage: { page: number; text: string }[] = [];
    const textLength = fullText.length;
    const avgCharsPerPage = textLength / totalPages;

    for (let i = 0; i < totalPages; i++) {
      const start = Math.floor(i * avgCharsPerPage);
      const end = i === totalPages - 1 ? textLength : Math.floor((i + 1) * avgCharsPerPage);
      textPerPage.push({
        page: i + 1,
        text: fullText.substring(start, end).trim(),
      });
    }

    // Create raw_concat_text with page markers
    const rawConcatText = textPerPage
      .map(p => `--- Page ${p.page} ---\n${p.text}`)
      .join('\n\n');

    return NextResponse.json({
      pages: textPerPage,
      raw_concat_text: rawConcatText,
      filename: file.name,
      totalPages,
    });
  } catch (error) {
    console.error('Error parsing PDF:', error);
    return NextResponse.json(
      { error: 'Failed to parse PDF', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

