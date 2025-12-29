import { NextRequest, NextResponse } from 'next/server';
import { ReportLetterFields } from '@/lib/reportTypes';
import { renderReport } from '@/lib/renderReport';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { report } = body;

    if (!report) {
      return NextResponse.json({ error: 'No report provided' }, { status: 400 });
    }

    // Render report deterministically
    const reportMarkdown = renderReport(report as ReportLetterFields);

    return NextResponse.json({ report_markdown: reportMarkdown });
  } catch (error) {
    console.error('Error rendering template v2 report:', error);
    return NextResponse.json(
      {
        error: 'Failed to render template v2 report',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

