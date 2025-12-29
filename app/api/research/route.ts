import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { PacketIntake } from '@/lib/packetTypes';
import { ResearchBundle, Citation } from '@/lib/researchTypes';
import { ResearchBundleSchema } from '@/lib/researchSchemas';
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
    const { intake, research_mode } = body;

    if (!intake) {
      return NextResponse.json({ error: 'No intake provided' }, { status: 400 });
    }

    if (research_mode !== 'on') {
      // Return empty research bundle when research is off
      const emptyBundle: ResearchBundle = {
        counsel: { summary: [], citations: [] },
        plaintiff: { summary: [], citations: [] },
        venue_and_judge: { summary: [], citations: [] },
        legal_authorities: { summary: [], citations: [] },
        verdict_trends: { summary: [], citations: [] },
        works_cited: [],
      };
      return NextResponse.json({ research: emptyBundle });
    }

    // Derive research plan from intake
    const researchPlan = {
      counsel: intake.counsel?.plaintiff_counsel?.value || intake.counsel?.plaintiff_counsel_firm?.value || null,
      plaintiff: intake.parties?.plaintiff?.value || null,
      venue: intake.header?.venue?.value || intake.header?.court?.value || null,
      judge: intake.header?.judge?.value || null,
      caseNumber: intake.header?.case_number?.value || null,
      causesOfAction: intake.claims?.causes_of_action?.value || [],
      statutesCited: intake.claims?.statutes_cited?.value || [],
    };

    // Construct comprehensive research queries (15-20 max for thorough research)
    const queries: string[] = [];

    // Counsel Research - Expanded queries
    if (researchPlan.counsel) {
      queries.push(`"${researchPlan.counsel}" state bar profile admission`);
      queries.push(`"${researchPlan.counsel}" attorney practice areas expertise`);
      queries.push(`"${researchPlan.counsel}" notable cases verdicts outcomes`);
      queries.push(`"${researchPlan.counsel}" litigation style trial settlement`);
      if (intake.counsel?.plaintiff_counsel_firm?.value) {
        queries.push(`"${intake.counsel.plaintiff_counsel_firm.value}" firm size resources capabilities`);
        queries.push(`"${intake.counsel.plaintiff_counsel_firm.value}" attorney discipline history`);
        queries.push(`"${intake.counsel.plaintiff_counsel_firm.value}" published articles speaking`);
      }
    }

    // Plaintiff Research - Expanded queries
    if (researchPlan.plaintiff) {
      queries.push(`"${researchPlan.plaintiff}" legal cases litigation history`);
      queries.push(`"${researchPlan.plaintiff}" business entity professional background`);
      queries.push(`"${researchPlan.plaintiff}" public records business relationships`);
      queries.push(`"${researchPlan.plaintiff}" prior claims disputes`);
      queries.push(`"${researchPlan.plaintiff}" financial sophistication resources`);
    }

    // Venue and Judge Research - Expanded queries
    if (researchPlan.venue) {
      queries.push(`"${researchPlan.venue}" local rules case management conference procedures`);
      queries.push(`"${researchPlan.venue}" verdict trends similar cases`);
      queries.push(`"${researchPlan.venue}" jury pool demographics characteristics`);
      queries.push(`"${researchPlan.venue}" plaintiff-friendly conservative reputation`);
      if (researchPlan.judge) {
        queries.push(`"${researchPlan.judge}" "${researchPlan.venue}" biography background`);
        queries.push(`"${researchPlan.judge}" "${researchPlan.venue}" rulings case management style`);
        queries.push(`"${researchPlan.judge}" "${researchPlan.venue}" appellate decisions reversals`);
      }
    }

    // Legal Authorities Research - Expanded queries
    if (researchPlan.statutesCited && researchPlan.statutesCited.length > 0) {
      researchPlan.statutesCited.forEach(statute => {
        if (statute.includes('California') || statute.includes('Civ Code') || statute.includes('CCP') || statute.includes('Vehicle Code')) {
          queries.push(`site:leginfo.legislature.ca.gov ${statute}`);
        } else {
          queries.push(`"${statute}" official statute text interpretation`);
        }
        queries.push(`"${statute}" case law interpretation application`);
      });
    }

    // Causes of Action Research - Expanded queries
    if (researchPlan.causesOfAction && researchPlan.causesOfAction.length > 0) {
      researchPlan.causesOfAction.forEach(cause => {
        queries.push(`"${cause}" elements jury instruction`);
        queries.push(`"${cause}" defense strategies case law`);
      });
    }

    // Verdict Trends Research - Additional queries
    if (researchPlan.venue && researchPlan.causesOfAction && researchPlan.causesOfAction.length > 0) {
      researchPlan.causesOfAction.slice(0, 2).forEach(cause => {
        queries.push(`"${researchPlan.venue}" "${cause}" verdict amounts trends`);
      });
    }

    // Limit to 20 queries max for comprehensive research
    const limitedQueries = queries.slice(0, 20);

    // Perform research using OpenAI
    const systemMessage = `You are an experienced legal research assistant specializing in insurance defense intelligence gathering. Your goal is to provide comprehensive, adjuster-grade research that enables strategic decision-making for reserve setting and early case strategy.

CRITICAL REQUIREMENTS:
- Perform DEEP, COMPREHENSIVE research - do not settle for surface-level information
- Each research category must contain MULTIPLE detailed paragraphs (3-5 paragraphs minimum per category)
- Every paragraph must contain MULTIPLE concrete insights and strategic implications, not just facts
- Include strategic analysis: what does this information mean for defense strategy, exposure assessment, and settlement likelihood?
- Use multiple sources per category (aim for 3-5+ citations per category)
- Each summary paragraph must include inline citation markers like (C1), (C2), etc.
- NO placeholder language - only include actual research findings
- If information is truly unavailable, explain WHY and the strategic implications of that absence`;

    const today = new Date().toISOString().split('T')[0];
    const userMessage = `Perform web research for the following queries related to this legal case:

Case Information:
- Plaintiff: ${researchPlan.plaintiff || '[Not provided]'}
- Opposing Counsel: ${researchPlan.counsel || '[Not provided]'}
- Venue: ${researchPlan.venue || '[Not provided]'}
- Judge: ${researchPlan.judge || '[Not provided]'}
- Case Number: ${researchPlan.caseNumber || '[Not provided]'}
- Causes of Action: ${researchPlan.causesOfAction.join(', ') || '[Not provided]'}
- Statutes Cited: ${researchPlan.statutesCited.join(', ') || '[Not provided]'}

Research Queries:
${limitedQueries.map((q, i) => `${i + 1}. ${q}`).join('\n')}

For each research category, provide COMPREHENSIVE analysis with MULTIPLE detailed paragraphs (3-5 paragraphs minimum per category):

1. Counsel Research: 
   - Years in practice, detailed practice focus, areas of expertise
   - Firm size, resources, capabilities, support staff
   - Litigation posture: trial-oriented vs settlement-oriented with specific evidence
   - Notable cases, filings, outcomes, reputation indicators
   - Strategic implications: pressure points, likely tactics, negotiation style
   - Bar admissions, disciplinary history (if any)
   - Published articles, speaking engagements, professional recognition
   - Typical case handling approach and settlement patterns
   Include citation markers (C1), (C2), etc. in every paragraph.

2. Plaintiff Research:
   - Background: profession, sophistication, business ties, education, experience
   - Litigation history (or lack thereof) AND what that suggests about litigation posture
   - Business relationships, partnerships, entity structures
   - Financial sophistication and resources
   - Prior claims or disputes (if any)
   - Social media presence or public profile (if relevant)
   - Leverage implications: credibility, jury appeal, damages posture, settlement likelihood
   Include citation markers in every paragraph.

3. Venue and Judge Research:
   - Venue reputation: plaintiff-friendly / volatile / conservative with specific examples
   - At least ONE example verdict OR appellate outcome from the venue with details
   - Judge-specific tendencies, rulings, case management style (if available)
   - How venue impacts exposure and strategy
   - Jury pool demographics and characteristics
   - Recent verdict trends in similar cases
   - Local rules and procedures that may affect strategy
   - Appellate history and reversals (if relevant)
   - Settlement patterns in the venue
   Include citation markers in every paragraph.

4. Legal Authorities Research:
   - Official statute text and key provisions
   - Case law interpretation and application
   - Elements required for each cause of action
   - Defense strategies and case law supporting defenses
   - Recent developments or changes in the law
   Include citation markers in every paragraph.

5. Verdict Trends Research:
   - Similar cases in the venue with verdict amounts
   - Trends in damages awards for similar causes of action
   - Settlement patterns and typical ranges
   - Factors that influence verdict amounts
   Include citation markers in every paragraph.

For each citation, provide:
- id: "C1", "C2", etc. (sequential)
- title: The title of the source
- url: The URL of the source
- accessed_date: "${today}" (today's date in YYYY-MM-DD format)
- snippet: A relevant snippet from the source

Deduplicate citations by URL. Create a works_cited array with all unique citations.

Output JSON only with this exact structure:
{
  "counsel": {
    "summary": [
      "First comprehensive paragraph with multiple insights and (C1) citation marker",
      "Second detailed paragraph with strategic analysis and (C2) citation marker",
      "Third paragraph with additional findings and (C3) citation marker",
      "Fourth paragraph with implications and (C4) citation marker"
    ],
    "citations": [
      {"id": "C1", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."},
      {"id": "C2", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."},
      {"id": "C3", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."}
    ]
  },
  "plaintiff": {
    "summary": [
      "First comprehensive paragraph with background analysis and (C5) citation marker",
      "Second paragraph with litigation history and implications and (C6) citation marker",
      "Third paragraph with business/financial analysis and (C7) citation marker"
    ],
    "citations": [
      {"id": "C5", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."},
      {"id": "C6", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."}
    ]
  },
  "venue_and_judge": {
    "summary": [
      "First paragraph about venue reputation with specific examples and (C8) citation marker",
      "Second paragraph about judge tendencies and case management with (C9) citation marker",
      "Third paragraph about verdict trends and examples with (C10) citation marker",
      "Fourth paragraph about strategic implications and (C11) citation marker"
    ],
    "citations": [
      {"id": "C8", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."},
      {"id": "C9", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."}
    ]
  },
  "legal_authorities": {
    "summary": [
      "Paragraph about statute text and key provisions with (C12) citation marker",
      "Paragraph about case law interpretation with (C13) citation marker"
    ],
    "citations": [
      {"id": "C12", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."}
    ]
  },
  "verdict_trends": {
    "summary": [
      "Paragraph about similar cases and verdict amounts with (C14) citation marker",
      "Paragraph about trends and settlement patterns with (C15) citation marker"
    ],
    "citations": [
      {"id": "C14", "title": "...", "url": "...", "accessed_date": "${today}", "snippet": "..."}
    ]
  },
  "works_cited": [/* deduplicated list of all citations */]
}

IMPORTANT: Each category should have 3-5 paragraphs minimum. Include as many paragraphs as needed to provide comprehensive, adjuster-grade intelligence.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: systemMessage },
        { role: 'user', content: userMessage },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from OpenAI');
    }

    try {
      let parsed = JSON.parse(content);
      
      // Handle case where OpenAI wraps the JSON in a key
      if (parsed && typeof parsed === 'object' && !parsed.counsel && Object.keys(parsed).length === 1) {
        const firstKey = Object.keys(parsed)[0];
        if (parsed[firstKey] && typeof parsed[firstKey] === 'object' && parsed[firstKey].counsel) {
          parsed = parsed[firstKey];
        }
      }

      // Deduplicate citations by URL
      const allCitations: Citation[] = [];
      const seenUrls = new Set<string>();
      
      ['counsel', 'plaintiff', 'venue_and_judge', 'legal_authorities', 'verdict_trends'].forEach(category => {
        if (parsed[category]?.citations) {
          parsed[category].citations.forEach((cite: Citation) => {
            if (!seenUrls.has(cite.url)) {
              seenUrls.add(cite.url);
              allCitations.push(cite);
            }
          });
        }
      });

      parsed.works_cited = allCitations;

      // Validate with Zod
      const validated = ResearchBundleSchema.parse(parsed);
      return NextResponse.json({ research: validated });
    } catch (error) {
      console.error('Failed to parse or validate research response:', content);
      if (error instanceof z.ZodError) {
        // Return empty bundle on validation error
        const emptyBundle: ResearchBundle = {
          counsel: { summary: [], citations: [] },
          plaintiff: { summary: [], citations: [] },
          venue_and_judge: { summary: [], citations: [] },
          legal_authorities: { summary: [], citations: [] },
          verdict_trends: { summary: [], citations: [] },
          works_cited: [],
        };
        return NextResponse.json({ 
          research: emptyBundle,
          error: `Validation failed: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`
        });
      }
      throw new Error(`Failed to parse JSON response: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error performing research:', error);
    // Return empty bundle on error
    const emptyBundle: ResearchBundle = {
      counsel: { summary: [], citations: [] },
      plaintiff: { summary: [], citations: [] },
      venue_and_judge: { summary: [], citations: [] },
      legal_authorities: { summary: [], citations: [] },
      verdict_trends: { summary: [], citations: [] },
      works_cited: [],
    };
    return NextResponse.json({ 
      research: emptyBundle,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

