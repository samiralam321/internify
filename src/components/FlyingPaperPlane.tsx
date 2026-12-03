import React from 'react';

/**
 * Lightweight, GPU-composited origami paper airplane.
 * Separates linear horizontal travel, vertical swooping, and 3D banking onto
 * nested transform-only layers so forward flight never pauses or stutters.
 */
export const FlyingPaperPlane: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1.5 z-10 overflow-hidden py-4 sm:top-2.5"
    >
      <div className="plane-glide-x inline-block will-change-transform">
        <div className="plane-swoop-y inline-block will-change-transform">
          <div className="plane-bank relative flex items-center will-change-transform">
            {/* Subtle aerodynamic slipstream trails behind the tail */}
            <svg
              width="44"
              height="16"
              viewBox="0 0 44 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="-mr-1.5 h-3 w-8 opacity-75 sm:h-3.5 sm:w-10"
            >
              <path
                d="M2 10C12 9 24 7 42 5"
                stroke="url(#plane-trail-a)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeDasharray="5 4"
                className="plane-trail-line"
              />
              <path
                d="M8 14C18 13 28 11 40 9"
                stroke="url(#plane-trail-b)"
                strokeWidth="1.1"
                strokeLinecap="round"
                strokeDasharray="3 5"
                className="plane-trail-line-delayed"
              />
              <defs>
                <linearGradient id="plane-trail-a" x1="2" y1="10" x2="42" y2="5" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFFFFF" stopOpacity="0" />
                  <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.85" />
                </linearGradient>
                <linearGradient id="plane-trail-b" x1="8" y1="14" x2="40" y2="9" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#BFDBFE" stopOpacity="0" />
                  <stop offset="1" stopColor="#DBEAFE" stopOpacity="0.65" />
                </linearGradient>
              </defs>
            </svg>

            {/* Faceted origami paper plane with animated wing-flex */}
            <svg
              width="52"
              height="26"
              viewBox="0 0 64 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-10 drop-shadow-[0_6px_12px_rgba(30,64,175,0.2)] sm:h-6 sm:w-12 sm:drop-shadow-[0_8px_14px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_8px_16px_rgba(96,165,250,0.34)]"
            >
              {/* Far/upper wing with subtle aerodynamic flex */}
              <path
                d="M2 13L62 5L25 19L2 13Z"
                fill="#FFFFFF"
                className="plane-wing-top"
              />
              {/* Inner crease shadow */}
              <path d="M25 19L62 5L33 25L25 19Z" fill="#BFDBFE" />
              {/* Under-tail fin */}
              <path d="M25 19L33 25L26 30L25 19Z" fill="#93C5FD" />
              {/* Near/lower wing with subtle counter-flex */}
              <path
                d="M33 25L62 5L46 28L33 25Z"
                fill="#F0F9FF"
                className="plane-wing-bottom"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
