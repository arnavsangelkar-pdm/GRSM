'use client';

import { useState } from 'react';

interface TextDrawerProps {
  pages: { page: number; text: string }[];
}

export function TextDrawer({ pages }: TextDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-800"
      >
        View extracted text
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-black bg-opacity-50" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-full max-w-2xl bg-white shadow-xl overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-semibold">Extracted Text</h2>
              <button
                onClick={() => setIsOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-6">
              {pages.map((page) => (
                <div key={page.page} className="border-b pb-4">
                  <h3 className="font-semibold text-lg mb-2">Page {page.page}</h3>
                  <pre className="whitespace-pre-wrap text-sm text-gray-700 font-mono">
                    {page.text || '(empty)'}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

