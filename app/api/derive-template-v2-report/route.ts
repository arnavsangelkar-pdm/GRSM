import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { PacketIntake } from '@/lib/packetTypes';
import { ResearchBundle } from '@/lib/researchTypes';
import { ReportLetterFields } from '@/lib/reportTypes';
import { ReportLetterFieldsSchema } from '@/lib/reportSchemas';
import { SectionToggles, defaultSectionToggles } from '@/lib/uiTypes';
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
    const { intake, research_mode, research, toggles } = body;

    if (!intake) {
      return NextResponse.json({ error: 'No intake provided' }, { status: 400 });
    }

    // Merge toggles with defaults
    const sectionToggles: SectionToggles = {
      ...defaultSectionToggles,
      ...(toggles || {}),
    };

    const systemMessage = `You draft GRSM-style initial case assessment reports for adjusters in IAL V6 format. Output JSON only.`;

    const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const todayISO = new Date().toISOString().split('T')[0];

    const developerMessage = `You must generate an IAL V6-style report with the following 8 sections in EXACT order:

1. Engagement Status
2. Case Snapshot
3. Claimed Damages and Remedies
4. Key Proof Elements and Defense Strategy
5. Plaintiff Intelligence (Public/Online)
6. Plaintiff Counsel Intelligence
7. Venue and Jury Considerations
8. Immediate Defense Actions and Budget

${research_mode === 'on' ? 'WORKS CITED (appended at end)' : ''}

${research_mode === 'on' ? `–––––––––––––––––––––
GLOBAL RULE (CRITICAL) - RESEARCH MODE ENFORCEMENT
–––––––––––––––––––––

When Research Mode = ON, you MUST NOT use phrases like:
- "limited public records"
- "will be further analyzed"
- "research pending"
- "additional research needed"

Every research-enabled section (5-7) MUST contain:
- at least 2 paragraphs OR 1 paragraph + 3 bullets
- Every paragraph must contain at least ONE concrete insight (not just a fact)
- Every section must cite at least TWO distinct sources unless impossible

If research is truly unavailable, the section MUST explain WHY (e.g., sealed records, sole practitioner, no reported cases) AND explain the implication of that absence.

The final report must read like it was written by an experienced insurance defense partner for a senior claims examiner with the goal of reserve setting and early strategy.

If a section cannot meet that standard, it must not be included when Research Mode is ON.

–––––––––––––––––––––` : ''}

CRITICAL: IAL V6 STRUCTURE AND TIERED CONTENT REQUIREMENTS

You must generate content with TIERED STRUCTURE (core/optional/extra) for each section. This allows deterministic length management to ensure 2-3 pages.

For EACH section, provide:
- paragraphs: { core: string[], optional: string[], extra: string[] }
- bullets: { core: string[], optional: string[], extra: string[] } (if applicable)

CORE content (always included):
- Essential information that must appear in every report
- Typically 1-2 paragraphs and 2-4 bullets per section

OPTIONAL content (included if report is too short):
- Additional detail that enhances the report
- Typically 1-2 more paragraphs and 2-3 more bullets

EXTRA content (included only if still too short):
- Supplementary information for length
- Typically 1 paragraph and 1-2 bullets

SECTION REQUIREMENTS (IAL V6 style):

1. Engagement Status (id: "engagement")
   CORE:
   - Confirm review of complaint/packet
   - Ask for claim file materials
   - Confirm deadline verification
   - Include "ICC call within 14-day window" if applicable
   OPTIONAL/EXTRA:
   - ${sectionToggles.include_procedural_risk_map ? 'Procedural timing details (responsive pleading, CMC)' : ''}
   - Additional file review requests

2. Case Snapshot (id: "snapshot")
   CORE:
   - One paragraph: who/what/where/when + venue
   - Include case number, filing date, court, parties
   OPTIONAL/EXTRA:
   - ${sectionToggles.include_procedural_risk_map ? 'Additional procedural context' : ''}
   - Incident details if relevant

3. Claimed Damages and Remedies (id: "damages")
   CORE:
   - Paid amounts / claimed repairs / statement of damages
   - Fee shifting / treble / interest if pleaded or researched
   OPTIONAL/EXTRA:
   - ${sectionToggles.include_exposure_snapshot ? 'Reserve drivers analysis (non-economic, wage loss, etc.)' : ''}
   - Additional damages breakdown

4. Key Proof Elements and Defense Strategy (id: "proof")
   CORE:
   - 2-4 bullets on what plaintiff must prove + defense themes
   OPTIONAL/EXTRA:
   - ${sectionToggles.include_liability_pressure_points ? 'Early liability pressure points (negligence per se, statutory violations)' : ''}
   - Additional defense strategies
   - Legal authority citations if research_mode=ON

${research_mode === 'on' ? `5. Plaintiff Intelligence (Public/Online) (id: "plaintiff_intel")
   SECTION-SPECIFIC REQUIREMENTS - COMPREHENSIVE RESEARCH REQUIRED:
   
   Must include comprehensive analysis of:
   - Background (profession, sophistication, business ties, education, experience)
   - Litigation history (or lack thereof) AND what that suggests about litigation posture
   - Business relationships, partnerships, and entity structures
   - Any leverage implications (e.g., credibility, jury appeal, damages posture, settlement likelihood)
   - Financial sophistication and resources
   - Prior claims or disputes (if any)
   - Social media presence or public profile (if relevant)
   
   This section must answer: "What kind of plaintiff is this, and why does that matter for our defense strategy and exposure assessment?"
   
   Sources to utilize:
   - Public records databases
   - Business/entity search results
   - Litigation databases and court filings
   - Professional licensing records
   - Any available public information
   
   CONTENT REQUIREMENTS - CRITICAL:
   - CORE: MINIMUM 4-5 comprehensive, substantial paragraphs (each 3-5 sentences minimum)
   - OPTIONAL/EXTRA: Include 2-3 additional paragraphs for maximum depth and detail
   - NO bullet points - paragraphs only
   - Every paragraph must be SUBSTANTIAL (3-5 sentences) with MULTIPLE concrete insights and strategic analysis
   - Must cite at least 3-5 distinct sources, preferably more - use ALL available citations from research
   - USE ALL RESEARCH DATA PROVIDED - do not summarize or condense, expand and analyze comprehensively
   - Each paragraph should synthesize multiple research findings into strategic insights
   - NO placeholder language like "limited public records", "research pending", or "[Research pending: citation required for this assertion]"
   - Include ONLY actual research findings with proper citations - do NOT include placeholder text
   - Provide adjuster-grade depth with strategic implications - think like a senior partner writing for a claims examiner
   - bullets must be undefined or empty array
   - If research is truly unavailable, explain WHY in detail and the implications for our case
   - Paragraphs should be detailed enough that an adjuster can make informed decisions about reserves and strategy

6. Plaintiff Counsel Intelligence (id: "counsel_intel")
   SECTION-SPECIFIC REQUIREMENTS - COMPREHENSIVE RESEARCH REQUIRED:
   
   Must include comprehensive analysis of:
   - Years in practice and detailed practice focus/areas of expertise
   - Firm size, resources, and capabilities
   - Litigation posture (trial-oriented vs settlement-oriented) with evidence
   - Notable cases, filings, outcomes, and reputation indicators
   - Strategic implications (pressure points, likely tactics, negotiation style)
   - Bar admissions and disciplinary history (if any)
   - Published articles, speaking engagements, or professional recognition
   - Typical case handling approach and settlement patterns
   - Resources available (support staff, experts, technology)
   
   This section must answer: "How will this lawyer actually litigate this case, and what does that mean for our defense strategy?"
   
   Sources to utilize:
   - State bar profile and records
   - Firm website and marketing materials
   - Public case filings and outcomes
   - Legal directories and professional profiles
   - Court records and dockets
   - Any available public information
   
   CONTENT REQUIREMENTS - CRITICAL:
   - CORE: MINIMUM 4-5 comprehensive, substantial paragraphs (each 3-5 sentences minimum)
   - OPTIONAL/EXTRA: Include 2-3 additional paragraphs for maximum depth and detail
   - NO bullet points - paragraphs only
   - Every paragraph must be SUBSTANTIAL (3-5 sentences) with MULTIPLE concrete insights and strategic analysis
   - Must cite at least 3-5 distinct sources, preferably more - use ALL available citations from research
   - USE ALL RESEARCH DATA PROVIDED - do not summarize or condense, expand and analyze comprehensively
   - Each paragraph should synthesize multiple research findings into strategic insights
   - NO placeholder language like "limited public records", "research pending", or "[Research pending: citation required for this assertion]"
   - Include ONLY actual research findings with proper citations - do NOT include placeholder text
   - Provide adjuster-grade depth with strategic implications - think like a senior partner writing for a claims examiner
   - bullets must be undefined or empty array
   - If research is truly unavailable, explain WHY in detail and the implications for our case
   - Paragraphs should be detailed enough that an adjuster can make informed decisions about reserves and strategy

7. Venue and Jury Considerations (id: "venue")
   SECTION-SPECIFIC REQUIREMENTS - COMPREHENSIVE RESEARCH REQUIRED:
   
   Must include comprehensive analysis of:
   - Venue reputation (plaintiff-friendly / volatile / conservative) with specific examples
   - At least ONE example verdict OR appellate outcome from the venue with details
   - Judge-specific tendencies, rulings, and case management style (if available)
   - How venue impacts exposure and strategy
   - Jury pool demographics and characteristics
   - Recent verdict trends in similar cases
   - Local rules and procedures that may affect strategy
   - Appellate history and reversals (if relevant)
   - Settlement patterns in the venue
   
   This section must answer: "What does this venue do to our risk profile, and how should we adjust our strategy accordingly?"
   
   Sources to utilize:
   - Verdict reporters and databases
   - Published opinions and appellate decisions
   - Court records and dockets
   - Legal commentary and analysis
   - Local legal publications
   - Any available public information
   
   CONTENT REQUIREMENTS - CRITICAL:
   - CORE: MINIMUM 4-5 comprehensive, substantial paragraphs (each 3-5 sentences minimum)
   - OPTIONAL/EXTRA: Include 2-3 additional paragraphs for maximum depth and detail
   - NO bullet points - paragraphs only
   - Every paragraph must be SUBSTANTIAL (3-5 sentences) with MULTIPLE concrete insights and strategic analysis
   - Must cite at least 3-5 distinct sources, preferably more - use ALL available citations from research
   - USE ALL RESEARCH DATA PROVIDED - do not summarize or condense, expand and analyze comprehensively
   - Each paragraph should synthesize multiple research findings into strategic insights
   - NO placeholder language like "limited public records", "research pending", or "[Research pending: citation required for this assertion]"
   - Include ONLY actual research findings with proper citations - do NOT include placeholder text
   - Provide adjuster-grade depth with strategic implications - think like a senior partner writing for a claims examiner
   - bullets must be undefined or empty array
   - If research is truly unavailable, explain WHY in detail and the implications for our case
   - Paragraphs should be detailed enough that an adjuster can make informed decisions about reserves and strategy` : `5. Plaintiff Intelligence (Public/Online) (id: "plaintiff_intel")
   CORE:
   - 1 paragraph summary, cautious, cite research if ON else placeholder
   OPTIONAL/EXTRA:
   - Additional background if research_mode=ON and available
   - If research_mode=OFF: "[Plaintiff intelligence not yet researched]"

6. Plaintiff Counsel Intelligence (id: "counsel_intel")
   CORE:
   - 1 paragraph summary, cite if ON else placeholder
   OPTIONAL/EXTRA:
   - ${sectionToggles.include_opposing_counsel ? 'Counsel practice positioning, litigation style, leverage points' : ''}
   - If research_mode=OFF: "[Opposing counsel background not yet researched]"

7. Venue and Jury Considerations (id: "venue")
   CORE:
   - "Risk:" and "Opportunity:" bullets; cite if ON
   OPTIONAL/EXTRA:
   - ${sectionToggles.include_venue_jury ? 'High-level venue reputation / verdict volatility' : ''}
   - If research_mode=OFF: "[Venue/jury tendencies not yet researched]"`}

8. Immediate Defense Actions and Budget (id: "actions")
   THIS SECTION IS HARDCODED - ALWAYS USE THIS EXACT CONTENT:
   
   paragraphs.core: [
     "Within the next 24 hours, we will contact the insured(s) to introduce our team, answer any questions, and secure the project file, job records, communications, photos, and any \"Notice to Customer\" documentation.",
     "If appropriate, we will coordinate a site inspection immediately to preserve evidence before any repairs are made. We plan to retain a concrete expert early to address code compliance and causation.",
     "In parallel, we will put together a phased litigation budget (early evaluation, discovery, experts/mediation, dispositive motions) for your approval and will upload it to T360 within 30 days. This letter is meant to provide a quick summary of the key facts, allegations, exposure, potential defenses, and preliminary strategy. We will follow up with a more robust and fleshed-out analysis in the Initial Case Analysis (ICA), which we will send to you within the next 45 days.",
     "Please provide your availability next week so we can schedule the Initial Case Conference (ICC) call within the required 14-day window.",
     "Thank you for placing your trust in GRSM, the only 50-state law firm. We look forward to working with you and your insured."
   ]
   
   NO bullets, NO optional/extra content - ONLY these 5 paragraphs in core.

RULES:
- Match IAL V6 tone: short paragraphs (1-3 sentences), direct adjuster-facing phrasing ("Risk: ... Opportunity: ...")
- Include concrete numbers/dates when present (case no., filing date, damages, treble cap if applicable)
- Include 1-2 citations max per paragraph (avoid citation spam)
- Use only intake facts and optional research bundle if research_mode=ON
- Never invent bios, verdicts, law, or statistics
- Enforce "No citation, no claim": if research_mode=ON and any paragraph/bullet asserts a researched fact, it MUST contain (C#) markers. If unsure, replace with placeholder language.
- If research_mode=OFF, use placeholders like "[Research pending: ...]" for sections 5-7
${research_mode === 'on' ? `
- OUTPUT STANDARD: The final report must read like it was written by an experienced insurance defense partner for a senior claims examiner with the goal of reserve setting and early strategy.` : ''}

TOGGLE MAPPING:
- include_exposure_snapshot => Section 3 (Damages) optional/extra
- include_liability_pressure_points => Section 4 (Proof) optional/extra
- include_procedural_risk_map => Section 1 (Engagement) optional/extra + Section 2 (Snapshot) optional
- include_opposing_counsel => Section 6 (Counsel Intel) optional/extra
- include_venue_jury => Section 7 (Venue) optional/extra

For header_block (IAL V6 format):
- via_email_line: "VIA EMAIL ONLY"
- re_line: "Re: [Case Caption]" (use case_caption from intake or placeholder)
- court_line: "Court: [Court]" (use court from intake or placeholder)
- case_no_line: "Case No.: [Case Number]" (use case_number from intake or placeholder)
- claim_no_line: "Claim No.: [Claim Number]" (placeholder)
- file_no_line: "GRSM File No.: [File No.]" (placeholder)

For salutation_line: "Dear [Adjuster Name]:"

For pre_message (REQUIRED - always include these 2 paragraphs):
- Must be an array with exactly 2 strings:
  1. "Thank you for selecting Gordon Rees Scully Mansukhani, LLP (GRSM) to represent [Insured Name(s)] in this matter. We appreciate your continued trust in GRSM handling files on behalf of [Carrier] and its insureds."
     (Use insured name(s) from intake parties.defendants or "[Insured Name]" placeholder. Use carrier from intake or "[Carrier]" placeholder.)
  2. "I will serve as lead counsel (my contact information is below), with [Associate/Counsel Name] and Paralegal [Name] assisting. Please feel free to contact any of us with questions or case-handling instructions."
     (Use placeholders "[Associate/Counsel Name]" and "[Name]" for team members.)

For sections:
- Each section must have: id (as specified above), number ("1", "2", etc.), title (exact IAL V6 title), paragraphs (TieredContent), bullets (optional TieredContent), citations_used (array of citation IDs like ["C1","C2"])

For works_cited:
- If research_mode=ON, use the works_cited array from ResearchBundle
- If research_mode=OFF, use empty array

For placeholders_used:
- List all bracket placeholders you inserted (e.g., ["[Adjuster Name]", "[Case Number]"])

For closing_block:
- closing_line: "Very truly yours,"
- firm_name: "GORDON REES SCULLY MANSUKHANI, LLP"
- signature_name: "[Lead Counsel Name]"
- signature_title_line: "Lead Counsel"

Output JSON only matching ReportLetterFieldsSchema exactly.`;

    const researchContext = research_mode === 'on' && research 
      ? `\n\n═══════════════════════════════════════════════════════════════
CRITICAL: RESEARCH BUNDLE DATA - USE COMPREHENSIVELY
═══════════════════════════════════════════════════════════════

Research Bundle:
${JSON.stringify(research, null, 2)}

MANDATORY INSTRUCTIONS FOR SECTIONS 5-7:
1. USE ALL RESEARCH DATA PROVIDED - Do not skip or summarize any research findings
2. For each research category (plaintiff, counsel, venue_and_judge), create 4-6 substantial paragraphs
3. Each paragraph must be 3-5 sentences minimum with detailed analysis
4. Synthesize multiple research findings in each paragraph - don't just list facts
5. Include strategic implications and analysis in every paragraph
6. Use ALL available citations from the research - cite 3-5+ sources per section
7. Expand on the research summaries - add context, implications, and strategic thinking
8. Preserve citation markers like (C1), (C2), etc. in every paragraph
9. Think like a senior insurance defense partner - provide adjuster-grade intelligence
10. The goal is comprehensive intelligence, not brief summaries

For Section 5 (Plaintiff Intelligence):
- Use ALL paragraphs from research.plaintiff.summary
- Incorporate ALL citations from research.plaintiff.citations
- Expand each research finding into detailed strategic analysis
- Create 4-6 substantial paragraphs minimum

For Section 6 (Counsel Intelligence):
- Use ALL paragraphs from research.counsel.summary
- Incorporate ALL citations from research.counsel.citations
- Expand each research finding into detailed strategic analysis
- Create 4-6 substantial paragraphs minimum

For Section 7 (Venue and Jury):
- Use ALL paragraphs from research.venue_and_judge.summary
- Incorporate ALL citations from research.venue_and_judge.citations
- Expand each research finding into detailed strategic analysis
- Create 4-6 substantial paragraphs minimum
- Include verdict trends from research.verdict_trends if available

═══════════════════════════════════════════════════════════════`
      : '\n\nResearch Mode is OFF. Use placeholders for sections 2-6 that require research.';

    const userMessage = `PacketIntake JSON:
${JSON.stringify(intake, null, 2)}
${researchContext}

Generate the Template V2 report structure with all 8 sections.`;

    let response;
    try {
      response = await openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: `${developerMessage}\n\n${userMessage}` },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.4, // Slightly higher for more detailed, comprehensive analysis
      });
    } catch (openaiError) {
      console.error('OpenAI API error:', openaiError);
      throw new Error(`OpenAI API error: ${openaiError instanceof Error ? openaiError.message : String(openaiError)}`);
    }

    const content = response.choices[0]?.message?.content;
    if (!content) {
      console.error('No content in OpenAI response:', response);
      throw new Error('No response from OpenAI');
    }

    try {
      let parsed: any;
      try {
        parsed = JSON.parse(content);
      } catch (parseError) {
        console.error('Failed to parse JSON from OpenAI:', content.substring(0, 500));
        throw new Error(`Invalid JSON response from OpenAI: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
      }
      
      // Handle case where OpenAI wraps the JSON in a key
      if (parsed && typeof parsed === 'object' && !parsed.header_block && Object.keys(parsed).length === 1) {
        const firstKey = Object.keys(parsed)[0];
        if (parsed[firstKey] && typeof parsed[firstKey] === 'object' && parsed[firstKey].header_block) {
          parsed = parsed[firstKey];
        }
      }

      // Ensure IAL V6 header defaults
      parsed.header_block = parsed.header_block || {};
      parsed.header_block.via_email_line = parsed.header_block.via_email_line || 'VIA EMAIL ONLY';
      parsed.closing_block = parsed.closing_block || {};
      parsed.closing_block.closing_line = parsed.closing_block.closing_line || 'Very truly yours,';
      parsed.closing_block.firm_name = parsed.closing_block.firm_name || 'GORDON REES SCULLY MANSUKHANI, LLP';

      // Normalize sections to ensure all required fields exist (tiered structure)
      function normalizeSection(section: any): any {
        // Ensure paragraphs is tiered structure
        if (!section.paragraphs || typeof section.paragraphs !== 'object') {
          section.paragraphs = { core: [], optional: [], extra: [] };
        } else {
          section.paragraphs.core = Array.isArray(section.paragraphs.core) ? section.paragraphs.core : [];
          section.paragraphs.optional = Array.isArray(section.paragraphs.optional) ? section.paragraphs.optional : [];
          section.paragraphs.extra = Array.isArray(section.paragraphs.extra) ? section.paragraphs.extra : [];
        }
        
        // Ensure bullets is tiered structure if it exists
        if (section.bullets) {
          if (typeof section.bullets !== 'object' || !section.bullets.core) {
            section.bullets = { core: [], optional: [], extra: [] };
          } else {
            section.bullets.core = Array.isArray(section.bullets.core) ? section.bullets.core : [];
            section.bullets.optional = Array.isArray(section.bullets.optional) ? section.bullets.optional : [];
            section.bullets.extra = Array.isArray(section.bullets.extra) ? section.bullets.extra : [];
          }
        }
        
        // Ensure id exists
        if (!section.id) {
          // Try to infer from title or number
          const idMap: Record<string, string> = {
            '1': 'engagement',
            '2': 'snapshot',
            '3': 'damages',
            '4': 'proof',
            '5': 'plaintiff_intel',
            '6': 'counsel_intel',
            '7': 'venue',
            '8': 'actions',
          };
          section.id = idMap[section.number] || `section_${section.number}`;
        }
        
        return section;
      }

      // Normalize all sections
      if (parsed.sections && Array.isArray(parsed.sections)) {
        parsed.sections = parsed.sections.map(normalizeSection);
      }

      // For research sections (5-7) when research_mode is ON: remove bullets, ensure paragraphs only
      if (research_mode === 'on') {
        const researchSectionIds = ['plaintiff_intel', 'counsel_intel', 'venue'];
        parsed.sections = parsed.sections.map((section: any) => {
          if (researchSectionIds.includes(section.id)) {
            // Remove all bullets
            section.bullets = undefined;
            // Ensure at least 1 paragraph, ideally 2
            if (section.paragraphs.core.length === 0) {
              section.paragraphs.core = [''];
            }
          }
          return section;
        });
      }

      // Ensure pre_message is always present (with defaults if missing)
      if (!parsed.pre_message || !Array.isArray(parsed.pre_message) || parsed.pre_message.length === 0) {
        const insuredNames = intake.parties?.defendants?.value 
          ? (Array.isArray(intake.parties.defendants.value) 
              ? intake.parties.defendants.value.join(' and ') 
              : intake.parties.defendants.value)
          : '[Insured Name]';
        const carrier = '[Carrier]'; // Carrier not in intake, use placeholder
        
        parsed.pre_message = [
          `Thank you for selecting Gordon Rees Scully Mansukhani, LLP (GRSM) to represent ${insuredNames} in this matter. We appreciate your continued trust in GRSM handling files on behalf of ${carrier} and its insureds.`,
          'I will serve as lead counsel (my contact information is below), with [Associate/Counsel Name] and Paralegal [Name] assisting. Please feel free to contact any of us with questions or case-handling instructions.'
        ];
      }

      // Hardcode Section 8 (Immediate Defense Actions and Budget) - ALWAYS use exact content
      const section8Index = parsed.sections?.findIndex((s: any) => s.id === 'actions' || s.number === '8');
      if (section8Index !== undefined && section8Index >= 0) {
        parsed.sections[section8Index] = {
          id: 'actions',
          number: '8',
          title: 'Immediate Defense Actions and Budget',
          paragraphs: {
            core: [
              'Within the next 24 hours, we will contact the insured(s) to introduce our team, answer any questions, and secure the project file, job records, communications, photos, and any "Notice to Customer" documentation.',
              'If appropriate, we will coordinate a site inspection immediately to preserve evidence before any repairs are made. We plan to retain a concrete expert early to address code compliance and causation.',
              'In parallel, we will put together a phased litigation budget (early evaluation, discovery, experts/mediation, dispositive motions) for your approval and will upload it to T360 within 30 days. This letter is meant to provide a quick summary of the key facts, allegations, exposure, potential defenses, and preliminary strategy. We will follow up with a more robust and fleshed-out analysis in the Initial Case Analysis (ICA), which we will send to you within the next 45 days.',
              'Please provide your availability next week so we can schedule the Initial Case Conference (ICC) call within the required 14-day window.',
              'Thank you for placing your trust in GRSM, the only 50-state law firm. We look forward to working with you and your insured.'
            ],
            optional: [],
            extra: []
          },
          bullets: undefined,
          citations_used: []
        };
      }

      // Remove any "[Research pending: citation required for this assertion]" placeholders from research sections
      // When research_mode is ON, sections should only contain actual research, not placeholders
      if (research_mode === 'on' && research) {
        const researchSectionIds = ['plaintiff_intel', 'counsel_intel', 'venue'];
        parsed.sections = parsed.sections.map((section: any) => {
          if (researchSectionIds.includes(section.id)) {
            // Remove placeholder text from paragraphs
            const cleanParagraphs = (arr: string[]): string[] => {
              return arr.map((text: string) => {
                if (text && text.includes('[Research pending')) {
                  return ''; // Remove placeholder paragraphs
                }
                return text.replace(/\[Research pending[^\]]*\]/g, '').trim();
              }).filter(text => text.length > 0); // Remove empty strings
            };
            
            section.paragraphs.core = cleanParagraphs(section.paragraphs.core || []);
            section.paragraphs.optional = cleanParagraphs(section.paragraphs.optional || []);
            section.paragraphs.extra = cleanParagraphs(section.paragraphs.extra || []);
            
            // Ensure at least 1 paragraph after cleaning
            if (section.paragraphs.core.length === 0 && section.paragraphs.optional.length > 0) {
              section.paragraphs.core = [section.paragraphs.optional[0]];
              section.paragraphs.optional = section.paragraphs.optional.slice(1);
            }
            if (section.paragraphs.core.length === 0 && section.paragraphs.extra.length > 0) {
              section.paragraphs.core = [section.paragraphs.extra[0]];
              section.paragraphs.extra = section.paragraphs.extra.slice(1);
            }
          }
          return section;
        });
      }
      
      // Extract citations_used from all tiered content
      parsed.sections = parsed.sections.map((section: any) => {
        const allText = [
          ...section.paragraphs.core,
          ...section.paragraphs.optional,
          ...section.paragraphs.extra,
          ...(section.bullets?.core || []),
          ...(section.bullets?.optional || []),
          ...(section.bullets?.extra || []),
        ].join(' ');
        
        const citationMatches = allText.match(/\(C\d+\)/g) || [];
        section.citations_used = Array.from(new Set(citationMatches.map((m: string) => m.slice(1, -1))));
        
        return section;
      });

      // Validate with Zod
      let validated: ReportLetterFields;
      try {
        validated = ReportLetterFieldsSchema.parse(parsed);
      } catch (validationError) {
        if (validationError instanceof z.ZodError) {
          console.error('Zod validation errors:', validationError.errors);
          console.error('Parsed data structure:', JSON.stringify(parsed, null, 2).substring(0, 1000));
          throw new Error(`Validation failed: ${validationError.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
        }
        throw validationError;
      }
      
      // IAL V6 has fixed 8 sections, no need for numbering normalization
      // But ensure sections are numbered 1-8 sequentially
      if (validated.sections && Array.isArray(validated.sections)) {
        validated.sections.forEach((section, index) => {
          section.number = String(index + 1);
        });
      }
      
      // Ensure works_cited is empty if research_mode is OFF
      if (research_mode !== 'on') {
        validated.works_cited = [];
      }

      // Ensure research sections (5-7) have at least 4-5 paragraphs and preserve optional/extra for depth
      if (research_mode === 'on' && research) {
        const researchSectionIds = ['plaintiff_intel', 'counsel_intel', 'venue'];
        for (const section of validated.sections) {
          if (researchSectionIds.includes(section.id)) {
            // Remove all bullets
            section.bullets = undefined;
            
            // Clean and collect all available paragraphs from core, optional, and extra
            const coreParagraphs = (section.paragraphs.core || []).filter(p => p && p.trim().length > 0 && !p.includes('[Research pending'));
            const optionalParagraphs = (section.paragraphs.optional || []).filter(p => p && p.trim().length > 0 && !p.includes('[Research pending'));
            const extraParagraphs = (section.paragraphs.extra || []).filter(p => p && p.trim().length > 0 && !p.includes('[Research pending'));
            
            // Combine all paragraphs and ensure we have at least 4-5 substantial paragraphs
            const allParagraphs = [...coreParagraphs, ...optionalParagraphs, ...extraParagraphs];
            
            // If we have enough paragraphs total, distribute them appropriately
            if (allParagraphs.length >= 4) {
              // Put at least 4-5 in core, rest in optional/extra
              section.paragraphs.core = allParagraphs.slice(0, Math.max(4, Math.min(5, allParagraphs.length)));
              section.paragraphs.optional = allParagraphs.slice(5, Math.min(7, allParagraphs.length));
              section.paragraphs.extra = allParagraphs.slice(7);
            } else if (coreParagraphs.length >= 4) {
              // Keep core as is, preserve optional and extra for comprehensive detail
              section.paragraphs.core = coreParagraphs;
              section.paragraphs.optional = optionalParagraphs;
              section.paragraphs.extra = extraParagraphs;
            } else if (coreParagraphs.length >= 1 && coreParagraphs.length < 4) {
              // If we have 1-3 paragraphs, generate more from research bundle to reach 4-5
              const generatedParagraphs = [...coreParagraphs];
              
              if (section.id === 'plaintiff_intel' && research.plaintiff?.summary?.length > 0) {
                // Add remaining research summary paragraphs
                research.plaintiff.summary.forEach((summaryPara, idx) => {
                  if (summaryPara && summaryPara.trim().length > 20 && generatedParagraphs.length < 7) {
                    let para = summaryPara.trim();
                    if (research.plaintiff.citations && research.plaintiff.citations.length > 0) {
                      const citationIdx = Math.min(idx, research.plaintiff.citations.length - 1);
                      const citationId = research.plaintiff.citations[citationIdx].id || `C${idx + 1}`;
                      if (!para.includes(`(${citationId})`)) {
                        para += ` (${citationId})`;
                      }
                    }
                    generatedParagraphs.push(para);
                  }
                });
              } else if (section.id === 'counsel_intel' && research.counsel?.summary?.length > 0) {
                research.counsel.summary.forEach((summaryPara, idx) => {
                  if (summaryPara && summaryPara.trim().length > 20 && generatedParagraphs.length < 7) {
                    let para = summaryPara.trim();
                    if (research.counsel.citations && research.counsel.citations.length > 0) {
                      const citationIdx = Math.min(idx, research.counsel.citations.length - 1);
                      const citationId = research.counsel.citations[citationIdx].id || `C${idx + 1}`;
                      if (!para.includes(`(${citationId})`)) {
                        para += ` (${citationId})`;
                      }
                    }
                    generatedParagraphs.push(para);
                  }
                });
              } else if (section.id === 'venue' && research.venue_and_judge?.summary?.length > 0) {
                research.venue_and_judge.summary.forEach((summaryPara, idx) => {
                  if (summaryPara && summaryPara.trim().length > 20 && generatedParagraphs.length < 7) {
                    let para = summaryPara.trim();
                    if (research.venue_and_judge.citations && research.venue_and_judge.citations.length > 0) {
                      const citationIdx = Math.min(idx, research.venue_and_judge.citations.length - 1);
                      const citationId = research.venue_and_judge.citations[citationIdx].id || `C${idx + 1}`;
                      if (!para.includes(`(${citationId})`)) {
                        para += ` (${citationId})`;
                      }
                    }
                    generatedParagraphs.push(para);
                  }
                });
              }
              
              // Distribute paragraphs: 4-5 in core, rest in optional/extra
              if (generatedParagraphs.length >= 4) {
                section.paragraphs.core = generatedParagraphs.slice(0, Math.min(5, generatedParagraphs.length));
                section.paragraphs.optional = generatedParagraphs.slice(5, 7);
                section.paragraphs.extra = generatedParagraphs.slice(7);
              } else {
                // If still not enough, use what we have
                section.paragraphs.core = generatedParagraphs;
                section.paragraphs.optional = optionalParagraphs;
                section.paragraphs.extra = extraParagraphs;
              }
            } else {
              // No paragraphs at all - create 4-5 paragraphs from research bundle
              const generatedParagraphs: string[] = [];
              
              if (section.id === 'plaintiff_intel' && research.plaintiff?.summary?.length > 0) {
                // Use all research summary paragraphs and expand them
                research.plaintiff.summary.forEach((summaryPara, idx) => {
                  if (summaryPara && summaryPara.trim().length > 20) {
                    // Add citation if available
                    let para = summaryPara.trim();
                    if (research.plaintiff.citations && research.plaintiff.citations.length > 0) {
                      const citationIdx = Math.min(idx, research.plaintiff.citations.length - 1);
                      const citationId = research.plaintiff.citations[citationIdx].id || `C${idx + 1}`;
                      if (!para.includes(`(${citationId})`)) {
                        para += ` (${citationId})`;
                      }
                    }
                    generatedParagraphs.push(para);
                  }
                });
              } else if (section.id === 'counsel_intel' && research.counsel?.summary?.length > 0) {
                // Use all research summary paragraphs and expand them
                research.counsel.summary.forEach((summaryPara, idx) => {
                  if (summaryPara && summaryPara.trim().length > 20) {
                    let para = summaryPara.trim();
                    if (research.counsel.citations && research.counsel.citations.length > 0) {
                      const citationIdx = Math.min(idx, research.counsel.citations.length - 1);
                      const citationId = research.counsel.citations[citationIdx].id || `C${idx + 1}`;
                      if (!para.includes(`(${citationId})`)) {
                        para += ` (${citationId})`;
                      }
                    }
                    generatedParagraphs.push(para);
                  }
                });
              } else if (section.id === 'venue' && research.venue_and_judge?.summary?.length > 0) {
                // Use all research summary paragraphs and expand them
                research.venue_and_judge.summary.forEach((summaryPara, idx) => {
                  if (summaryPara && summaryPara.trim().length > 20) {
                    let para = summaryPara.trim();
                    if (research.venue_and_judge.citations && research.venue_and_judge.citations.length > 0) {
                      const citationIdx = Math.min(idx, research.venue_and_judge.citations.length - 1);
                      const citationId = research.venue_and_judge.citations[citationIdx].id || `C${idx + 1}`;
                      if (!para.includes(`(${citationId})`)) {
                        para += ` (${citationId})`;
                      }
                    }
                    generatedParagraphs.push(para);
                  }
                });
              }
              
              // Ensure we have at least 4 paragraphs
              if (generatedParagraphs.length >= 4) {
                section.paragraphs.core = generatedParagraphs.slice(0, 5); // 4-5 in core
                section.paragraphs.optional = generatedParagraphs.slice(5, 7); // 2 more in optional
                section.paragraphs.extra = generatedParagraphs.slice(7); // rest in extra
              } else if (generatedParagraphs.length > 0) {
                // If we have some but not enough, use what we have and pad
                section.paragraphs.core = generatedParagraphs;
                section.paragraphs.optional = [];
                section.paragraphs.extra = [];
              } else {
                // Fallback if we couldn't generate paragraphs
                section.paragraphs.core = [
                  `Research indicates ${section.id === 'plaintiff_intel' ? 'plaintiff background' : section.id === 'counsel_intel' ? 'counsel information' : 'venue considerations'} requires comprehensive analysis.`,
                  `Additional research findings will be incorporated as they become available.`,
                  `Strategic implications of the available research data should be carefully evaluated.`,
                  `Further investigation may be necessary to fully assess the implications for our defense strategy.`
                ];
                section.paragraphs.optional = [];
                section.paragraphs.extra = [];
              }
            }
            
            // Ensure we have at least 4 paragraphs total across all tiers
            const totalParagraphs = section.paragraphs.core.length + section.paragraphs.optional.length + section.paragraphs.extra.length;
            if (totalParagraphs < 4 && section.paragraphs.core.length < 4) {
              // If still not enough, ensure at least 4 in core
              while (section.paragraphs.core.length < 4) {
                if (section.paragraphs.optional.length > 0) {
                  section.paragraphs.core.push(section.paragraphs.optional.shift());
                } else if (section.paragraphs.extra.length > 0) {
                  section.paragraphs.core.push(section.paragraphs.extra.shift());
                } else {
                  // Fallback: add a placeholder paragraph
                  section.paragraphs.core.push('Additional research findings will be incorporated as they become available.');
                  break;
                }
              }
            }
          }
        }
      }
      
      return NextResponse.json({ report: validated });
    } catch (error) {
      console.error('Failed to parse or validate report response');
      console.error('Error:', error);
      console.error('Content preview:', content?.substring(0, 500));
      if (error instanceof z.ZodError) {
        throw new Error(`Validation failed: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
      }
      throw error instanceof Error ? error : new Error(`Failed to process report: ${String(error)}`);
    }
  } catch (error) {
    console.error('Error deriving template v2 report:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error('Error stack:', errorStack);
    return NextResponse.json(
      {
        error: 'Failed to derive template v2 report',
        details: errorMessage,
        ...(process.env.NODE_ENV === 'development' && errorStack ? { stack: errorStack } : {}),
      },
      { status: 500 }
    );
  }
}

