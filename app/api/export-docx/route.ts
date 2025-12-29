import { NextRequest, NextResponse } from 'next/server';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, WidthType } from 'docx';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email_markdown, letter_markdown, filename = 'initial_letter.docx', is_template_v2 = false } = body;

    const markdown = email_markdown || letter_markdown;
    if (!markdown) {
      return NextResponse.json({ error: 'No email markdown provided' }, { status: 400 });
    }

    // Convert markdown to docx paragraphs
    const paragraphs: Paragraph[] = [];
    const lines = markdown.split('\n');
    let inBulletList = false;
    const bulletItems: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      
      // Handle empty lines
      if (trimmed === '') {
        if (inBulletList && bulletItems.length > 0) {
          // Flush bullet list
          bulletItems.forEach(item => {
            paragraphs.push(new Paragraph({
              children: [new TextRun({ text: item })],
              bullet: { level: 0 },
              spacing: { after: 0 },
            }));
          });
          bulletItems.length = 0;
          inBulletList = false;
        }
        paragraphs.push(new Paragraph({ 
          text: '',
          spacing: { after: 0 },
        }));
        continue;
      }

      // Handle "VIA EMAIL ONLY" header (centered, bold) - IAL V6 format
      if (trimmed === '**VIA EMAIL ONLY**' || trimmed === 'VIA EMAIL ONLY') {
        paragraphs.push(new Paragraph({ 
          children: [new TextRun({ text: 'VIA EMAIL ONLY', bold: true })], 
          alignment: AlignmentType.CENTER,
          spacing: { after: 0 },
        }));
        continue;
      }

      // Handle bullet points (lines starting with "- ")
      if (trimmed.startsWith('- ')) {
        inBulletList = true;
        const bulletText = trimmed.substring(2).trim();
        bulletItems.push(bulletText);
        continue;
      } else {
        // If we were in a bullet list, flush it
        if (inBulletList && bulletItems.length > 0) {
          bulletItems.forEach(item => {
            paragraphs.push(new Paragraph({
              children: [new TextRun({ text: item })],
              bullet: { level: 0 },
              spacing: { after: 0 },
            }));
          });
          bulletItems.length = 0;
          inBulletList = false;
        }
      }

      // Handle numbered sections (IAL V6 format: "**1. TITLE**" or "1. TITLE")
      if (is_template_v2) {
        // Check for bold markdown format: **1. Title**
        const boldSectionMatch = trimmed.match(/^\*\*(\d+)\.\s(.+?)\*\*$/);
        if (boldSectionMatch) {
          const [, number, title] = boldSectionMatch;
          paragraphs.push(new Paragraph({
            children: [
              new TextRun({ text: `${number}. `, bold: true }),
              new TextRun({ text: title, bold: true })
            ],
            spacing: { before: 120, after: 0 },
          }));
          continue;
        }
        // Check for plain format: "1. TITLE"
        const plainSectionMatch = trimmed.match(/^(\d+)\.\s(.+)$/);
        if (plainSectionMatch) {
          const [, number, title] = plainSectionMatch;
          paragraphs.push(new Paragraph({
            children: [
              new TextRun({ text: `${number}. `, bold: true }),
              new TextRun({ text: title, bold: true })
            ],
            spacing: { before: 120, after: 0 },
          }));
          continue;
        }
      }

      // Handle "WORKS CITED" heading
      if (trimmed === 'WORKS CITED') {
        paragraphs.push(new Paragraph({
          children: [new TextRun({ text: 'WORKS CITED', bold: true })],
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        }));
        continue;
      }

      // Handle header block lines (IAL V6 format: Re:, Court:, Case No.:, Claim No.:, GRSM File No.:)
      if (trimmed.startsWith('Re:') || trimmed.startsWith('Court:') || trimmed.startsWith('Case No.:') ||
          trimmed.startsWith('Claim No.:') || trimmed.startsWith('GRSM File No.:') ||
          trimmed.startsWith('TO:') || trimmed.startsWith('FROM:') || trimmed.startsWith('DATE:') ||
          trimmed.startsWith('CLAIM NO:') || trimmed.startsWith('COURT:') ||
          trimmed.startsWith('CASE NO:') || trimmed.startsWith('To:') || trimmed.startsWith('Company:') || 
          trimmed.startsWith('From:') || trimmed.startsWith('Date:') || 
          trimmed.startsWith('Insured:') || trimmed.startsWith('Claimant:') || 
          trimmed.startsWith('Claim Number:')) {
        paragraphs.push(new Paragraph({ 
          children: [new TextRun({ text: line })] 
        }));
        continue;
      }
      
      // Handle salutation and closing
      if (trimmed.startsWith('Dear ') || trimmed === 'Very truly yours,' || trimmed.startsWith('GORDON REES')) {
        paragraphs.push(new Paragraph({ 
          children: [new TextRun({ text: line })] 
        }));
        continue;
      }

      // Handle section headings (lines that are entirely bold)
      const boldMatch = trimmed.match(/^\*\*(.+?)\*\*$/);
      if (boldMatch) {
        paragraphs.push(new Paragraph({
          children: [new TextRun({ text: boldMatch[1], bold: true })],
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        }));
        continue;
      }

      // Handle bold text (**text**) within paragraphs
      const parts: (TextRun | string)[] = [];
      let remaining = line;
      let boldRegex = /\*\*(.*?)\*\*/g;
      let lastIndex = 0;
      let match;

      while ((match = boldRegex.exec(remaining)) !== null) {
        if (match.index > lastIndex) {
          parts.push(remaining.substring(lastIndex, match.index));
        }
        parts.push(new TextRun({ text: match[1], bold: true }));
        lastIndex = match.index + match[0].length;
      }
      if (lastIndex < remaining.length) {
        parts.push(remaining.substring(lastIndex));
      }

      if (parts.length === 0) {
        parts.push(line);
      }

      const textRuns = parts.map(part =>
        typeof part === 'string' ? new TextRun({ text: part }) : part
      );

      paragraphs.push(new Paragraph({ 
        children: textRuns,
        spacing: { after: 0 },
      }));
    }

    // Flush any remaining bullet items
    if (inBulletList && bulletItems.length > 0) {
      bulletItems.forEach(item => {
        paragraphs.push(new Paragraph({
          text: item,
          bullet: { level: 0 },
        }));
      });
    }

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              size: {
                width: 12240, // 8.5 inches in twips (20th of a point)
                height: 15840, // 11 inches in twips
              },
              margin: {
                top: 1440,    // 1 inch
                right: 1440,  // 1 inch
                bottom: 1440, // 1 inch
                left: 1440,   // 1 inch
              },
            },
          },
          children: paragraphs,
        },
      ],
      styles: {
        default: {
          document: {
            run: {
              font: 'Times New Roman',
              size: 22, // 11pt (half-points)
            },
            paragraph: {
              spacing: {
                line: 240, // True single spacing (11pt line height for 11pt font)
                lineRule: 'exact', // Use exact line spacing, not auto
                after: 0, // No space after paragraphs by default
              },
            },
          },
        },
      },
    });

    const buffer = await Packer.toBuffer(doc);

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('Error exporting DOCX:', error);
    return NextResponse.json(
      {
        error: 'Failed to export DOCX',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

