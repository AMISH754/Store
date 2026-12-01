import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Languages,
  Mic,
  Package,
  ShoppingCart,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  AnimatedCard,
  CountUp,
  EASE_OUT,
  PressableButton,
  Reveal,
  RevealGroup,
  ScrollProgressBar,
  ScrollReveal,
  StaggerContainer,
  StaggerItem,
  TypewriterText,
} from './animations';

interface LandingPageProps {
  onLogin: () => void;
  onGetStarted: () => void;
  onTryDemo: () => void;
  isSupabaseLive: boolean;
  demoLoading?: boolean;
  demoError?: string | null;
}

const DEMO_LOOP_STEPS = [
  {
    status: 'Listening...',
    voiceText: '“10 packet Maggi add karo”',
    replyText: 'Maggi +10 pkt stock me add ho gaya ✓',
    revenue: 12450,
    khata: 8200,
    maggiStock: 22,
  },
  {
    status: 'Listening...',
    voiceText: '“Ramesh ne 500 rupaye udhaar liye”',
    replyText: 'Ramesh ke Khata me ₹500 likh diya ✓',
    revenue: 12450,
    khata: 8700,
    maggiStock: 22,
  },
  {
    status: 'Listening...',
    voiceText: '“2 packet Maggi cash me biki”',
    replyText: '₹28 sale save hui, stock 20 pkt bacha ✓',
    revenue: 12478,
    khata: 8700,
    maggiStock: 20,
  },
];

const FAQ_ITEMS = [
  {
    q: 'Internet na ho to kya hoga?',
    a: 'DukaanMitra ko chalne aur awaaz samajhne ke liye halka internet chahiye, lekin kam network par bhi page jaldi khulta hai aur aap bina mic ke type karke bhi entry kar sakte hain.',
  },
  {
    q: 'Kya mera hisaab aur customer data safe hai?',
    a: 'Bilkul. Aapka data sirf aapko dikhta hai aur har sale ya udhaar ki entry safely save hoti hai taaki hisaab kabhi galti se na mite.',
  },
  {
    q: 'Iske liye kitna paisa lagega?',
    a: 'Shuru karne ke liye bilkul free hai. Aap bina kisi card ya payment ke Demo Workspace kholkar ya apna free dukaan account banakar turant istemal kar sakte hain.',
  },
  {
    q: 'Kya mujhe English aani zaroori hai?',
    a: 'Bilkul nahi! Aap apni roz ki boli — Hindi, Hinglish ya English — me bolkar ya type karke poori dukaan sambhaal sakte hain.',
  },
];

export function LandingPage({
  onLogin,
  onGetStarted,
  onTryDemo,
  isSupabaseLive,
  demoLoading = false,
  demoError = null,
}: LandingPageProps) {
  const reduced = useReducedMotion();
  const [loopIndex, setLoopIndex] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [scrolled, setScrolled] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );

  const howItWorksRef = useRef<HTMLDivElement | null>(null);
  const spotRafRef = useRef<number | null>(null);
  const { scrollY } = useScroll();
  const { scrollYProgress: howProgress } = useScroll({
    target: howItWorksRef,
    offset: ['start 0.85', 'end 0.55'],
  });
  const heroParallaxY = useTransform(scrollY, [0, 500], [0, isDesktop && !reduced ? 36 : 0]);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(latest > 20);
    if (isDesktop && !reduced && latest > 120 && latest - prev > 12) {
      setNavHidden(true);
    } else if (latest < prev - 4 || latest <= 80) {
      setNavHidden(false);
    }
  });

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const handleSpotlightMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType !== 'mouse') return;
    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (spotRafRef.current) cancelAnimationFrame(spotRafRef.current);
    spotRafRef.current = requestAnimationFrame(() => {
      target.style.setProperty('--spot-x', `${x}px`);
      target.style.setProperty('--spot-y', `${y}px`);
    });
  };

  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => {
      setLoopIndex((i) => (i + 1) % DEMO_LOOP_STEPS.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [reduced]);

  const activeStep = DEMO_LOOP_STEPS[loopIndex];

  return (
    <div className="min-h-screen bg-[#FCFBF9] text-[#1A2E33] dark:bg-[#192D31] dark:text-[#DDEFE3]">
      <ScrollProgressBar />
      {/* Top Bar */}
      <motion.header
        initial={reduced ? undefined : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: navHidden ? -76 : 0 }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className={`sticky top-0 z-30 border-b transition-colors duration-200 ${
          scrolled
            ? 'border-[#DCE6E1] bg-white/90 shadow-sm backdrop-blur-sm dark:border-[#35565D] dark:bg-[#192D31]/90'
            : 'border-transparent bg-[#FCFBF9]/80 dark:bg-[#192D31]/80'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
          <a
            href="#top"
            className="flex min-h-[44px] items-center gap-2.5 whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-[#1E3B40] dark:text-[#DDEFE3]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2A484E] text-[#A8D8CD] dark:bg-[#A8D8CD] dark:text-[#1E3B40]">
              <Mic className="h-4 w-4" />
            </span>
            DukaanMitra
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm font-medium text-[#2A484E] md:flex dark:text-[#CDE8DA]"
          >
            <a href="#features" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#377375] dark:hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#377375] dark:hover:text-white">
              How it works
            </a>
            <a href="#faq" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#377375] dark:hover:text-white">
              FAQ
            </a>
            <button
              type="button"
              onClick={onLogin}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#377375] dark:hover:text-white cursor-pointer"
            >
              Login
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <PressableButton
              type="button"
              onClick={onTryDemo}
              disabled={demoLoading}
              className="cta-shimmer min-h-[44px] whitespace-nowrap shrink-0 rounded-lg bg-[#2A484E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#377375] disabled:opacity-60 cursor-pointer dark:bg-[#A8D8CD] dark:text-[#192D31] dark:hover:bg-[#DDEFE3]"
            >
              {demoLoading ? 'Loading...' : 'Try Demo'}
            </PressableButton>
          </div>
        </div>
      </motion.header>

      {/* Hero Split */}
      <section
        id="top"
        className="mx-auto max-w-6xl px-5 pb-14 pt-8 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:pb-16 lg:pt-16"
      >
        <StaggerContainer staggerDelay={0.08} className="lg:col-span-6">
          <StaggerItem>
            <p className="mb-3 text-xs font-bold tracking-wide text-[#2A484E] dark:text-[#A8D8CD]">
              बोलो, दुकान चलाओ · Hindi · Hinglish · English
            </p>
          </StaggerItem>
          <StaggerItem>
            <h1 className="max-w-lg text-3xl font-extrabold leading-[1.14] tracking-tight text-[#1A2E33] sm:text-5xl dark:text-[#DDEFE3]">
              Your shop. Your voice. Your business, simplified.
            </h1>
          </StaggerItem>
          <StaggerItem>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#374F54] dark:text-[#CDE8DA]">
              DukaanMitra kirana dukaan ke liye ek aasaan voice assistant hai. Bolo “10 packet Maggi
              add karo” ya “Ramesh ne 200 wapas diye” — stock, bikri aur udhaar apne aap update ho
              jaata hai.
            </p>
          </StaggerItem>

          {/* Single Primary CTA + Lightweight Text Link */}
          <StaggerItem>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <PressableButton
                type="button"
                onClick={onTryDemo}
                disabled={demoLoading}
                className="inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#2A484E] px-6 py-3 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#377375] disabled:opacity-60 cursor-pointer dark:bg-[#A8D8CD] dark:text-[#192D31]"
              >
                {demoLoading ? 'Demo khul raha hai...' : 'Try Demo (Skip Login)'}
                <ArrowRight className="h-4 w-4" />
              </PressableButton>

              <a
                href="#features"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap shrink-0 px-1 text-sm font-semibold text-[#2A484E] underline-offset-4 hover:underline dark:text-[#A8D8CD]"
              >
                Explore Features
              </a>

              {isSupabaseLive && (
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap shrink-0 px-1 text-sm font-semibold text-[#377375] underline-offset-4 hover:underline cursor-pointer dark:text-[#DDEFE3]"
                >
                  Free Account Banayein
                </button>
              )}
            </div>
            <p className="mt-3 text-xs font-medium text-[#374F54] dark:text-[#A8D8CD]">
              Shuru karne ke liye bilkul free — bina login ya card ke turant try karein.
            </p>
          </StaggerItem>

          {demoError && (
            <div
              role="alert"
              className="mt-4 max-w-xl rounded-lg border border-[#F2C6C2] bg-[#FDECEB] px-4 py-3 text-xs text-[#A62B1E]"
            >
              {demoError}
            </div>
          )}
        </StaggerContainer>

        {/* Right Interactive Voice & Kirana Counter Preview Card */}
        <motion.div
          initial={reduced ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.16, ease: EASE_OUT }}
          style={{ y: heroParallaxY }}
          className="mt-8 lg:col-span-6 lg:mt-0"
        >
          <motion.div
            animate={reduced ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="rounded-2xl border border-[#DCE6E1] bg-white p-5 shadow-sm sm:p-6 dark:border-[#35565D] dark:bg-[#233E44]"
          >
            {/* Shop Header + Simple Kirana Counter SVG */}
            <div className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5">
                <svg
                  viewBox="0 0 36 36"
                  className="h-9 w-9 shrink-0"
                  aria-hidden="true"
                >
                  <rect width="36" height="36" rx="10" fill="#DDEFE3" />
                  <path d="M8 15L10.5 9H25.5L28 15H8Z" fill="#2A484E" />
                  <path d="M10 15H26V27H10V15Z" fill="#377375" />
                  <rect x="14" y="19" width="8" height="8" rx="1" fill="#FCFBF9" />
                </svg>
                <div>
                  <div className="font-bold text-[#1A2E33] dark:text-[#DDEFE3]">
                    Rahul Kirana Store
                  </div>
                  <div className="text-xs font-medium text-[#374F54] dark:text-[#A8D8CD]">
                    Aaj ki dukaan · Live Demo Preview
                  </div>
                </div>
              </div>
              <span className="rounded-full bg-[#DDEFE3] px-2.5 py-1 text-[11px] font-bold text-[#2A484E] dark:bg-[#192D31] dark:text-[#A8D8CD]">
                Voice Active
              </span>
            </div>

            {/* Mic Voice Strip FIRST inside preview so mobile users see voice immediately */}
            <div className="mt-4 rounded-xl bg-[#2A484E] px-4 py-3.5 text-white">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="mic-idle-breathe flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#A8D8CD] text-[#1A2E33]">
                    <Mic className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#A8D8CD]">
                      {activeStep.status}
                    </div>
                    <div className="truncate text-sm font-semibold text-white">
                      <TypewriterText key={activeStep.voiceText} text={activeStep.voiceText} speedMs={24} />
                    </div>
                  </div>
                </div>
                <div className="flex h-6 items-end gap-1 shrink-0" aria-hidden="true">
                  <span className="waveform-bar h-4 w-1 rounded-full bg-[#A8D8CD]" style={{ animationDelay: '0s' }} />
                  <span className="waveform-bar h-6 w-1 rounded-full bg-[#A8D8CD]" style={{ animationDelay: '0.15s' }} />
                  <span className="waveform-bar h-4 w-1 rounded-full bg-[#A8D8CD]" style={{ animationDelay: '0.3s' }} />
                  <span className="waveform-bar h-6 w-1 rounded-full bg-[#A8D8CD]" style={{ animationDelay: '0.45s' }} />
                  <span className="waveform-bar h-3.5 w-1 rounded-full bg-[#A8D8CD]" style={{ animationDelay: '0.2s' }} />
                </div>
              </div>
              <motion.div
                key={activeStep.replyText}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: reduced ? 0 : 0.35, ease: EASE_OUT }}
                className="mt-2.5 flex items-center gap-1.5 border-t border-white/15 pt-2 text-xs font-medium text-[#DDEFE3]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#A8D8CD]" />
                <span>{activeStep.replyText}</span>
              </motion.div>
            </div>

            {/* Unified Font Numbers (tabular-nums, same font family) */}
            <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-xl bg-[#F4F8F5] p-3 sm:p-3.5 dark:bg-[#1D353A]">
                <div className="text-xs font-semibold text-[#2A484E] dark:text-[#CDE8DA]">
                  Revenue
                </div>
                <div className="mt-1 tabular-nums text-base font-extrabold text-[#1A2E33] sm:text-lg dark:text-[#DDEFE3]">
                  <CountUp end={activeStep.revenue} prefix="₹" duration={450} />
                </div>
              </div>
              <div className="rounded-xl bg-[#FDF7EC] p-3 sm:p-3.5 dark:bg-[#2E3828]">
                <div className="text-xs font-semibold text-[#6E4208] dark:text-[#F6D59B]">
                  Khata
                </div>
                <div className="mt-1 tabular-nums text-base font-extrabold text-[#6E4208] sm:text-lg dark:text-[#F6D59B]">
                  <CountUp end={activeStep.khata} prefix="₹" duration={450} />
                </div>
              </div>
              <div className="rounded-xl bg-[#F4F8F5] p-3 sm:p-3.5 dark:bg-[#1D353A]">
                <div className="text-xs font-semibold text-[#2A484E] dark:text-[#CDE8DA]">
                  Maggi Stock
                </div>
                <div className="mt-1 tabular-nums text-base font-extrabold text-[#1A2E33] sm:text-lg dark:text-[#DDEFE3]">
                  <CountUp end={activeStep.maggiStock} suffix=" pkt" duration={450} />
                </div>
              </div>
            </div>

            {/* Clean inline SVG trend illustration */}
            <div className="mt-4 h-20 w-full">
              <svg viewBox="0 0 360 80" className="h-full w-full" aria-hidden="true">
                <defs>
                  <linearGradient id="heroChartFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#377375" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#377375" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <motion.path
                  initial={reduced ? undefined : { opacity: 0 }}
                  animate={reduced ? undefined : { opacity: 1 }}
                  transition={{ duration: 0.4, delay: 0.45, ease: EASE_OUT }}
                  d="M0 64 L55 48 L110 54 L170 30 L235 22 L300 10 L360 28 L360 80 L0 80 Z"
                  fill="url(#heroChartFill)"
                />
                <motion.path
                  initial={reduced ? undefined : { pathLength: 0 }}
                  animate={reduced ? undefined : { pathLength: 1 }}
                  transition={{ duration: 0.75, delay: 0.15, ease: EASE_OUT }}
                  d="M0 64 L55 48 L110 54 L170 30 L235 22 L300 10 L360 28"
                  fill="none"
                  stroke="#2A484E"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* Problem -> Solution */}
      <ScrollReveal>
        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
          <p className="text-xs font-bold text-[#2A484E] dark:text-[#A8D8CD]">
            Problem to Solution
          </p>
          <h2 className="mt-2 max-w-xl text-2xl font-bold tracking-tight text-[#1A2E33] sm:text-3xl dark:text-[#DDEFE3]">
            Dukaan chalane me sabse zyada time hisaab me jaata hai
          </h2>

          <RevealGroup className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                problem: 'Stock haath se ginna padta hai',
                solution: 'Voice se stock add/check, kam stock par alert apne aap',
              },
              {
                problem: 'Udhaar yaad rakhna mushkil',
                solution: 'Digital Khata me har customer ka hisaab saaf aur surakshit',
              },
              {
                problem: 'Hisaab likhne me bahut time',
                solution: 'Bolo aur record ho gaya, copy-register ki zaroorat nahi',
              },
              {
                problem: 'Pata nahi kya bik raha hai',
                solution: 'Simple charts aur insights se turant samajh aata hai',
              },
            ].map((card) => (
              <AnimatedCard
                key={card.problem}
                interactive
                className="group overflow-hidden rounded-xl border border-[#E6ECE9] bg-white shadow-xs dark:border-[#35565D] dark:bg-[#233E44]"
              >
                <div className="bg-[#FCECE6] px-4 py-3.5 transition-opacity duration-200 group-hover:opacity-75 dark:bg-[#3F2A27]">
                  <div className="text-[11px] font-bold text-[#8E3524] dark:text-[#F4B4A4]">
                    Problem
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#3A1F1B] dark:text-[#FBE2DC]">
                    {card.problem}
                  </p>
                </div>
                <div className="bg-[#DDEFE3] px-4 py-4 transition-colors duration-200 group-hover:bg-[#CEEAD7] dark:bg-[#233E44] dark:group-hover:bg-[#294950]">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#2A484E] dark:text-[#A8D8CD]">
                    <span>DukaanMitra</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                  <p className="mt-1 text-sm text-[#1A2E33] dark:text-[#DDEFE3]">{card.solution}</p>
                </div>
              </AnimatedCard>
            ))}
          </RevealGroup>
        </section>
      </ScrollReveal>

      {/* Dark Teal Features Section (Zero Developer Jargon) */}
      <ScrollReveal>
        <section id="features" className="scroll-mt-20 bg-[#2A484E] py-16 text-white">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-xs font-bold text-[#A8D8CD]">Features</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Ek app, poori dukaan
            </h2>

            <RevealGroup className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Mic,
                  title: 'Awaaz se dukaan chalayein',
                  desc: 'Mic dabao aur bolo. Stock, bikri aur udhaar sab ek awaaz me update hota hai.',
                },
                {
                  icon: Package,
                  title: 'Smart inventory',
                  desc: 'Har samaan ki ginti aur keemat ek jagah. Maal khatam hone se pehle turant alert.',
                },
                {
                  icon: BookOpen,
                  title: 'Digital Khata',
                  desc: 'Udhaar aur wapsi ka hisaab kabhi mitta nahi sakta — har customer ka balance hamesha saaf.',
                },
                {
                  icon: ShoppingCart,
                  title: 'Aasaan sales tracking',
                  desc: 'Har bill ki detail, discount aur bikri par stock apne aap ghat jaata hai.',
                },
                {
                  icon: BarChart3,
                  title: 'Business analytics',
                  desc: 'Kaunsa samaan zyada bik raha hai aur kya mangwana hai — asli bikri aur stock ke hisaab se.',
                },
                {
                  icon: Languages,
                  title: 'Apni bhasha me',
                  desc: 'Hindi, Hinglish aur English me bolo ya type karo — bina kisi mushkil ke.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <AnimatedCard
                    key={feat.title}
                    interactive
                    onPointerMove={handleSpotlightMove}
                    className="spotlight-card rounded-xl border border-white/10 bg-[#32545B] p-5"
                  >
                    <span className="animated-card-icon flex h-9 w-9 items-center justify-center rounded-lg bg-[#A8D8CD]/20 text-[#A8D8CD]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-white">{feat.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#DDEFE3]">{feat.desc}</p>
                  </AnimatedCard>
                );
              })}
            </RevealGroup>
          </div>
        </section>
      </ScrollReveal>

      {/* How it works */}
      <ScrollReveal>
        <section id="how-it-works" className="scroll-mt-20 mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <p className="text-xs font-bold text-[#2A484E] dark:text-[#A8D8CD]">How it works</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1A2E33] sm:text-3xl dark:text-[#DDEFE3]">
            Teen simple steps
          </h2>

          <div ref={howItWorksRef} className="relative mt-8 grid gap-5 md:grid-cols-3">
            <motion.div
              aria-hidden="true"
              style={{ scaleX: reduced ? 1 : howProgress, originX: 0 }}
              className="pointer-events-none absolute left-10 right-10 top-10 hidden h-[2px] bg-[#377375] md:block dark:bg-[#A8D8CD]/70"
            />
            {[
              {
                step: '1',
                title: 'Jaise dukaan par bolte ho, waise bolo',
                body: '“Ramesh ne 500 rupaye udhaar liye.” Bas mic dabakar normal boli me bolein.',
              },
              {
                step: '2',
                title: 'DukaanMitra turant samajhta hai',
                body: 'Assistant samajhta hai kya karna hai — agar do naam milte hon to ek chhota sawaal poochta hai.',
              },
              {
                step: '3',
                title: 'Hisaab turant update ho jaata hai',
                body: 'Stock, bikri ya khata aapke account me safely save hota hai aur dashboard par turant dikhta hai.',
              },
            ].map((item, idx) => (
              <motion.div
                key={item.step}
                initial={reduced ? undefined : { opacity: 0, y: 12 }}
                whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.38, delay: idx * 0.12, ease: EASE_OUT }}
                className="relative z-10 rounded-xl border border-[#E6ECE9] bg-white p-6 dark:border-[#35565D] dark:bg-[#233E44]"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#2A484E] text-sm font-bold text-[#A8D8CD]">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-[#1A2E33] dark:text-[#DDEFE3]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#374F54] dark:text-[#CDE8DA]">
                  {item.body}
                </p>
              </motion.div>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* Languages Strip */}
      <ScrollReveal>
        <section id="languages" className="bg-[#DDEFE3] py-14 dark:bg-[#223B40]">
          <div className="mx-auto max-w-5xl px-5 text-center sm:px-6">
            <h2 className="text-2xl font-bold text-[#1A2E33] dark:text-[#DDEFE3]">
              Apni boli me baat karo
            </h2>
            <div className="mt-7 grid gap-4 sm:grid-cols-3">
              {[
                { lang: 'हिन्दी', sample: '“चावल का स्टॉक कितना है?”' },
                { lang: 'Hinglish', sample: '“Aaj ki total sale batao”' },
                { lang: 'English', sample: '“Add 10 packets of Maggi”' },
              ].map((item) => (
                <div
                  key={item.lang}
                  className="rounded-xl border border-[#A8D8CD] bg-white px-5 py-5 dark:border-[#35565D] dark:bg-[#2A484E]"
                >
                  <div className="text-base font-bold text-[#1A2E33] dark:text-[#DDEFE3]">
                    {item.lang}
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-[#2A484E] dark:text-[#CDE8DA]">
                    {item.sample}
                  </p>
                </div>
              ))}
            </div>

            {!reduced && (
              <div className="marquee-wrap mt-6 overflow-hidden rounded-xl border border-[#A8D8CD]/70 bg-white/70 py-2.5 dark:border-[#35565D] dark:bg-[#192D31]/60">
                <div className="marquee-track gap-6 px-3 text-xs font-medium text-[#2A484E] dark:text-[#BCE3D0]">
                  {[
                    '“10 packet Maggi add karo”',
                    '“Ramesh ne 500 rupaye udhaar liye”',
                    '“चावल का स्टॉक कितना बचा है?”',
                    '“Aaj ki total sale batao”',
                    '“Bijli ka bill 1200 rupaye bhara”',
                    '“10 packet Maggi add karo”',
                    '“Ramesh ne 500 rupaye udhaar liye”',
                    '“चावल का स्टॉक कितना बचा है?”',
                    '“Aaj ki total sale batao”',
                    '“Bijli ka bill 1200 rupaye bhara”',
                  ].map((phrase, idx) => (
                    <span key={idx} className="whitespace-nowrap px-2">
                      {phrase}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </ScrollReveal>

      {/* FAQ Section */}
      <ScrollReveal>
        <section id="faq" className="scroll-mt-20 mx-auto max-w-4xl px-5 py-16 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold text-[#2A484E] dark:text-[#A8D8CD]">Aam Sawaal (FAQ)</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1A2E33] sm:text-3xl dark:text-[#DDEFE3]">
              Dukaandaar bhaiyon ke aam sawaal
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Reveal
                  key={item.q}
                  delay={Math.min(idx, 5) * 0.05}
                  className="rounded-xl border border-[#DCE6E1] bg-white dark:border-[#35565D] dark:bg-[#233E44]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${idx}`}
                    className="flex min-h-[48px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm font-bold text-[#1A2E33] cursor-pointer dark:text-[#DDEFE3]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#2A484E] transition-transform duration-200 dark:text-[#A8D8CD] ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-panel-${idx}`}
                        initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: EASE_OUT }}
                        className="overflow-hidden"
                      >
                        <motion.div
                          initial={reduced ? undefined : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.18, delay: reduced ? 0 : 0.1, ease: EASE_OUT }}
                          className="border-t border-[#EEF3F0] px-5 pb-4 pt-3 text-sm leading-relaxed text-[#374F54] dark:border-[#35565D] dark:text-[#CDE8DA]"
                        >
                          {item.a}
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Reveal>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* CTA Banner */}
      <motion.section
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="mx-auto max-w-5xl px-5 pb-16 sm:px-6"
      >
        <div className="rounded-2xl bg-[#2A484E] px-6 py-12 text-center text-white">
          <h2 className="mx-auto max-w-lg text-2xl font-bold sm:text-3xl">
            Aaj hi apni dukaan ko voice-first banao
          </h2>
          <p className="mt-2 text-sm text-[#DDEFE3]">
            Bilkul free shuru karein — aapka data sirf aapko dikhta hai aur har hisaab surakshit rehta hai.
          </p>
          <PressableButton
            type="button"
            onClick={onTryDemo}
            disabled={demoLoading}
            className="cta-shimmer mt-6 min-h-[46px] rounded-lg bg-[#A8D8CD] px-6 py-3 text-sm font-bold text-[#1A2E33] transition-colors duration-150 hover:bg-[#DDEFE3] cursor-pointer"
          >
            {demoLoading ? 'Demo khul raha hai...' : 'Try Demo (Free)'}
          </PressableButton>
        </div>
      </motion.section>

      {/* Footer */}
      <Reveal direction="none" duration={0.35}>
        <footer className="border-t border-[#E6ECE9] py-8 dark:border-[#35565D]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-[#374F54] sm:px-6 dark:text-[#CDE8DA]">
          <div>
            <strong className="text-[#1A2E33] dark:text-[#DDEFE3]">DukaanMitra</strong> · बोलो, दुकान चलाओ
          </div>
          <div className="flex items-center gap-5">
            <a href="#features" className="min-h-[44px] inline-flex items-center hover:text-[#1A2E33] dark:hover:text-white">
              Features
            </a>
            <a href="#faq" className="min-h-[44px] inline-flex items-center hover:text-[#1A2E33] dark:hover:text-white">
              FAQ
            </a>
            <button
              type="button"
              onClick={onLogin}
              className="min-h-[44px] inline-flex items-center hover:text-[#1A2E33] dark:hover:text-white cursor-pointer"
            >
              Login
            </button>
            <span>© 2026 DukaanMitra</span>
          </div>
        </div>
      </footer>
      </Reveal>
    </div>
  );
}
