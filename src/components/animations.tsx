import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  type HTMLMotionProps,
} from 'motion/react';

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
/* Reveal & ScrollReveal                                                      */
/* -------------------------------------------------------------------------- */

interface RevealProps extends HTMLMotionProps<'div'> {
  direction?: 'up' | 'left' | 'right' | 'none';
  delay?: number;
  duration?: number;
  distance?: number;
  once?: boolean;
  children: React.ReactNode;
}

export function Reveal({
  direction = 'up',
  delay = 0,
  duration = 0.45,
  distance = 16,
  once = true,
  children,
  className,
  ...rest
}: RevealProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.14 }}
        className={className}
        {...rest}
      >
        {children}
      </motion.div>
    );
  }

  const offset =
    direction === 'up'
      ? { y: distance, x: 0 }
      : direction === 'left'
        ? { x: distance, y: 0 }
        : direction === 'right'
          ? { x: -distance, y: 0 }
          : { x: 0, y: 0 };

  return (
    <motion.div
      initial={{ opacity: 0, ...offset }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once, amount: 0.2, margin: '0px 0px -60px 0px' }}
      transition={{ duration, delay, ease: EASE_OUT }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface ScrollRevealProps extends HTMLMotionProps<'div'> {
  delay?: number;
  duration?: number;
  yOffset?: number;
  children: React.ReactNode;
}

export function ScrollReveal({
  delay = 0,
  duration = 0.45,
  yOffset = 16,
  children,
  className,
  ...rest
}: ScrollRevealProps) {
  return (
    <Reveal delay={delay} duration={duration} distance={yOffset} className={className} {...rest}>
      {children}
    </Reveal>
  );
}

/* -------------------------------------------------------------------------- */
/* RevealGroup & RevealItem (60ms stagger, capped at first 8 items)           */
/* -------------------------------------------------------------------------- */

interface RevealGroupProps {
  children: React.ReactNode;
  className?: string;
  staggerMs?: number;
}

export function RevealGroup({ children, className, staggerMs = 60 }: RevealGroupProps) {
  const items = React.Children.toArray(children);
  return (
    <div className={className}>
      {items.map((child, idx) => {
        if (!React.isValidElement(child)) return child;
        const delay = Math.min(idx, 7) * (staggerMs / 1000);
        return (
          <RevealItem key={child.key ?? idx} delay={delay}>
            {child}
          </RevealItem>
        );
      })}
    </div>
  );
}

interface RevealItemProps {
  delay?: number;
  children: React.ReactNode;
  className?: string;
}

export function RevealItem({ delay = 0, children, className }: RevealItemProps) {
  return (
    <Reveal direction="up" delay={delay} duration={0.42} distance={16} className={className}>
      {children}
    </Reveal>
  );
}

/* -------------------------------------------------------------------------- */
/* ScrollProgressBar                                                          */
/* -------------------------------------------------------------------------- */

export function ScrollProgressBar() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  if (reduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: 'left' }}
      className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-[#377375] pointer-events-none"
    />
  );
}

/* -------------------------------------------------------------------------- */
/* AnimatedCard                                                               */
/* -------------------------------------------------------------------------- */

interface AnimatedCardProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  interactive?: boolean;
}

export function AnimatedCard({
  children,
  className = '',
  interactive = false,
  ...rest
}: AnimatedCardProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      whileTap={reduced ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.12, ease: EASE_OUT }}
      tabIndex={interactive ? 0 : undefined}
      className={`animated-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#377375] ${className}`}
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
  triggerOnView?: boolean;
}

export function CountUp({
  end,
  duration = 700,
  prefix = '',
  suffix = '',
  decimals = 0,
  formatter,
  className,
  triggerOnView = false,
}: CountUpProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const shouldStart = !triggerOnView || inView;
  const [display, setDisplay] = useState<number>(reduced ? end : 0);
  const prevEndRef = useRef<number>(reduced ? end : 0);

  useEffect(() => {
    if (!shouldStart) return;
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
  }, [end, duration, reduced, shouldStart]);

  const rounded = decimals > 0 ? Number(display.toFixed(decimals)) : Math.round(display);
  const formatted = formatter
    ? formatter(rounded)
    : `${prefix}${rounded.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;

  return (
    <span ref={ref} className={`tabular-nums ${className ?? ''}`}>
      {formatted}
    </span>
  );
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
      animate={{ opacity: 1, scale: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.14, ease: EASE_OUT } }}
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
      exit={{ opacity: 0, y: 8, transition: { duration: 0.15, ease: EASE_OUT } }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className={`fixed top-4 left-1/2 z-50 -translate-x-1/2 overflow-hidden rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg lg:top-auto lg:left-auto lg:right-6 lg:bottom-6 lg:translate-x-0 ${palette}`}
    >
      {message}
      <motion.span
        aria-hidden="true"
        key={message}
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: 3, ease: 'linear' }}
        style={{ transformOrigin: 'left' }}
        className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A8D8CD]/80"
      />
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* DrawCheckmark (reusable pathLength checkmark)                              */
/* -------------------------------------------------------------------------- */

interface DrawCheckmarkProps {
  className?: string;
}

export function DrawCheckmark({ className = 'h-4 w-4' }: DrawCheckmarkProps) {
  const reduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <motion.path
        d="M5 13l4 4L19 7"
        initial={reduced ? undefined : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
      />
    </svg>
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
      whileHover={reduced || disabled ? undefined : { y: -1 }}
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
