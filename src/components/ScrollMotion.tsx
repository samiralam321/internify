import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { SMOOTH_EASE } from '../utils/motion';

interface ScrollRevealBlockProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
  amount?: number;
}

export const ScrollRevealBlock: React.FC<ScrollRevealBlockProps> = ({
  children,
  className = '',
  delay = 0,
  yOffset = 22,
  amount = 0.12,
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount }}
        transition={{ duration: 0.2, delay }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount }}
      transition={{
        duration: 0.62,
        delay,
        ease: SMOOTH_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface ScrollPerspectiveStageProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Scroll-linked 3D perspective lift + scale settle, inspired by the showcase
 * motion in the reference video.
 */
export const ScrollPerspectiveStage: React.FC<ScrollPerspectiveStageProps> = ({
  children,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 95%', 'center 48%'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.45,
  });

  const rotateX = useTransform(smoothProgress, [0, 1], [6.5, 0]);
  const scale = useTransform(smoothProgress, [0, 1], [0.965, 1]);
  const y = useTransform(smoothProgress, [0, 1], [18, 0]);

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={containerRef}
      style={{ perspective: '1200px' }}
      className={className}
    >
      <motion.div
        style={{
          rotateX,
          scale,
          y,
          transformStyle: 'preserve-3d',
        }}
      >
        {children}
      </motion.div>
    </div>
  );
};

interface AmbientLightingArcProps {
  className?: string;
}

/**
 * Scroll-linked ambient radial lighting arc echoing the luminous rim highlight
 * behind showcase panels in the reference video, tuned for light surfaces.
 */
export const AmbientLightingArc: React.FC<AmbientLightingArcProps> = ({
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 25,
  });

  const scale = useTransform(smoothProgress, [0, 0.5, 1], [0.9, 1.06, 0.96]);
  const opacity = useTransform(smoothProgress, [0, 0.45, 1], [0.45, 0.9, 0.4]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <motion.div
        style={prefersReduced ? undefined : { scale, opacity }}
        className="mx-auto h-40 max-w-3xl rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(97,207,132,0.22)_0%,rgba(255,255,255,0.85)_42%,rgba(247,247,245,0)_74%)] blur-xl"
      />
    </div>
  );
};

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Subtle pointer-reactive radial specular sheen (CSS var driven, zero re-renders).
 */
export const SpotlightSurface: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
}) => {
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      className={`spotlight-card relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="spotlight-sheen pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
};
