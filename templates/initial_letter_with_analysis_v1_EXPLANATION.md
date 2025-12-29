# How `initial_letter_with_analysis_v1.md` Works

## Overview

This document explains how the `initial_letter_with_analysis_v1.md` template functions and how research can be integrated into the analysis sections.

## Template Structure

The template uses **Mustache** templating syntax to render a legal letter with case analysis. It's structured as follows:

### 1. Email Header Section (Lines 1-11)
```
VIA EMAIL

{{email_header.to_line}}
{{email_header.company_line}}
{{email_header.from_line}}
{{email_header.date_line}}
{{email_header.re_line}}
{{email_header.insured_line}}
{{email_header.claimant_line}}
{{email_header.claim_number_line}}
{{email_header.case_number_line}}
```

**How it works:**
- Uses simple variable substitution: `{{variable_name}}`
- Accesses nested properties with dot notation: `{{email_header.to_line}}`
- These values come from the `LetterFieldsWithAnalysis` data structure

### 2. Salutation (Line 13)
```
{{salutation}}
```
- Simple string substitution
- Typically: "Dear [Adjuster Name]," or "Dear [Actual Name],"

### 3. Intro Paragraphs (Lines 15-18)
```
{{#intro_paragraphs}}
{{.}}
{{/intro_paragraphs}}
```

**How it works:**
- `{{#array_name}}` starts a loop over an array
- `{{.}}` represents the current array item
- `{{/array_name}}` closes the loop
- Each paragraph is rendered on its own line with blank lines between

### 4. Case Summary Paragraphs (Lines 20-23)
```
{{#case_summary_paragraphs}}
{{.}}
{{/case_summary_paragraphs}}
```
- Same array looping pattern as intro paragraphs
- Contains 2-3 paragraphs summarizing the case

### 5. Analysis Section (Lines 25-34) ⭐ **KEY SECTION**
```
**{{analysis_section.heading}}**

{{#analysis_section.subsections}}
**{{title}}**

{{#bullets}}
- {{.}}
{{/bullets}}

{{/analysis_section.subsections}}
```

**How it works:**
- `analysis_section.heading` is a string (typically "Initial Case Analysis")
- `analysis_section.subsections` is an array of subsection objects
- Each subsection has:
  - `title`: The subsection heading (e.g., "Liability", "Damages")
  - `bullets`: An array of bullet point strings
- **Nested loops**: Outer loop iterates over subsections, inner loop iterates over bullets
- Each bullet is prefixed with `- ` for Markdown formatting

**Example Data Structure:**
```json
{
  "analysis_section": {
    "heading": "Initial Case Analysis",
    "subsections": [
      {
        "title": "Liability",
        "bullets": [
          "The Complaint alleges...",
          "Plaintiff's theory of liability...",
          "Key allegations include..."
        ]
      },
      {
        "title": "Damages",
        "bullets": [
          "Statement of Damages claims $X...",
          "Medical expenses to date: $Y...",
          "Lost earnings: $Z..."
        ]
      }
    ]
  }
}
```

### 6. Next Steps Paragraphs (Lines 36-39)
```
{{#next_steps_paragraphs}}
{{.}}
{{/next_steps_paragraphs}}
```
- Array of paragraphs describing recommended actions

### 7. Closing (Lines 41-45)
```
Very truly yours,

{{closing.firm_name}}
{{closing.signature_name}}
{{closing.signature_contact}}
```
- Simple variable substitution for closing information

---

## Data Flow: How the Template Gets Populated

### Step 1: Intake Extraction
**File:** `app/api/extract-packet-intake/route.ts`
- Extracts structured data from PDF packet documents
- Creates `PacketIntake` object with case information

### Step 2: Field Derivation
**File:** `app/api/derive-letter-fields-with-analysis/route.ts`
- Takes `PacketIntake` as input
- Uses OpenAI GPT-4 to generate `LetterFieldsWithAnalysis`
- **Key Process:**
  1. System message: "You draft GRSM-style first communication + initial case analysis letters."
  2. Developer message contains detailed instructions:
     - Must use ONLY PacketIntake data
     - Can write "initial analysis" grounded in pleaded claims, damages, and procedural posture
     - **Cannot** add defenses not supported by intake
     - **Cannot** speculate beyond complaint's allegations
  3. Generates analysis subsections:
     - **Liability**: Allegations and theory at high level
     - **Damages**: Statement of Damages numbers
     - **Procedure / Deadlines**: 30-day response language + CMC info
     - **Recommended Next Steps**: Insured contact, records request, service verification, ICC call

### Step 3: Template Rendering
**File:** `lib/renderTemplate.ts`
- Takes the template string and `LetterFieldsWithAnalysis` data
- Uses Mustache to render the final markdown
- Merges with firm defaults (counsel names, dates, etc.)

---

## How Research Works for Analysis Sections

### Current State: No Research Integration

**Important:** The current implementation of `initial_letter_with_analysis_v1.md` does **NOT** use research. The analysis sections are generated purely from:
- Packet intake data (complaint, pleadings, statements)
- AI analysis of the intake (GPT-4)
- No external web research is performed

### How Research COULD Work (Based on Template V2 System)

The codebase has a research system used in `derive-template-v2-report` that shows how research could be integrated:

#### Research Process Flow:

1. **Research Trigger** (`app/api/research/route.ts`)
   - When research mode is "on", the system performs web research
   - Extracts research targets from intake:
     - **Plaintiff**: Name from `intake.parties.plaintiff`
     - **Opposing Counsel**: From `intake.counsel.plaintiff_counsel`
     - **Venue**: From `intake.header.venue` or `intake.header.court`
     - **Judge**: From `intake.header.judge`
     - **Causes of Action**: From `intake.claims.causes_of_action`
     - **Statutes**: From `intake.claims.statutes_cited`

2. **Research Queries Generated**
   - Creates 15-20 comprehensive web search queries
   - Examples:
     - "John Doe litigation history California"
     - "Smith & Associates law firm trial record"
     - "Los Angeles County Superior Court verdict trends personal injury"
     - "Judge Jane Smith case management style"

3. **Research Bundle Created** (`lib/researchTypes.ts`)
   ```typescript
   type ResearchBundle = {
     counsel: { summary: string[]; citations: Citation[] };
     plaintiff: { summary: string[]; citations: Citation[] };
     venue_and_judge: { summary: string[]; citations: Citation[] };
     legal_authorities: { summary: string[]; citations: Citation[] };
     verdict_trends: { summary: string[]; citations: Citation[] };
     works_cited: Citation[];
   };
   ```

4. **Research Integration into Analysis**
   - Research data is passed to the AI generation step
   - AI is instructed to:
     - Use research findings to enhance analysis sections
     - Include citation markers like `(C1)`, `(C2)` in bullets
     - Synthesize research with intake data
     - Provide strategic insights based on research

### How Research Would Enhance Each Analysis Subsection:

#### 1. **Liability Subsection**
**Without Research:**
- Based only on complaint allegations
- Generic liability theory

**With Research:**
- Similar cases in the venue and their outcomes
- Legal authorities and case law interpretation
- Verdict trends for similar causes of action
- Citations: `(C1)`, `(C2)` referencing research sources

**Example Enhanced Bullet:**
```
- The Complaint alleges negligence (C1). Similar cases in this venue have resulted in 
  defense verdicts when contributory negligence is established (C2, C3). The plaintiff's 
  litigation history suggests a pattern of similar claims (C4).
```

#### 2. **Damages Subsection**
**Without Research:**
- Statement of Damages numbers only
- Basic damage categories

**With Research:**
- Verdict trends for similar damage amounts
- Settlement patterns in the venue
- Factors that influence damage awards
- Comparable case outcomes

**Example Enhanced Bullet:**
```
- Statement of Damages claims $500,000 in medical expenses (C1). Verdict trends in 
  Los Angeles County for similar cases show median awards of $250,000-$400,000 (C2, C3). 
  The venue has a reputation for conservative damage awards in construction defect cases (C4).
```

#### 3. **Procedure / Deadlines Subsection**
**Without Research:**
- Basic 30-day response rule
- CMC information from intake

**With Research:**
- Judge-specific case management tendencies
- Local rules and procedures
- Recent procedural developments
- Settlement patterns in the venue

**Example Enhanced Bullet:**
```
- Responsive pleading due within 30 days (C1). Judge Smith has a reputation for strict 
  adherence to deadlines and prefers early settlement conferences (C2). The venue's local 
  rules require mandatory mediation before trial (C3).
```

#### 4. **Recommended Next Steps Subsection**
**Without Research:**
- Generic next steps (insured contact, records request)

**With Research:**
- Strategic recommendations based on opposing counsel's tactics
- Venue-specific considerations
- Plaintiff intelligence insights

**Example Enhanced Bullet:**
```
- Contact insured immediately. Opposing counsel (Smith & Associates) has a reputation for 
  aggressive discovery and early settlement pressure (C1). Their typical settlement range 
  for similar cases is 40-60% of claimed damages (C2).
```

---

## Implementation: Adding Research to Analysis Sections

To add research support to `initial_letter_with_analysis_v1.md`, you would need to:

### 1. Modify the Derivation Route
**File:** `app/api/derive-letter-fields-with-analysis/route.ts`

Add research parameter:
```typescript
const { intake, research, research_mode } = body;
```

Add research context to AI prompt:
```typescript
const researchContext = research_mode === 'on' && research 
  ? `\n\n═══════════════════════════════════════════════════════════════
CRITICAL: RESEARCH BUNDLE DATA - USE IN ANALYSIS SECTIONS
═══════════════════════════════════════════════════════════════

Research Bundle:
${JSON.stringify(research, null, 2)}

MANDATORY INSTRUCTIONS FOR ANALYSIS SUBSECTIONS:
1. Use research findings to enhance each subsection
2. Include citation markers (C1), (C2), etc. in bullets
3. Synthesize research with intake data
4. Provide strategic insights based on research

For Liability subsection:
- Use legal_authorities research for case law
- Use verdict_trends for similar case outcomes
- Use venue_and_judge research for venue tendencies

For Damages subsection:
- Use verdict_trends for comparable awards
- Use venue_and_judge for venue damage patterns

For Procedure / Deadlines subsection:
- Use venue_and_judge for judge-specific tendencies
- Use legal_authorities for procedural rules

For Recommended Next Steps:
- Use counsel research for opposing counsel tactics
- Use plaintiff research for plaintiff intelligence
- Use venue_and_judge for venue-specific strategies
═══════════════════════════════════════════════════════════════`
  : '';
```

### 2. Update Data Structure
The `LetterFieldsWithAnalysis` type would need to include citations:
```typescript
analysis_section: {
  heading: string;
  subsections: {
    title: string;
    bullets: string[];  // Could include (C1), (C2) markers
  }[];
  citations_used?: string[];  // Optional: ["C1", "C2", ...]
};
```

### 3. Update Template (Optional)
If you want to display a works cited section:
```mustache
{{#analysis_section.works_cited}}
- {{title}} ({{url}}) - Accessed {{accessed_date}}
{{/analysis_section.works_cited}}
```

---

## Key Takeaways

1. **Template Syntax**: Uses Mustache with `{{variable}}` for simple values and `{{#array}}...{{/array}}` for loops

2. **Analysis Sections**: Generated by AI from intake data, structured as subsections with titles and bullet arrays

3. **Current Limitation**: No research integration - analysis is based purely on intake

4. **Research Potential**: Research could enhance each subsection with:
   - Legal authorities and case law
   - Verdict trends and settlement patterns
   - Opposing counsel intelligence
   - Venue and judge tendencies
   - Plaintiff background and litigation history

5. **Citation System**: Research uses citation markers `(C1)`, `(C2)` that reference a `works_cited` array

6. **Data Flow**: Intake → Derivation (AI) → LetterFields → Template Rendering → Final Markdown

---

## Example: Complete Data Structure

```json
{
  "email_header": {
    "to_line": "[Adjuster Name]",
    "company_line": "[Carrier / TPA Company]",
    "from_line": "Gordon Rees Scully Mansukhani, LLP",
    "date_line": "January 15, 2024",
    "re_line": "First Communication & Initial Case Analysis",
    "insured_line": "ABC Construction, Inc.",
    "claimant_line": "John Doe",
    "claim_number_line": "[Claim Number]",
    "case_number_line": "BC123456"
  },
  "salutation": "Dear [Adjuster Name],",
  "intro_paragraphs": [
    "Thank you for selecting Gordon Rees Scully Mansukhani, LLP...",
    "We have reviewed the operative pleadings..."
  ],
  "case_summary_paragraphs": [
    "This matter arises from alleged construction defects...",
    "The Complaint was filed on January 1, 2024..."
  ],
  "analysis_section": {
    "heading": "Initial Case Analysis",
    "subsections": [
      {
        "title": "Liability",
        "bullets": [
          "The Complaint alleges negligence in construction work",
          "Plaintiff's theory focuses on breach of contract",
          "Key allegations include defective concrete work"
        ]
      },
      {
        "title": "Damages",
        "bullets": [
          "Statement of Damages claims $500,000 in medical expenses",
          "Lost earnings claimed: $100,000",
          "Other damages: $50,000"
        ]
      },
      {
        "title": "Procedure / Deadlines",
        "bullets": [
          "Responsive pleading due within 30 days of service",
          "CMC scheduled for March 15, 2024 in Department 5"
        ]
      },
      {
        "title": "Recommended Next Steps",
        "bullets": [
          "Contact insured to discuss case",
          "Request project documents and communications",
          "Verify service of process",
          "Schedule initial case conference call"
        ]
      }
    ]
  },
  "next_steps_paragraphs": [
    "We will proceed with initial case investigation...",
    "Please let us know your availability for an ICC call..."
  ],
  "closing": {
    "firm_name": "Gordon Rees Scully Mansukhani, LLP",
    "signature_name": "[Lead Counsel Name]",
    "signature_contact": "[Lead Counsel Contact]"
  },
  "placeholders_used": [
    "[Adjuster Name]",
    "[Carrier / TPA Company]",
    "[Claim Number]"
  ]
}
```

---

## Related Files

- **Template**: `templates/initial_letter_with_analysis_v1.md`
- **Derivation API**: `app/api/derive-letter-fields-with-analysis/route.ts`
- **Rendering**: `lib/renderTemplate.ts`
- **Types**: `lib/packetTypes.ts` (LetterFieldsWithAnalysis)
- **Research System**: `app/api/research/route.ts`
- **Research Types**: `lib/researchTypes.ts`
- **Similar Template with Research**: `app/api/derive-template-v2-report/route.ts`

