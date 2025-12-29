'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { Intake, DerivedEmailFields } from '@/lib/types';
import { SourcePageBadge } from '@/components/SourcePageBadge';
import { TextDrawer } from '@/components/TextDrawer';

type PageText = { page: number; text: string };

type TabType = 'intake' | 'derived';

export default function IntakePage() {
  const router = useRouter();
  const [pages, setPages] = useState<PageText[] | null>(null);
  const [intake, setIntake] = useState<Intake | null>(null);
  const [derived, setDerived] = useState<DerivedEmailFields | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('intake');
  const [extracting, setExtracting] = useState(false);
  const [deriving, setDeriving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawOutput, setRawOutput] = useState<string | null>(null);
  
  const defaultIntake: Intake = {
    case_caption: { value: null, source_pages: [] },
    court: { value: null, source_pages: [] },
    case_number: { value: null, source_pages: [] },
    filing_date: { value: null, source_pages: [] },
    plaintiff: { value: null, source_pages: [] },
    defendants: { value: [], source_pages: [] },
    venue: { value: null, source_pages: [] },
    causes_of_action: { value: [], source_pages: [] },
    statutes_cited: { value: [], source_pages: [] },
    alleged_damages: {
      paid_amount: { value: null, source_pages: [] },
      repair_estimate: { value: null, source_pages: [] },
    },
    parties_addresses: {
      plaintiff_property_address: { value: null, source_pages: [] },
      contractor_business_address: { value: null, source_pages: [] },
    },
  };

  const { control, handleSubmit, setValue, watch, reset } = useForm<Intake>({
    defaultValues: defaultIntake,
  });

  const { control: derivedControl, handleSubmit: handleDerivedSubmit, reset: resetDerived } = useForm<DerivedEmailFields>();

  useEffect(() => {
    // Load pages from sessionStorage
    const storedPages = sessionStorage.getItem('parsedPages');
    if (!storedPages) {
      router.push('/');
      return;
    }
    setPages(JSON.parse(storedPages));

    // Try to load existing intake
    const storedIntake = sessionStorage.getItem('intake');
    if (storedIntake) {
      const parsed = JSON.parse(storedIntake);
      setIntake(parsed);
      reset(parsed);
    }

    // Try to load existing derived fields
    const storedDerived = sessionStorage.getItem('derivedEmailFields');
    if (storedDerived) {
      const parsed = JSON.parse(storedDerived);
      setDerived(parsed);
      resetDerived(parsed);
    }
  }, [router, reset, resetDerived]);

  const handleExtract = async () => {
    if (!pages) return;

    setExtracting(true);
    setError(null);
    setRawOutput(null);

    try {
      const response = await fetch('/api/extract-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages }),
      });

      const data = await response.json();

      if (!response.ok) {
        setRawOutput(JSON.stringify(data, null, 2));
        throw new Error(data.error || 'Failed to extract intake');
      }

      const extractedIntake = data.intake;
      setIntake(extractedIntake);
      sessionStorage.setItem('intake', JSON.stringify(extractedIntake));
      reset(extractedIntake);

      // Automatically derive email fields after intake extraction
      await handleDerive(extractedIntake, pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract intake');
    } finally {
      setExtracting(false);
    }
  };

  const handleDerive = async (intakeData?: Intake, pagesData?: PageText[]) => {
    const intakeToUse = intakeData || intake;
    const pagesToUse = pagesData || pages;
    
    if (!intakeToUse || !pagesToUse) return;

    setDeriving(true);
    setError(null);

    try {
      const response = await fetch('/api/derive-email-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intake: intakeToUse, pages: pagesToUse }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to derive email fields');
      }

      const derivedFields = data.derived;
      setDerived(derivedFields);
      sessionStorage.setItem('derivedEmailFields', JSON.stringify(derivedFields));
      resetDerived(derivedFields);
      setActiveTab('derived');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to derive email fields');
    } finally {
      setDeriving(false);
    }
  };

  const onIntakeSubmit = async (data: Intake) => {
    // Save updated intake
    sessionStorage.setItem('intake', JSON.stringify(data));
    setIntake(data);
    // Navigate to letter page
    router.push('/letter');
  };

  const onDerivedSubmit = async (data: DerivedEmailFields) => {
    // Save updated derived fields
    sessionStorage.setItem('derivedEmailFields', JSON.stringify(data));
    setDerived(data);
    // Navigate to letter page
    router.push('/letter');
  };

  const currentIntake = watch() || intake || defaultIntake;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-bold mb-2">Review & Edit</h1>
              <p className="text-gray-600">Review and edit extracted information</p>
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
                {extracting ? 'Extracting...' : 'Extract Intake Information'}
              </button>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-800 font-semibold mb-2">Error: {error}</p>
              {rawOutput && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-red-600">View raw output</summary>
                  <pre className="mt-2 text-xs bg-red-100 p-4 rounded overflow-auto max-h-60">
                    {rawOutput}
                  </pre>
                </details>
              )}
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
                    Intake (Facts)
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('derived');
                      // If derived is null, try to generate it
                      if (!derived && intake && pages) {
                        handleDerive();
                      }
                    }}
                    className={`py-4 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'derived'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    Email Fields (Derived)
                  </button>
                </nav>
              </div>

              {/* Intake Tab */}
              {activeTab === 'intake' && (
                <form onSubmit={handleSubmit(onIntakeSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Case Caption
                          <SourcePageBadge pages={currentIntake.case_caption?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="case_caption.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Case caption"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Court
                          <SourcePageBadge pages={currentIntake.court?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="court.value"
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
                          Case Number
                          <SourcePageBadge pages={currentIntake.case_number?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="case_number.value"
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
                          Filing Date
                          <SourcePageBadge pages={currentIntake.filing_date?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="filing_date.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Filing date"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Plaintiff
                          <SourcePageBadge pages={currentIntake.plaintiff?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="plaintiff.value"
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
                          <SourcePageBadge pages={currentIntake.defendants?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="defendants.value"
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
                          Venue
                          <SourcePageBadge pages={currentIntake.venue?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="venue.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Venue"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Causes of Action
                          <SourcePageBadge pages={currentIntake.causes_of_action?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="causes_of_action.value"
                        control={control}
                        render={({ field }) => (
                          <textarea
                            {...field}
                            value={field.value?.join(', ') || ''}
                            onChange={(e) => field.onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Causes of action (comma-separated)"
                            rows={3}
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Statutes Cited
                          <SourcePageBadge pages={currentIntake.statutes_cited?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="statutes_cited.value"
                        control={control}
                        render={({ field }) => (
                          <textarea
                            {...field}
                            value={field.value?.join(', ') || ''}
                            onChange={(e) => field.onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Statutes cited (comma-separated)"
                            rows={3}
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Paid Amount
                          <SourcePageBadge pages={currentIntake.alleged_damages?.paid_amount?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="alleged_damages.paid_amount.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Paid amount"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Repair Estimate
                          <SourcePageBadge pages={currentIntake.alleged_damages?.repair_estimate?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="alleged_damages.repair_estimate.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Repair estimate"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Plaintiff Property Address
                          <SourcePageBadge pages={currentIntake.parties_addresses?.plaintiff_property_address?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="parties_addresses.plaintiff_property_address.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Property address"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="flex items-center gap-2">
                          Contractor Business Address
                          <SourcePageBadge pages={currentIntake.parties_addresses?.contractor_business_address?.source_pages || []} />
                        </span>
                      </label>
                      <Controller
                        name="parties_addresses.contractor_business_address.value"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            placeholder="Contractor address"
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
                      Generate Email →
                    </button>
                  </div>
                </form>
              )}

              {/* Derived Fields Tab */}
              {activeTab === 'derived' && (
                <>
                  {!derived ? (
                    <div className="space-y-6">
                      <div className="p-6 bg-yellow-50 border border-yellow-200 rounded-md">
                        <p className="text-yellow-800 mb-4">
                          Derived email fields have not been generated yet. Click the button below to generate them.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDerive()}
                          disabled={deriving || !intake || !pages}
                          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                        >
                          {deriving ? 'Generating...' : 'Generate Derived Fields'}
                        </button>
                      </div>
                      <div className="flex gap-4 pt-4 border-t">
                        <button
                          type="button"
                          onClick={() => setActiveTab('intake')}
                          className="px-6 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                        >
                          ← Back to Intake
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleDerivedSubmit(onDerivedSubmit)} className="space-y-6">
                      <div className="mb-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDerive()}
                          disabled={deriving}
                          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                        >
                          {deriving ? 'Regenerating...' : 'Regenerate Derived'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {Object.keys(derived).map((key) => (
                          <div key={key}>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                            </label>
                            <Controller
                              name={key as keyof DerivedEmailFields}
                              control={derivedControl}
                              render={({ field }) => (
                                <input
                                  {...field}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                  placeholder={key}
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
                          Generate Email →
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
