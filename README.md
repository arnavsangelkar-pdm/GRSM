# GRSM Law - Complaint to Letter Converter

A demo web application that converts Complaint PDFs into Initial Letters using the OpenAI API. Features traceable extraction, deterministic schema, and template-locked generation.

## Features

- **PDF Upload & Parsing**: Upload a complaint PDF and extract text per page
- **AI-Powered Extraction**: Uses OpenAI to extract structured intake information with source page tracking
- **Editable Intake Review**: Review and edit extracted fields with source page badges
- **Template-Locked Generation**: Generate initial letters using a locked template
- **DOCX Export**: Download the final letter as a DOCX file
- **Source Traceability**: View source page numbers for all extracted fields

## Tech Stack

- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Backend**: Next.js API Routes (Route Handlers)
- **PDF Parsing**: pdf-parse (Node.js)
- **DOCX Generation**: docx npm package
- **AI**: OpenAI API (GPT-4 Turbo)
- **Form Management**: react-hook-form
- **Validation**: Zod

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment Variables**
   
   Create a `.env.local` file in the root directory:
   ```env
   OPENAI_API_KEY=your_openai_api_key_here
   ```

3. **Run Development Server**
   ```bash
   npm run dev
   ```

4. **Open in Browser**
   
   Navigate to [http://localhost:3000](http://localhost:3000)

## Usage Flow

1. **Upload Screen**: Upload a PDF complaint file
2. **Parse**: Click "Parse Complaint" to extract text from the PDF
3. **Extract Intake**: Click "Extract Intake Information" to use OpenAI to extract structured data
4. **Review & Edit**: Review the extracted intake fields, edit as needed, and see source page badges
5. **Generate Letter**: Click "Generate Initial Letter" to create the letter from the template
6. **Download**: Download the final letter as a DOCX file

## Project Structure

```
/app
  /api
    /parse-pdf          # PDF parsing endpoint
    /extract-intake     # OpenAI extraction endpoint
    /generate-letter    # Letter generation endpoint
    /export-docx        # DOCX export endpoint
  /intake               # Intake review page
  /letter               # Letter display page
  page.tsx              # Upload page (home)
/components
  SourcePageBadge.tsx   # Source page indicator component
  TextDrawer.tsx        # Extracted text viewer
/lib
  types.ts              # TypeScript type definitions
  validate.ts           # Zod validation schemas
  openai.ts             # OpenAI client wrapper
/templates
  initial_letter_v1.md  # Letter template
```

## Key Files

- `app/page.tsx` - Upload and PDF parsing interface
- `app/intake/page.tsx` - Intake review and editing form
- `app/letter/page.tsx` - Letter display and download
- `lib/openai.ts` - OpenAI API integration for extraction and generation
- `lib/validate.ts` - Intake schema validation
- `templates/initial_letter_v1.md` - Letter template with placeholders

## API Endpoints

- `POST /api/parse-pdf` - Parse PDF and extract text per page
- `POST /api/extract-intake` - Extract structured intake from pages using OpenAI
- `POST /api/generate-letter` - Generate letter from intake using template
- `POST /api/export-docx` - Export letter as DOCX file

## Data Model

The `Intake` type includes:
- Case information (caption, court, case number, filing date)
- Parties (plaintiff, defendants)
- Venue and causes of action
- Statutes cited
- Alleged damages (paid amount, repair estimate)
- Party addresses

All fields include `value` and `source_pages` for traceability.

## Notes

- The app uses sessionStorage to persist data between pages
- PDF parsing uses pdf-parse which provides full text but approximates per-page text
- For production, consider using pdfplumber for more accurate per-page extraction
- All OpenAI calls use strict prompts to prevent hallucinations
- Template placeholders use `{{field_name}}` syntax

## License

This is a demo application for internal use.

