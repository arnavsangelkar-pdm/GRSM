import { NextRequest, NextResponse } from 'next/server';
import { readFileSync } from 'fs';
import { join } from 'path';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { template_id } = body;

    if (!template_id) {
      return NextResponse.json({ error: 'No template_id provided' }, { status: 400 });
    }

    // Load template
    const templatePath = join(process.cwd(), 'templates', `${template_id}.md`);
    let template: string;
    try {
      template = readFileSync(templatePath, 'utf-8');
    } catch (error) {
      return NextResponse.json({ error: `Template ${template_id} not found` }, { status: 404 });
    }

    return NextResponse.json({ template });
  } catch (error) {
    console.error('Error loading template:', error);
    return NextResponse.json(
      {
        error: 'Failed to load template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

