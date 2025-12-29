'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { TextDrawer } from '@/components/TextDrawer';

type PageText = { page: number; text: string };
type PipelineMode = 'email' | 'packet';

export default function UploadPage() {
  const [mode, setMode] = useState<PipelineMode>('email');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [pages, setPages] = useState<PageText[] | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      setError(null);
      setPages(null);
    } else {
      setError('Please select a PDF file');
    }
  };

  const handleParse = async () => {
    if (!file) return;

    setParsing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/parse-pdf', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to parse PDF');
      }

      const data = await response.json();
      setPages(data.pages);
      setFilename(data.filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse PDF');
    } finally {
      setParsing(false);
    }
  };

  const handleContinue = () => {
    if (pages) {
      // Store pages in sessionStorage for next page
      sessionStorage.setItem('parsedPages', JSON.stringify(pages));
      sessionStorage.setItem('filename', filename || 'complaint.pdf');
      sessionStorage.setItem('pipelineMode', mode);
      if (mode === 'packet') {
        router.push('/packet-intake');
      } else {
        router.push('/intake');
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-lg shadow-md p-8">
          <h1 className="text-3xl font-bold mb-2">Complaint to Letter Converter</h1>
          <p className="text-gray-600 mb-8">Upload a complaint PDF to extract information and generate an initial letter</p>

          {/* Mode Toggle */}
          <div className="mb-6 p-4 bg-gray-50 rounded-md">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Select Pipeline Mode
            </label>
            <div className="flex gap-4">
              <button
                onClick={() => {
                  setMode('email');
                  setPages(null);
                  setFile(null);
                }}
                className={`px-6 py-3 rounded-md font-medium transition-colors ${
                  mode === 'email'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                }`}
              >
                VIA EMAIL / First Communication & Initial Case Analysis
              </button>
              <button
                onClick={() => {
                  setMode('packet');
                  setPages(null);
                  setFile(null);
                }}
                className={`px-6 py-3 rounded-md font-medium transition-colors ${
                  mode === 'packet'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                }`}
              >
                Generate from Complaint Packet PDF (with Analysis)
              </button>
            </div>
            <p className="mt-2 text-sm text-gray-600">
              {mode === 'email'
                ? 'Extract intake information and generate an email-style letter'
                : 'Parse packet PDF and generate a letter with analysis section'}
            </p>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Upload PDF {mode === 'packet' ? 'Packet' : 'Complaint'}
              </label>
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
            </div>

            {file && (
              <div className="flex gap-4">
                <button
                  onClick={handleParse}
                  disabled={parsing}
                  className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {parsing ? 'Parsing...' : 'Parse Complaint'}
                </button>
              </div>
            )}

            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                <p className="text-red-800">{error}</p>
              </div>
            )}

            {pages && (
              <div className="mt-6 p-6 bg-gray-50 rounded-md">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-lg font-semibold mb-1">Parsed Successfully</h2>
                    <p className="text-sm text-gray-600">
                      <strong>File:</strong> {filename}
                    </p>
                    <p className="text-sm text-gray-600">
                      <strong>Pages:</strong> {pages.length}
                    </p>
                  </div>
                  <TextDrawer pages={pages} />
                </div>

                <div className="mt-4 p-4 bg-white rounded border">
                  <h3 className="text-sm font-semibold mb-2">Preview (Page 1):</h3>
                  <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono max-h-40 overflow-y-auto">
                    {pages[0]?.text?.substring(0, 500) || '(empty)'}
                    {pages[0]?.text?.length > 500 ? '...' : ''}
                  </pre>
                </div>

                <button
                  onClick={handleContinue}
                  className="mt-4 px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                >
                  Continue {mode === 'packet' ? 'to Packet Review' : 'to Intake Review'} →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

