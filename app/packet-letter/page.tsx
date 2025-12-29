'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PacketIntake } from '@/lib/packetTypes';
import { ResearchBundle, Citation } from '@/lib/researchTypes';
import { SectionToggles, defaultSectionToggles } from '@/lib/uiTypes';

type FirmDefaults = {
  firm_name: string;
  firm_acronym: string;
  lead_counsel_name: string;
  lead_counsel_contact: string;
  associate_name: string;
  paralegal_name: string;
  letter_date: string;
};

type ResearchMode = 'off' | 'on';

export default function PacketLetterPage() {
  const router = useRouter();
  const [researchMode, setResearchMode] = useState<ResearchMode>('off');
  const [sectionToggles, setSectionToggles] = useState<SectionToggles>(defaultSectionToggles);
  const [letterMarkdown, setLetterMarkdown] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [packetIntake, setPacketIntake] = useState<PacketIntake | null>(null);
  const [researchBundle, setResearchBundle] = useState<ResearchBundle | null>(null);
  const [firmDefaults, setFirmDefaults] = useState<FirmDefaults>({
    firm_name: 'Gordon Rees Scully Mansukhani, LLP',
    firm_acronym: 'GRSM',
    lead_counsel_name: '[Lead Counsel Name]',
    lead_counsel_contact: '[Lead Counsel Contact]',
    associate_name: '[Associate Name]',
    paralegal_name: '[Paralegal Name]',
    letter_date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  });

  useEffect(() => {
    // Load packet intake
    const storedIntake = sessionStorage.getItem('packetIntake');
    if (!storedIntake) {
      router.push('/packet-intake');
      return;
    }
    setPacketIntake(JSON.parse(storedIntake));

    // Load research bundle if exists
    const storedResearch = sessionStorage.getItem('researchBundle');
    if (storedResearch) {
      setResearchBundle(JSON.parse(storedResearch));
    }

    // Load research mode setting
    const storedResearchMode = sessionStorage.getItem('researchMode') as ResearchMode;
    if (storedResearchMode) {
      setResearchMode(storedResearchMode);
    }

    // Load section toggles
    const storedToggles = sessionStorage.getItem('sectionToggles');
    if (storedToggles) {
      setSectionToggles(JSON.parse(storedToggles));
    }

    // Load firm defaults from localStorage (persist across sessions)
    const storedDefaults = localStorage.getItem('firmDefaults');
    if (storedDefaults) {
      const parsedDefaults = JSON.parse(storedDefaults);
      setFirmDefaults(parsedDefaults);
    }

    // Try to load existing report
    const storedLetter = sessionStorage.getItem('packetLetter');
    if (storedLetter) {
      setLetterMarkdown(storedLetter);
    }
  }, [router]);

  const generateTemplateV2Report = async (
    intake: PacketIntake,
    research: ResearchBundle | null,
    researchMode: ResearchMode,
    defaults: FirmDefaults,
    toggles: SectionToggles
  ) => {
    setGenerating(true);
    setError(null);

    try {
      // Step 1: Perform research if research mode is ON and research not already cached
      let researchData = research;
      if (researchMode === 'on' && !researchData) {
        const researchResponse = await fetch('/api/research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ intake, research_mode: 'on' }),
        });

        if (!researchResponse.ok) {
          const data = await researchResponse.json();
          throw new Error(data.error || 'Failed to perform research');
        }

        const researchResult = await researchResponse.json();
        researchData = researchResult.research;
        setResearchBundle(researchData);
        sessionStorage.setItem('researchBundle', JSON.stringify(researchData));
      }

      // Step 2: Derive report with toggles
      const deriveResponse = await fetch('/api/derive-template-v2-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intake,
          research_mode: researchMode,
          research: researchData,
          toggles,
        }),
      });

      if (!deriveResponse.ok) {
        let errorData;
        try {
          errorData = await deriveResponse.json();
        } catch {
          throw new Error(`HTTP ${deriveResponse.status}: ${deriveResponse.statusText}`);
        }
        const errorMsg = errorData.error || 'Failed to derive report';
        const detailsMsg = errorData.details ? `: ${errorData.details}` : '';
        throw new Error(`${errorMsg}${detailsMsg}`);
      }

      const { report } = await deriveResponse.json();

      // Step 3: Render report
      const renderResponse = await fetch('/api/render-template-v2-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report }),
      });

      if (!renderResponse.ok) {
        const data = await renderResponse.json();
        throw new Error(data.error || 'Failed to render report');
      }

      const { report_markdown } = await renderResponse.json();
      setLetterMarkdown(report_markdown);
      sessionStorage.setItem('packetLetter', report_markdown);
    } catch (err) {
      console.error('Error generating report:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate report';
      // Try to extract more details from the error
      let detailedError = errorMessage;
      if (err instanceof Error && err.message.includes('Failed to derive')) {
        // Check if there's a details field in the response
        try {
          const errorData = JSON.parse(err.message);
          if (errorData.details) {
            detailedError = `${errorMessage}: ${errorData.details}`;
          }
        } catch {
          // If parsing fails, use the original message
        }
      }
      setError(detailedError);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerate = async () => {
    if (!packetIntake) {
      const stored = sessionStorage.getItem('packetIntake');
      if (stored) {
        const parsed = JSON.parse(stored);
        setPacketIntake(parsed);
        await generateTemplateV2Report(parsed, researchBundle, researchMode, firmDefaults, sectionToggles);
      } else {
        setError('Missing packet intake. Please go back to packet review.');
      }
      return;
    }
    await generateTemplateV2Report(packetIntake, researchBundle, researchMode, firmDefaults, sectionToggles);
  };

  const handleResearchModeChange = (mode: ResearchMode) => {
    setResearchMode(mode);
    sessionStorage.setItem('researchMode', mode);
    setLetterMarkdown(null); // Clear existing output when research mode changes
  };

  const handleToggleChange = (key: keyof SectionToggles, value: boolean) => {
    const updated = { ...sectionToggles, [key]: value };
    setSectionToggles(updated);
    sessionStorage.setItem('sectionToggles', JSON.stringify(updated));
    setLetterMarkdown(null); // Clear existing output when toggles change
  };

  const handleDownload = async () => {
    if (!letterMarkdown) return;

    try {
      const filename = sessionStorage.getItem('filename')?.replace('.pdf', '_report.docx') || 'report.docx';
      const response = await fetch('/api/export-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          letter_markdown: letterMarkdown, 
          filename,
          is_template_v2: true
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to export DOCX');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download');
    }
  };

  const updateFirmDefault = (key: keyof FirmDefaults, value: string) => {
    const updated = { ...firmDefaults, [key]: value };
    setFirmDefaults(updated);
    localStorage.setItem('firmDefaults', JSON.stringify(updated));
  };

  // Check for uncited statements in report (guardrails)
  const checkUncitedStatements = (markdown: string): boolean => {
    if (researchMode !== 'on') return false;
    
    // Check sections 2-6 for researched assertions without citations
    const lines = markdown.split('\n');
    let inResearchSection = false;
    let sectionNumber = 0;
    
    for (const line of lines) {
      // Detect section numbers
      const sectionMatch = line.match(/^(\d+)\.\s/);
      if (sectionMatch) {
        sectionNumber = parseInt(sectionMatch[1]);
        inResearchSection = sectionNumber >= 2 && sectionNumber <= 6;
      }
      
      if (inResearchSection && line.trim() && !line.match(/\(C\d+\)/) && 
          !line.includes('[Research pending') && !line.match(/^\d+\./) &&
          /(background|history|profile|trend|statistic|typically|generally|often)/i.test(line)) {
        return true; // Found uncited researched statement
      }
    }
    
    return false;
  };

  const hasUncitedStatements = letterMarkdown ? checkUncitedStatements(letterMarkdown) : false;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg shadow-md p-8">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h1 className="text-3xl font-bold mb-2">Generated Report</h1>
                  <p className="text-gray-600">Review the generated Template V2 report</p>
                </div>
                <div className="flex gap-2 items-center flex-wrap">
                  <button
                    onClick={() => router.push('/packet-intake')}
                    className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 whitespace-nowrap"
                  >
                    ← Back to Review
                  </button>
                  <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    {generating ? 'Generating...' : 'Generate'}
                  </button>
                  <button
                    onClick={handleDownload}
                    disabled={!letterMarkdown}
                    className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    Download DOCX
                  </button>
                  <button
                    onClick={() => {}}
                    className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-md hover:bg-purple-700 whitespace-nowrap"
                    title="Schedule appointment and send email with client"
                  >
                    Schedule Appointment
                  </button>
                </div>
              </div>

              {/* Research Mode Toggle */}
              <div className="mb-6 p-4 bg-gray-50 rounded-md">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Research Allowed
                </label>
                <div className="flex gap-4">
                  <button
                    onClick={() => handleResearchModeChange('off')}
                    className={`px-4 py-2 rounded-md font-medium transition-colors ${
                      researchMode === 'off'
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    OFF
                  </button>
                  <button
                    onClick={() => handleResearchModeChange('on')}
                    className={`px-4 py-2 rounded-md font-medium transition-colors ${
                      researchMode === 'on'
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    ON
                  </button>
                </div>
                <p className="mt-2 text-sm text-gray-600">
                  {researchMode === 'on'
                    ? 'Web research will be performed and citations included in sections 2-6'
                    : 'Report will use placeholders for sections requiring research'}
                </p>
              </div>

              {/* Include Sections Toggles */}
              <div className="mb-6 p-4 bg-gray-50 rounded-md">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Include Sections
                </label>
                <div className="space-y-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={sectionToggles.include_exposure_snapshot}
                      onChange={(e) => handleToggleChange('include_exposure_snapshot', e.target.checked)}
                      className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="text-sm text-gray-700">Exposure Snapshot / Reserve Drivers</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={sectionToggles.include_liability_pressure_points}
                      onChange={(e) => handleToggleChange('include_liability_pressure_points', e.target.checked)}
                      className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="text-sm text-gray-700">Early Liability Pressure Points</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={sectionToggles.include_procedural_risk_map}
                      onChange={(e) => handleToggleChange('include_procedural_risk_map', e.target.checked)}
                      className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="text-sm text-gray-700">Procedural & Scheduling Risk Map</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={sectionToggles.include_opposing_counsel}
                      onChange={(e) => handleToggleChange('include_opposing_counsel', e.target.checked)}
                      className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="text-sm text-gray-700">Opposing Counsel Litigation Style & Leverage</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={sectionToggles.include_venue_jury}
                      onChange={(e) => handleToggleChange('include_venue_jury', e.target.checked)}
                      className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="text-sm text-gray-700">Venue / Jury Tendencies (High-Level)</span>
                  </label>
                </div>
              </div>

              {error && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
                  <p className="text-red-800 font-semibold mb-2">Error: {error}</p>
                  <p className="text-red-700 text-sm">
                    Please check the browser console and server logs for more details.
                  </p>
                  <button
                    onClick={() => setError(null)}
                    className="mt-2 px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {hasUncitedStatements && researchMode === 'on' && (
                <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
                  <p className="text-yellow-800 font-semibold">
                    ⚠️ Warning: Some sections may contain uncited statements. Please review.
                  </p>
                </div>
              )}

              {generating && (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
                  <p className="text-blue-800">
                    {researchMode === 'on'
                      ? 'Performing research and generating report...'
                      : 'Generating report...'}
                  </p>
                </div>
              )}

              {letterMarkdown && (
                <div className="border rounded-md p-8 bg-white min-h-[600px]">
                  <div className="font-sans text-sm leading-relaxed">
                    {letterMarkdown.split('\n').map((line, index, array) => {
                      // Handle numbered sections
                      if (line.match(/^\d+\.\s/)) {
                        return (
                          <div key={index} className="font-bold text-lg mb-3 mt-4">
                            {line}
                          </div>
                        );
                      }
                      // Handle empty lines - add spacing
                      if (line.trim() === '') {
                        return <div key={index} className="h-4" />;
                      }
                      // Handle header block (TO:, FROM:, DATE:, etc.)
                      if (line.startsWith('TO:') || line.startsWith('FROM:') || line.startsWith('DATE:') ||
                          line.startsWith('RE:') || line.startsWith('CLAIM NO:') || line.startsWith('COURT:') ||
                          line.startsWith('CASE NO:')) {
                        const isLastHeader = index < array.length - 1 && array[index + 1].trim() === '';
                        return (
                          <div key={index} className={isLastHeader ? 'mb-0' : 'mb-0.5'}>
                            {line}
                          </div>
                        );
                      }
                      // Handle "WORKS CITED" heading
                      if (line.trim() === 'WORKS CITED') {
                        return (
                          <div key={index} className="font-bold text-lg mb-3 mt-6">
                            {line}
                          </div>
                        );
                      }
                      // Handle "Dear" line
                      if (line.startsWith('Dear')) {
                        return (
                          <div key={index} className="mb-3">
                            {line}
                          </div>
                        );
                      }
                      // Handle bullet points
                      if (line.trim().startsWith('- ')) {
                        return (
                          <div key={index} className="ml-4 mb-1">
                            {line}
                          </div>
                        );
                      }
                      // Regular paragraph - add proper spacing
                      const isLastLine = index === array.length - 1;
                      const nextIsEmpty = index < array.length - 1 && array[index + 1].trim() === '';
                      return (
                        <div key={index} className={nextIsEmpty || isLastLine ? 'mb-4' : 'mb-3'}>
                          {line}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {!letterMarkdown && !generating && !error && (
                <div className="p-8 text-center text-gray-500">
                  <p>No report generated yet. Click "Generate" to create it.</p>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Sources Panel (only when Research Mode is ON) */}
            {researchMode === 'on' && researchBundle && researchBundle.works_cited.length > 0 && (
              <div className="bg-white rounded-lg shadow-md p-6 sticky top-4">
                <h2 className="text-xl font-bold mb-4">Sources</h2>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {researchBundle.works_cited.map((citation: Citation) => (
                    <div key={citation.id} className="text-sm border-b pb-2">
                      <div className="font-semibold">{citation.id}: {citation.title}</div>
                      <a
                        href={citation.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline text-xs break-all"
                      >
                        {citation.url}
                      </a>
                      <div className="text-xs text-gray-500 mt-1">
                        Accessed: {citation.accessed_date}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Firm Defaults Panel */}
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-4">
              <h2 className="text-xl font-bold mb-4">Firm Defaults</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Firm Name
                  </label>
                  <input
                    type="text"
                    value={firmDefaults.firm_name}
                    onChange={(e) => updateFirmDefault('firm_name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Firm Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Firm Acronym
                  </label>
                  <input
                    type="text"
                    value={firmDefaults.firm_acronym}
                    onChange={(e) => updateFirmDefault('firm_acronym', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="GRSM"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Lead Counsel Name
                  </label>
                  <input
                    type="text"
                    value={firmDefaults.lead_counsel_name}
                    onChange={(e) => updateFirmDefault('lead_counsel_name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Lead Counsel Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Lead Counsel Contact
                  </label>
                  <textarea
                    value={firmDefaults.lead_counsel_contact}
                    onChange={(e) => updateFirmDefault('lead_counsel_contact', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Phone, Email, etc."
                    rows={3}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Associate Name
                  </label>
                  <input
                    type="text"
                    value={firmDefaults.associate_name}
                    onChange={(e) => updateFirmDefault('associate_name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Associate Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Paralegal Name
                  </label>
                  <input
                    type="text"
                    value={firmDefaults.paralegal_name}
                    onChange={(e) => updateFirmDefault('paralegal_name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Paralegal Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Letter Date
                  </label>
                  <input
                    type="text"
                    value={firmDefaults.letter_date}
                    onChange={(e) => updateFirmDefault('letter_date', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Letter Date"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
