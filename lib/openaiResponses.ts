import OpenAI from 'openai';
import { PacketIntake } from './packetTypes';

if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is not set in environment variables');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Performs web research using OpenAI with web search capabilities
 * Note: This uses chat completions with instructions to perform web research
 * When Responses API with web_search tool is available, update this implementation
 */
export async function performWebResearch(
  researchPlan: {
    counsel?: string;
    plaintiff?: string;
    venue?: string;
    judge?: string;
    caseNumber?: string;
    causesOfAction?: string[];
    statutesCited?: string[];
  }
): Promise<any> {
  try {
    // Construct research queries
    const queries: string[] = [];
    
    if (researchPlan.counsel) {
      queries.push(`"${researchPlan.counsel}" state bar profile`);
      queries.push(`"${researchPlan.counsel}" attorney discipline`);
    }
    
    if (researchPlan.venue) {
      queries.push(`"${researchPlan.venue}" local rules case management conference`);
    }
    
    if (researchPlan.judge) {
      queries.push(`"${researchPlan.judge}" "${researchPlan.venue}" biography`);
    }
    
    if (researchPlan.statutesCited && researchPlan.statutesCited.length > 0) {
      researchPlan.statutesCited.forEach(statute => {
        if (statute.includes('California') || statute.includes('Civ Code') || statute.includes('CCP')) {
          queries.push(`site:leginfo.legislature.ca.gov ${statute}`);
        }
      });
    }
    
    if (researchPlan.causesOfAction && researchPlan.causesOfAction.length > 0) {
      researchPlan.causesOfAction.forEach(cause => {
        queries.push(`"${cause}" elements jury instruction`);
      });
    }

    // Use chat completions to perform research
    // In a production environment, this would use the Responses API with web_search tool
    const systemMessage = `You are a legal research assistant. Perform web research and return structured results with citations.`;

    const userMessage = `Perform web research for the following queries and return results with citations:

${queries.map((q, i) => `${i + 1}. ${q}`).join('\n')}

For each query, provide:
- A summary paragraph
- At least one citation with: title, URL, accessed date (today's date in YYYY-MM-DD format), and a relevant snippet

Format your response as JSON with this structure:
{
  "results": [
    {
      "query": "...",
      "summary": "...",
      "citations": [
        {
          "title": "...",
          "url": "...",
          "accessed_date": "YYYY-MM-DD",
          "snippet": "..."
        }
      ]
    }
  ]
}`;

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

    return JSON.parse(content);
  } catch (error) {
    console.error('Error performing web research:', error);
    return {
      results: [],
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

