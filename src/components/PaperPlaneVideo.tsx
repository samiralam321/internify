import React from 'react';
import { useReducedMotion } from 'motion/react';

interface PaperPlaneVideoProps {
  className?: string;
}

export const PaperPlaneVideo: React.FC<PaperPlaneVideoProps> = ({
  className = '',
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return null;
  }

  return (
    <video
      src="/media/paper-plane-1080-transparent.webm"
      autoPlay
      loop
      muted
      playsInline
      aria-hidden="true"
      tabIndex={-1}
      className={`pointer-events-none select-none object-contain ${className}`}
    />
  );
};
