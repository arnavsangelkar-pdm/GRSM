interface SourcePageBadgeProps {
  pages: number[];
}

export function SourcePageBadge({ pages }: SourcePageBadgeProps) {
  if (pages.length === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-200 text-gray-600">
        No source
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
      {pages.map(p => `p${p}`).join(', ')}
    </span>
  );
}

