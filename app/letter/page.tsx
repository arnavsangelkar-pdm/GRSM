'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Intake, DerivedEmailFields } from '@/lib/types';

type FirmDefaults = {
  lead_counsel_name: string;
  lead_counsel_contact: string;
  associate_name: string;
  paralegal_name: string;
  letter_date: string;
};

export default function LetterPage() {
  const router = useRouter();
  const [emailMarkdown, setEmailMarkdown] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intake, setIntake] = useState<Intake | null>(null);
  const [derived, setDerived] = useState<DerivedEmailFields | null>(null);
  const [firmDefaults, setFirmDefaults] = useState<FirmDefaults>({
    lead_counsel_name: '[Lead Counsel Name]',
    lead_counsel_contact: '[Lead Counsel Contact]',
    associate_name: '[Associate Name]',
    paralegal_name: '[Paralegal Name]',
    letter_date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  });

  useEffect(() => {
    // Load intake from sessionStorage
    const storedIntake = sessionStorage.getItem('intake');
    if (!storedIntake) {
      router.push('/intake');
      return;
    }
    setIntake(JSON.parse(storedIntake));

    // Load derived fields
    const storedDerived = sessionStorage.getItem('derivedEmailFields');
    if (storedDerived) {
      const parsed = JSON.parse(storedDerived);
      setDerived(parsed);
    }

    // Load firm defaults from localStorage (persist across sessions)
    const storedDefaults = localStorage.getItem('firmDefaults');
    if (storedDefaults) {
      const parsed = JSON.parse(storedDefaults);
      setFirmDefaults(parsed);
      
      // Try to load existing email
      const storedEmail = sessionStorage.getItem('email');
      if (storedEmail) {
        setEmailMarkdown(storedEmail);
      } else if (storedDerived) {
        // Auto-generate email if derived fields exist (after defaults are loaded)
        const derivedParsed = JSON.parse(storedDerived);
        generateEmailWithDefaults(derivedParsed, parsed);
      }
    } else {
      // No stored defaults, but still try to load email
      const storedEmail = sessionStorage.getItem('email');
      if (storedEmail) {
        setEmailMarkdown(storedEmail);
      } else if (storedDerived) {
        // Auto-generate email if derived fields exist
        const derivedParsed = JSON.parse(storedDerived);
        generateEmailWithDefaults(derivedParsed, firmDefaults);
      }
    }
  }, [router]);

  const generateEmailWithDefaults = async (derivedFields: DerivedEmailFields, defaults: FirmDefaults) => {
    setGenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          derived: derivedFields,
          firm_defaults: defaults,
          template_id: 'first_comm_initial_case_analysis_v1',
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate email');
      }

      const data = await response.json();
      setEmailMarkdown(data.email_markdown);
      sessionStorage.setItem('email', data.email_markdown);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate email');
    } finally {
      setGenerating(false);
    }
  };

  const generateEmail = async (derivedFields?: DerivedEmailFields) => {
    // Try to get derived fields from state, sessionStorage, or parameter
    let derivedToUse = derivedFields || derived;
    if (!derivedToUse) {
      const storedDerived = sessionStorage.getItem('derivedEmailFields');
      if (storedDerived) {
        derivedToUse = JSON.parse(storedDerived);
        setDerived(derivedToUse);
      }
    }
    
    if (!derivedToUse) {
      setError('Missing derived email fields. Please go back to intake review.');
      return;
    }

    await generateEmailWithDefaults(derivedToUse, firmDefaults);
  };

  const handleDownload = async () => {
    if (!emailMarkdown) return;

    try {
      const filename = sessionStorage.getItem('filename')?.replace('.pdf', '_email.docx') || 'initial_email.docx';
      const response = await fetch('/api/export-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email_markdown: emailMarkdown, filename }),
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
    // Regenerate email if derived fields exist
    if (derived) {
      generateEmailWithDefaults(derived, updated);
    } else {
      // Try to load from sessionStorage
      const storedDerived = sessionStorage.getItem('derivedEmailFields');
      if (storedDerived) {
        const parsed = JSON.parse(storedDerived);
        setDerived(parsed);
        generateEmailWithDefaults(parsed, updated);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg shadow-md p-8">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h1 className="text-3xl font-bold mb-2">Generated Email</h1>
                  <p className="text-gray-600">Review the generated adjuster email</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => router.push('/intake')}
                    className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    ← Back to Review
                  </button>
                  <button
                    onClick={() => generateEmail()}
                    disabled={generating}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {generating ? 'Regenerating...' : 'Regenerate'}
                  </button>
                  <button
                    onClick={handleDownload}
                    disabled={!emailMarkdown}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                  >
                    Download DOCX
                  </button>
                </div>
              </div>

              {error && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
                  <p className="text-red-800">{error}</p>
                </div>
              )}

              {generating && (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
                  <p className="text-blue-800">Generating email...</p>
                </div>
              )}

              {emailMarkdown && (
                <div className="border rounded-md p-8 bg-white min-h-[600px]">
                  <div className="font-sans text-sm leading-relaxed">
                    {emailMarkdown.split('\n').map((line, index, array) => {
                      // Handle "VIA EMAIL" header - make it bold
                      if (line.trim() === 'VIA EMAIL' && index === 0) {
                        return (
                          <div key={index} className="font-bold text-base mb-4">
                            {line}
                          </div>
                        );
                      }
                      // Handle empty lines - add spacing
                      if (line.trim() === '') {
                        return <div key={index} className="h-4" />;
                      }
                      // Handle header block (To, Company, From, etc.) - compact spacing
                      if (line.startsWith('To:') || line.startsWith('Company:') || line.startsWith('From:') || 
                          line.startsWith('Date:') || line.startsWith('Re:') || line.startsWith('Insured:') || 
                          line.startsWith('Claimant:') || line.startsWith('Claim Number:') || line.startsWith('Case No.:')) {
                        const isLastHeader = index < array.length - 1 && array[index + 1].trim() === '';
                        return (
                          <div key={index} className={isLastHeader ? 'mb-0' : 'mb-0.5'}>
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
                      // Handle "Very truly yours,"
                      if (line.trim() === 'Very truly yours,') {
                        return (
                          <div key={index} className="mb-4 mt-6">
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

              {!emailMarkdown && !generating && !error && (
                <div className="p-8 text-center text-gray-500">
                  <p>No email generated yet. Click "Regenerate" to create the email.</p>
                </div>
              )}
            </div>
          </div>

          {/* Firm Defaults Panel */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-4">
              <h2 className="text-xl font-bold mb-4">Firm Defaults</h2>
              <div className="space-y-4">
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
