import { NextRequest, NextResponse } from 'next/server';
import { DerivedEmailFields } from '@/lib/types';
import { readFileSync } from 'fs';
import { join } from 'path';
import Mustache from 'mustache';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { derived, firm_defaults, template_id = 'first_comm_initial_case_analysis_v1' } = body;

    if (!derived) {
      return NextResponse.json({ error: 'No derived email fields provided' }, { status: 400 });
    }

    // Load template
    const templatePath = join(process.cwd(), 'templates', `${template_id}.md`);
    let template: string;
    try {
      template = readFileSync(templatePath, 'utf-8');
    } catch (error) {
      return NextResponse.json({ error: `Template ${template_id} not found` }, { status: 404 });
    }

    // Combine derived fields with UI defaults
    const templateContext = {
      ...(derived as DerivedEmailFields),
      letter_date: firm_defaults?.letter_date || (derived as DerivedEmailFields).letter_date,
      associate_name: firm_defaults?.associate_name || '[Associate Name]',
      paralegal_name: firm_defaults?.paralegal_name || '[Paralegal Name]',
      lead_counsel_name: firm_defaults?.lead_counsel_name || '[Lead Counsel Name]',
      lead_counsel_contact: firm_defaults?.lead_counsel_contact || '[Lead Counsel Contact]',
    };

    // Render template with Mustache
    const emailMarkdown = Mustache.render(template, templateContext);

    return NextResponse.json({ email_markdown: emailMarkdown });
  } catch (error) {
    console.error('Error generating email:', error);
    return NextResponse.json(
      {
        error: 'Failed to generate email',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

