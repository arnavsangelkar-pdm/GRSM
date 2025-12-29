'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { PacketIntake, LetterFieldsWithAnalysis } from '@/lib/packetTypes';
import { SourcePageBadge } from '@/components/SourcePageBadge';
import { TextDrawer } from '@/components/TextDrawer';

type PageText = { page: number; text: string };
type TabType = 'intake' | 'letterFields';

export default function PacketIntakePage() {
  const router = useRouter();
  const [pages, setPages] = useState<PageText[] | null>(null);
  const [intake, setIntake] = useState<PacketIntake | null>(null);
  const [letterFields, setLetterFields] = useState<LetterFieldsWithAnalysis | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('intake');
  const [extracting, setExtracting] = useState(false);
  const [deriving, setDeriving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const defaultIntake: PacketIntake = {
    header: {
      case_caption: { value: null, source_pages: [] },
      court: { value: null, source_pages: [] },
      venue: { value: null, source_pages: [] },
      case_number: { value: null, source_pages: [] },
      filing_date: { value: null, source_pages: [] },
      judge: { value: null, source_pages: [] },
      department: { value: null, source_pages: [] },
    },
    parties: {
      plaintiff: { value: null, source_pages: [] },
      defendants: { value: [], source_pages: [] },
      defendant_entity_details: {
        named_entity: { value: null, source_pages: [] },
      },
    },
    counsel: {
      plaintiff_counsel: { value: null, source_pages: [] },
      plaintiff_counsel_firm: { value: null, source_pages: [] },
      plaintiff_counsel_email: { value: null, source_pages: [] },
      plaintiff_counsel_phone: { value: null, source_pages: [] },
    },
    claims: {
      causes_of_action: { value: [], source_pages: [] },
      statutes_cited: { value: [], source_pages: [] },
      nature_of_action: { value: null, source_pages: [] },
      incident_date: { value: null, source_pages: [] },
      incident_location: { value: null, source_pages: [] },
    },
    damages: {
      statement_of_damages: {
        general: { value: null, source_pages: [] },
        medical_to_date: { value: null, source_pages: [] },
        loss_of_earnings_to_date: { value: null, source_pages: [] },
        other: { value: null, source_pages: [] },
      },
      prayer_relief_summary: { value: [], source_pages: [] },
    },
    deadlines_and_hearings: {
      responsive_pleading_rule: { value: null, source_pages: [] },
      cmc_date_time: { value: null, source_pages: [] },
      cmc_department: { value: null, source_pages: [] },
    },
    service: {
      service_packet_summary: { value: null, source_pages: [] },
      date_of_service_or_transmittal: { value: null, source_pages: [] },
    },
  };

  const { control, handleSubmit, setValue, watch, reset } = useForm<PacketIntake>({
    defaultValues: defaultIntake,
  });

  const { control: letterControl, handleSubmit: handleLetterSubmit, reset: resetLetter } = useForm<LetterFieldsWithAnalysis>();

  useEffect(() => {
    // Load pages from sessionStorage
    const storedPages = sessionStorage.getItem('parsedPages');
    if (!storedPages) {
      router.push('/');
      return;
    }
    setPages(JSON.parse(storedPages));

    // Try to load existing intake
    const storedIntake = sessionStorage.getItem('packetIntake');
    if (storedIntake) {
      const parsed = JSON.parse(storedIntake);
      setIntake(parsed);
      reset(parsed);
    }

    // Try to load existing letter fields
    const storedLetterFields = sessionStorage.getItem('letterFieldsWithAnalysis');
    if (storedLetterFields) {
      const parsed = JSON.parse(storedLetterFields);
      setLetterFields(parsed);
      resetLetter(parsed);
    }
  }, [router, reset, resetLetter]);

  const handleExtract = async () => {
    if (!pages) return;

    setExtracting(true);
    setError(null);

    try {
      const response = await fetch('/api/extract-packet-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to extract packet intake');
      }

      const extractedIntake = data.intake;
      setIntake(extractedIntake);
      sessionStorage.setItem('packetIntake', JSON.stringify(extractedIntake));
      reset(extractedIntake);

      // Automatically derive letter fields after intake extraction
      await handleDerive(extractedIntake);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract packet intake');
    } finally {
      setExtracting(false);
    }
  };

  const handleDerive = async (intakeData?: PacketIntake) => {
    const intakeToUse = intakeData || intake;
    
    if (!intakeToUse) return;

    setDeriving(true);
    setError(null);

    try {
      const response = await fetch('/api/derive-letter-fields-with-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intake: intakeToUse }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to derive letter fields');
      }

      const derivedFields = data.letterFields;
      setLetterFields(derivedFields);
      sessionStorage.setItem('letterFieldsWithAnalysis', JSON.stringify(derivedFields));
      resetLetter(derivedFields);
      setActiveTab('letterFields');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to derive letter fields');
    } finally {
      setDeriving(false);
    }
  };

  const onIntakeSubmit = async (data: PacketIntake) => {
    // Save updated intake
    sessionStorage.setItem('packetIntake', JSON.stringify(data));
    setIntake(data);
    // Navigate to letter page
    router.push('/packet-letter');
  };

  const onLetterFieldsSubmit = async (data: LetterFieldsWithAnalysis) => {
    // Save updated letter fields
    sessionStorage.setItem('letterFieldsWithAnalysis', JSON.stringify(data));
    setLetterFields(data);
    // Navigate to letter page
    router.push('/packet-letter');
  };

  const currentIntake = watch() || intake || defaultIntake;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-bold mb-2">Packet Review & Edit</h1>
              <p className="text-gray-600">Review and edit extracted packet information</p>
            </div>
            {pages && <TextDrawer pages={pages} />}
          </div>

          {!intake && (
            <div className="mb-6">
              <button
                onClick={handleExtract}
                disabled={extracting || !pages}
                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {extracting ? 'Extracting...' : 'Extract Packet Intake'}
              </button>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-800 font-semibold mb-2">Error: {error}</p>
              <button
                onClick={() => intake ? handleDerive() : handleExtract()}
                className="mt-2 px-4 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          )}

          {intake && (
            <>
              {/* Tabs */}
              <div className="mb-6 border-b border-gray-200">
                <nav className="flex space-x-8">
                  <button
                    onClick={() => setActiveTab('intake')}
                    className={`py-4 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'intake'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    Packet Intake
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('letterFields');
                      // If letterFields is null, try to generate it
                      if (!letterFields && intake) {
                        handleDerive();
                      }
                    }}
                    className={`py-4 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'letterFields'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    Letter Fields (Derived)
                  </button>
                </nav>
              </div>

              {/* Intake Tab - Simplified view for key fields */}
              {activeTab === 'intake' && (
                <form onSubmit={handleSubmit(onIntakeSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Case Number
                          <SourcePageBadge pages={currentIntake.header.case_number?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="header.case_number.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Case number"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Court
                          <SourcePageBadge pages={currentIntake.header.court?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="header.court.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Court name"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Plaintiff
                          <SourcePageBadge pages={currentIntake.parties.plaintiff?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="parties.plaintiff.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Plaintiff name"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Defendants
                          <SourcePageBadge pages={currentIntake.parties.defendants?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="parties.defendants.value"
                        control={control}
                        render={({ field }) => (
                          <textarea
                            {...field}
                            value={field.value?.join(', ') || ''}
                            onChange={(e) => field.onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Defendant names (comma-separated)"
                            rows={2}
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Named Entity
                          <SourcePageBadge pages={currentIntake.parties.defendant_entity_details.named_entity?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="parties.defendant_entity_details.named_entity.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="e.g., Northwest Cascade, Inc. dba Honey Bucket"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          CMC Date/Time
                          <SourcePageBadge pages={currentIntake.deadlines_and_hearings.cmc_date_time?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="deadlines_and_hearings.cmc_date_time.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="e.g., 02/10/2026 3:00 PM"
                          />
                        )}
                      />
                    </div>
                  </div>

                  <div className="flex gap-4 pt-4 border-t">
                    <button
                      type="button"
                      onClick={() => router.push('/')}
                      className="px-6 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                    >
                      ← Back to Upload
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                    >
                      Generate Letter →
                    </button>
                  </div>
                </form>
              )}

              {/* Letter Fields Tab */}
              {activeTab === 'letterFields' && (
                <>
                  {!letterFields ? (
                    <div className="space-y-6">
                      <div className="p-6 bg-yellow-50 border border-yellow-200 rounded-md">
                        <p className="text-yellow-800 mb-4">
                          Letter fields have not been generated yet. Click the button below to generate them.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDerive()}
                          disabled={deriving || !intake}
                          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                        >
                          {deriving ? 'Generating...' : 'Generate Letter Fields'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleLetterSubmit(onLetterFieldsSubmit)} className="space-y-6">
                      <div className="mb-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDerive()}
                          disabled={deriving}
                          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                        >
                          {deriving ? 'Regenerating...' : 'Regenerate Letter Fields'}
                        </button>
                      </div>

                      {/* Email Header */}
                      <div className="border rounded-md p-4">
                        <h3 className="font-semibold mb-3">Email Header</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {Object.entries(letterFields.email_header).map(([key, value]) => (
                            <div key={key}>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                              </label>
                              <Controller
                                name={`email_header.${key}` as any}
                                control={letterControl}
                                render={({ field }) => (
                                  <input
                                    {...field}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                  />
                                )}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Salutation */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Salutation</label>
                        <Controller
                          name="salutation"
                          control={letterControl}
                          render={({ field }) => (
                            <input
                              {...field}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            />
                          )}
                        />
                      </div>

                      {/* Analysis Section */}
                      <div className="border rounded-md p-4">
                        <h3 className="font-semibold mb-3">Analysis Section</h3>
                        <div className="mb-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Heading</label>
                          <Controller
                            name="analysis_section.heading"
                            control={letterControl}
                            render={({ field }) => (
                              <input
                                {...field}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                              />
                            )}
                          />
                        </div>
                        {letterFields.analysis_section.subsections.map((subsection, idx) => (
                          <div key={idx} className="mb-4 border-l-2 border-blue-200 pl-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Subsection Title</label>
                            <Controller
                              name={`analysis_section.subsections.${idx}.title` as any}
                              control={letterControl}
                              render={({ field }) => (
                                <input
                                  {...field}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md mb-2"
                                />
                              )}
                            />
                            <label className="block text-sm font-medium text-gray-700 mb-1">Bullets</label>
                            <Controller
                              name={`analysis_section.subsections.${idx}.bullets` as any}
                              control={letterControl}
                              render={({ field }) => (
                                <textarea
                                  {...field}
                                  value={field.value?.join('\n') || ''}
                                  onChange={(e) => field.onChange(e.target.value.split('\n').filter(Boolean))}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                  rows={4}
                                  placeholder="One bullet per line"
                                />
                              )}
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-4 pt-4 border-t">
                        <button
                          type="button"
                          onClick={() => setActiveTab('intake')}
                          className="px-6 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                        >
                          ← Back to Intake
                        </button>
                        <button
                          type="submit"
                          className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                        >
                          Generate Letter →
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

