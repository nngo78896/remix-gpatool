/**
 * [FE-24] Purpose: Displays hierarchical navigation and links to parent pages.
 * Related: App.tsx builds breadcrumbs from the URL and catalog data.
 */
import React from 'react';
import { Home } from 'lucide-react';

/**
 * [FE-24-S01] Purpose: Defines the data contract for breadcrumb item.
 * Related: App.tsx builds breadcrumbs from the URL and catalog data.
 * File: src/components/layout/Breadcrumbs.tsx.
 */
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

/**
 * [FE-24-S02] Purpose: Defines the props contract for breadcrumbs.
 * Related: App.tsx builds breadcrumbs from the URL and catalog data.
 * File: src/components/layout/Breadcrumbs.tsx.
 */
interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  onNavigate: (path: string) => void;
}

/**
 * [FE-24-S03] Purpose: Provides the breadcrumbs configuration or data used by this module.
 * Related: App.tsx builds breadcrumbs from the URL and catalog data.
 * File: src/components/layout/Breadcrumbs.tsx.
 */
export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items, onNavigate }) => (
  <nav
    aria-label="Điều hướng đường dẫn"
    className="border-t-2 border-[#DC2626] border-b border-[#E4E4E7] bg-white"
  >
    <ol className="mx-auto flex min-h-12 max-w-[1360px] items-center gap-2 overflow-x-auto px-4 text-sm sm:px-6 lg:px-8">
      {items.map((item, index) => {
        const isCurrent = index === items.length - 1;
        return (
          <li key={`${item.label}-${index}`} className="inline-flex shrink-0 items-center gap-2">
            {index > 0 && <span className="text-[#D4D4D8]">/</span>}
            {item.href && !isCurrent ? (
              <a
                href={item.href}
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate(item.href!);
                }}
                className="inline-flex items-center gap-2 text-[#0A0A0A] hover:text-[#DC2626]"
              >
                {index === 0 && <Home className="h-4 w-4" aria-hidden="true" />}
                <span>{item.label}</span>
              </a>
            ) : (
              <span
                aria-current={isCurrent ? 'page' : undefined}
                className={isCurrent ? 'max-w-[min(60vw,520px)] truncate text-[#52525B]' : ''}
              >
                {index === 0 && <Home className="mr-2 inline h-4 w-4" aria-hidden="true" />}
                {item.label}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);
