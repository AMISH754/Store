import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';

/**
 * Shared easing curve: cubic-bezier(0.22, 1, 0.36, 1) — fast start, smooth settle, zero bounce.
 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/* -------------------------------------------------------------------------- */
/* FadeUp                                                                     */
/* -------------------------------------------------------------------------- */

interface FadeUpProps extends HTMLMotionProps<'div'> {
  delay?: number;
  duration?: number;
  yOffset?: number;
  children: React.ReactNode;
}

export function FadeUp({
  delay = 0,
  duration = 0.35,
  yOffset = 8,
  children,
  className,
  ...rest
}: FadeUpProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration, delay, ease: EASE_OUT }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* StaggerContainer & StaggerItem                                             */
/* -------------------------------------------------------------------------- */

interface StaggerContainerProps extends HTMLMotionProps<'div'> {
  staggerDelay?: number;
  children: React.ReactNode;
}

export function StaggerContainer({
  staggerDelay = 0.08,
  children,
  className,
  ...rest
}: StaggerContainerProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps extends HTMLMotionProps<'div'> {
  yOffset?: number;
  duration?: number;
  children: React.ReactNode;
}

export function StaggerItem({
  yOffset = 8,
  duration = 0.35,
  children,
  className,
  ...rest
}: StaggerItemProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: yOffset },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration, ease: EASE_OUT },
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* ScrollReveal                                                               */
/* -------------------------------------------------------------------------- */

interface ScrollRevealProps extends HTMLMotionProps<'div'> {
  delay?: number;
  duration?: number;
  yOffset?: number;
  children: React.ReactNode;
}

export function ScrollReveal({
  delay = 0,
  duration = 0.4,
  yOffset = 12,
  children,
  className,
  ...rest
}: ScrollRevealProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration, delay, ease: EASE_OUT }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* PageTransition                                                             */
/* -------------------------------------------------------------------------- */

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

export function PageTransition({ children, className }: PageTransitionProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* CountUp                                                                    */
/* -------------------------------------------------------------------------- */

interface CountUpProps {
  end: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  formatter?: (val: number) => string;
  className?: string;
}

export function CountUp({
  end,
  duration = 700,
  prefix = '',
  suffix = '',
  decimals = 0,
  formatter,
  className,
}: CountUpProps) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(reduced ? end : 0);
  const prevEndRef = useRef<number>(reduced ? end : 0);

  useEffect(() => {
    if (reduced) {
      setDisplay(end);
      prevEndRef.current = end;
      return;
    }

    const startVal = prevEndRef.current;
    const diff = end - startVal;
    if (diff === 0) {
      setDisplay(end);
      return;
    }

    let rafId = 0;
    let startTime: number | null = null;

    const step = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + diff * eased;
      setDisplay(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(end);
        prevEndRef.current = end;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [end, duration, reduced]);

  const rounded = decimals > 0 ? Number(display.toFixed(decimals)) : Math.round(display);
  const formatted = formatter
    ? formatter(rounded)
    : `${prefix}${rounded.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;

  return <span className={`tabular-nums ${className ?? ''}`}>{formatted}</span>;
}

/* -------------------------------------------------------------------------- */
/* Skeleton                                                                   */
/* -------------------------------------------------------------------------- */

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = 'h-4 w-full' }: SkeletonProps) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-lg ${className}`} />;
}

/* -------------------------------------------------------------------------- */
/* ModalOverlay & ModalDialog                                                 */
/* -------------------------------------------------------------------------- */

interface ModalOverlayProps {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export function ModalOverlay({ children, onClick, className = '' }: ModalOverlayProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <div
        onClick={onClick}
        className={`fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E33]/50 p-4 backdrop-blur-[1px] ${className}`}
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      onClick={onClick}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E33]/50 p-4 backdrop-blur-[1px] ${className}`}
    >
      {children}
    </motion.div>
  );
}

interface ModalDialogProps {
  children: React.ReactNode;
  className?: string;
}

export function ModalDialog({ children, className = '' }: ModalDialogProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <div onClick={(e) => e.stopPropagation()} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      onClick={(e) => e.stopPropagation()}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* Toast                                                                      */
/* -------------------------------------------------------------------------- */

interface ToastProps {
  message: string | null;
  type?: 'success' | 'error' | 'info';
  onDismiss?: () => void;
}

export function Toast({ message, type = 'success', onDismiss }: ToastProps) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!message || !onDismiss) return;
    const timer = setTimeout(onDismiss, 3000);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  const palette =
    type === 'error'
      ? 'border-red-300 bg-red-600 text-white'
      : type === 'info'
        ? 'border-[#377375] bg-[#2A484E] text-[#DDEFE3]'
        : 'border-[#377375] bg-[#2A484E] text-[#DDEFE3]';

  if (reduced) {
    return (
      <div
        role="status"
        className={`fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg lg:top-auto lg:left-auto lg:right-6 lg:bottom-6 lg:translate-x-0 ${palette}`}
      >
        {message}
      </div>
    );
  }

  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className={`fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg lg:top-auto lg:left-auto lg:right-6 lg:bottom-6 lg:translate-x-0 ${palette}`}
    >
      {message}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* PressableButton                                                            */
/* -------------------------------------------------------------------------- */

interface PressableButtonProps extends HTMLMotionProps<'button'> {
  children: React.ReactNode;
}

export function PressableButton({
  children,
  className,
  disabled,
  ...rest
}: PressableButtonProps) {
  const reduced = useReducedMotion();

  return (
    <motion.button
      whileTap={reduced || disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.15, ease: EASE_OUT }}
      disabled={disabled}
      className={className}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

/* -------------------------------------------------------------------------- */
/* TypewriterText                                                             */
/* -------------------------------------------------------------------------- */

interface TypewriterTextProps {
  text: string;
  speedMs?: number;
  className?: string;
}

export function TypewriterText({ text, speedMs = 14, className }: TypewriterTextProps) {
  const reduced = useReducedMotion();
  const [visibleCount, setVisibleCount] = useState<number>(reduced ? text.length : 0);

  useEffect(() => {
    if (reduced) {
      setVisibleCount(text.length);
      return;
    }

    setVisibleCount(0);
    if (!text) return;

    let index = 0;
    const stepSize = text.length > 140 ? 2 : 1;
    const interval = setInterval(() => {
      index += stepSize;
      if (index >= text.length) {
        setVisibleCount(text.length);
        clearInterval(interval);
      } else {
        setVisibleCount(index);
      }
    }, speedMs);

    return () => clearInterval(interval);
  }, [text, speedMs, reduced]);

  return <span className={className}>{text.slice(0, visibleCount)}</span>;
}
