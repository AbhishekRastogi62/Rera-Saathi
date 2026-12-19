/**
 * Feature: Grounded Public Source Citations List (Stitch Calm Paper Styling)
 *
 * This component renders clickable external web links extracted from Gemini Google
 * Search grounding (`url_citation`) directly beneath Project Trust Reports, Plot Risk
 * Reports, and Talk to Saathi grounded replies so buyers can verify every claim firsthand.
 *
 * Use Cases:
 * 1. Project Verification Transparency: Display official state RERA listings, court news, and buyer reports.
 * 2. Plot Verification Transparency: Display local authority notices and news sources.
 * 3. Voice/Text Saathi Citations: Show compact source links under grounded chat replies.
 */

import { ExternalLink } from 'lucide-react';
import type { GroundedSource } from '../types/rera';

interface SourceLinksListProps {
  sources: GroundedSource[];
  heading: string;
  compact?: boolean;
}

/**
 * Renders a calm list of grounded public web source links styled in Stitch soft-panel pills.
 *
 * @param props - Deduplicated GroundedSource items, localized heading, and compact density toggle.
 * @returns Source links list or null when no sources are present.
 */
export function SourceLinksList({ sources, heading, compact = false }: SourceLinksListProps) {
  if (!sources || sources.length === 0) {
    return null;
  }

  return (
    <div className={compact ? 'mt-3.5 pt-2.5 border-t border-[#DDDAD0]/60' : 'mt-6'}>
      <h3 className="saathi-label">{heading}</h3>
      <ul className={`mt-2.5 flex flex-wrap gap-2 ${compact ? '' : 'flex-col sm:flex-row'}`}>
        {sources.map((source) => {
          let hostname = source.url;
          try {
            hostname = new URL(source.url).hostname.replace(/^www\./, '');
          } catch {
            // keep full url
          }
          return (
            <li key={source.url} className="max-w-full">
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="press-tactile inline-flex min-h-[2.75rem] max-w-full items-center gap-1.5 rounded-2xl bg-[#EAE7DC] px-3.5 py-2 text-[0.8125rem] font-medium text-[#3E4A3D] hover:bg-[#E9F5DA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
              >
                <span className="saathi-wrap-anywhere min-w-0">
                  {source.title || hostname}
                </span>
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0 opacity-75"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
