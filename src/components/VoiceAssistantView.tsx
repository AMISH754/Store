import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { MultiModelPoolStatus, PreferredLanguage, Shop, VoiceCommandRecord } from '../types/dukaan';
import { api, generateIdempotencyKey } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { EASE_OUT, ModalDialog, ModalOverlay, PressableButton, TypewriterText } from './animations';

interface VoiceAssistantViewProps {
  shop: Shop;
  initialPrompt?: string;
  spokenResponsesEnabled: boolean;
  playbackSpeed: number;
  geminiConfigured?: boolean | null;
  onDataMutated: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SAMPLE_PROMPTS = [
  { label: 'Maggi add', text: '10 packet Maggi ka stock add karo' },
  { label: 'Chawal bika', text: '2 kilo chawal bike' },
  { label: 'Ramesh udhaar', text: 'Ramesh ne 500 rupaye udhaar liye' },
  { label: 'Ramesh wapas', text: 'Ramesh ne 200 rupaye wapas kar diye' },
  { label: 'Chawal stock', text: 'Chawal ka stock kitna bacha hai?' },
  { label: 'Aaj ki sale', text: 'Aaj ki total sale kitni hui?' },
  { label: 'Kam stock list', text: 'Jo products kam stock mein hain unki list dikhao' },
];

export function VoiceAssistantView({
  shop,
  initialPrompt,
  spokenResponsesEnabled,
  playbackSpeed,
  geminiConfigured = null,
  onDataMutated,
}: VoiceAssistantViewProps) {
  const [language, setLanguage] = useState<PreferredLanguage>(shop.preferred_language || 'Hinglish');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [speakEnabled, setSpeakEnabled] = useState(spokenResponsesEnabled);
  const [inputText, setInputText] = useState(initialPrompt || '');
  const [lastSpoken, setLastSpoken] = useState<string>('—');
  const [assistantReply, setAssistantReply] = useState<string>(
    'Mic dabao aur bolo, ya neeche type karo.',
  );
  const [pendingConfirm, setPendingConfirm] = useState<{
    text: string;
    prompt: string;
    idempotencyKey: string;
  } | null>(null);
  const [history, setHistory] = useState<VoiceCommandRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justSucceeded, setJustSucceeded] = useState(false);
  const [showFailedHistory, setShowFailedHistory] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [modelsStatus, setModelsStatus] = useState<MultiModelPoolStatus | null>(null);
  const [lastExecutionMeta, setLastExecutionMeta] = useState<{
    model_used?: string;
    model_display_name?: string;
    fallback_occurred?: boolean;
  } | null>(null);

  const reduced = useReducedMotion();
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition,
    );

  const loadModelsStatus = useCallback(async () => {
    try {
      const status = await api.getVoiceModels();
      setModelsStatus(status);
    } catch {
      // ignore
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const items = await api.getVoiceHistory();
      setHistory(items);
    } catch {
      // ignore initial history load error
    }
  }, []);

  useEffect(() => {
    loadHistory();
    loadModelsStatus();
  }, [loadHistory, loadModelsStatus]);

  useEffect(() => {
    if (initialPrompt) {
      setInputText(initialPrompt);
    }
  }, [initialPrompt]);

  const speakText = useCallback(
    (text: string) => {
      if (!speakEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language === 'Hindi' ? 'hi-IN' : 'en-IN';
        utterance.rate = playbackSpeed;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore TTS errors in headless environments
      }
    },
    [language, playbackSpeed, speakEnabled],
  );

  const executeCommand = useCallback(
    async (rawText: string, options?: { confirmed?: boolean; idempotencyKey?: string }) => {
      const text = rawText.trim();
      if (!text) return;

      setIsProcessing(true);
      setErrorMsg(null);
      setLastSpoken(text);
      setPendingConfirm(null);

      const idempotencyKey = options?.idempotencyKey || generateIdempotencyKey('voice');

      try {
        const res = await api.sendVoiceCommand(
          {
            text,
            language,
            confirmed: Boolean(options?.confirmed),
          },
          idempotencyKey,
        );

        setAssistantReply(res.reply);
        speakText(res.reply);

        setLastExecutionMeta({
          model_used: res.model_used,
          model_display_name: res.model_display_name,
          fallback_occurred: res.fallback_occurred,
        });

        if (res.requires_confirmation && res.confirmation_prompt) {
          setPendingConfirm({
            text,
            prompt: res.confirmation_prompt,
            idempotencyKey,
          });
        }

        if (res.status === 'executed') {
          onDataMutated();
          setJustSucceeded(true);
          if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
          successTimerRef.current = window.setTimeout(() => setJustSucceeded(false), 1800);
        }
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        const looksTechnical =
          !raw || raw.includes('{') || raw.includes('NOT_FOUND') || raw.includes('status');
        const friendly = looksTechnical
          ? 'Abhi assistant busy hai, thodi der baad try karo. Ya neeche type karke bhi bata sakte ho.'
          : raw;
        setErrorMsg(friendly);
      } finally {
        setIsProcessing(false);
        await Promise.all([loadHistory(), loadModelsStatus()]);
      }
    },
    [language, loadHistory, loadModelsStatus, onDataMutated, speakText],
  );

  const toggleMicrophone = () => {
    setErrorMsg(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg(
        'Browser Web Speech API is unavailable here. Type your command in the box below instead.',
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === 'Hindi' ? 'hi-IN' : 'en-IN';
    rec.continuous = false;
    rec.interimResults = false;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        setInputText(transcript);
        executeCommand(transcript);
      }
    };

    rec.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        setErrorMsg('Microphone permission denied. Please use the text box below.');
      } else {
        setErrorMsg(`Voice recognition error (${event.error}). Try typing below.`);
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    const cmd = inputText;
    setInputText('');
    executeCommand(cmd);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1A3338] dark:text-[#DDEFE3]">
            Voice Assistant
          </h1>
          <p className="mt-1 text-sm text-[#546E74] dark:text-[#9EC4B2]">
            Bolo, DukaanMitra sab kar dega. Har financial figure database se verify hota hai.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSpeakEnabled((s) => !s)}
            aria-label={speakEnabled ? 'Mute spoken responses' : 'Enable spoken responses'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE6E1] bg-white px-3 py-2 text-xs font-semibold text-[#1A3338] hover:bg-[#F2F7F4] cursor-pointer dark:border-[#35565D] dark:bg-[#233E44] dark:text-[#DDEFE3]"
          >
            {speakEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {speakEnabled ? 'Voice On' : 'Muted'}
          </button>

          <div
            role="group"
            aria-label="Voice language"
            className="flex items-center gap-1 rounded-lg bg-[#E9F2EC] p-1 dark:bg-[#233E44]"
          >
            {(['Hindi', 'Hinglish', 'English'] as PreferredLanguage[]).map((lang) => {
              const active = language === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`relative rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-white' : 'text-[#4F686E] hover:text-[#1A3338] dark:text-[#B4D1C2]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="voice-lang-pill"
                      transition={reduced ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
                      className="absolute inset-0 rounded-md bg-[#2A484E]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{lang}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Gemini API Key Notice (when running without AI key) */}
      {geminiConfigured === false && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#F0D39A] bg-[#FDF7EC] px-4 py-3 text-xs text-[#6E4208] dark:border-[#5D4822] dark:bg-[#2F2A1D] dark:text-[#F4C982]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-bold">Gemini API key not set:</span> Set{' '}
            <code className="rounded bg-black/5 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
              GEMINI_API_KEY
            </code>{' '}
            in your environment or <code className="font-mono text-[11px]">.env</code> file to enable AI voice intent parsing. Sales, Inventory, Khata, Expenses, and Analytics work without any API key.
          </div>
        </div>
      )}

      {/* Multi-Model Shield Status Banner */}
      {modelsStatus && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE6E1] bg-[#F2F7F4] px-4 py-2.5 text-xs text-[#2A484E] dark:border-[#35565D] dark:bg-[#1E363B] dark:text-[#BCE3D0]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#1E7E5A] dark:text-[#8EE0B9]" />
            <span className="font-bold">Multi-Model Rate-Limit Shield:</span>
            <span>
              {geminiConfigured === false
                ? 'Key not set (GEMINI_API_KEY missing)'
                : `${modelsStatus.healthy_models_count} of ${modelsStatus.total_models} models available`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto text-[11px]">
            {modelsStatus.models.slice(0, 4).map((m) => (
              <span
                key={m.id}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                  m.status === 'cooling_down' || m.status === 'unavailable'
                    ? 'border border-[#F2C6C2] bg-[#FDECEB] text-[#A62B1E] dark:border-[#5C2B27] dark:bg-[#492A26] dark:text-[#F6B4A6]'
                    : 'border border-[#DCE6E1] bg-white text-[#1A3338] shadow-xs dark:border-[#3A5D64] dark:bg-[#2A484E] dark:text-[#DDEFE3]'
                }`}
                title={
                  m.status === 'unavailable'
                    ? 'Model unavailable'
                    : m.status === 'cooling_down'
                      ? `Rate limit cooling down (${m.cooldown_seconds_remaining}s remaining)`
                      : 'Healthy & ready'
                }
              >
                {m.status === 'cooling_down' ? (
                  <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                ) : m.status === 'unavailable' ? (
                  <AlertCircle className="h-2.5 w-2.5" />
                ) : (
                  <Zap className="h-2.5 w-2.5 text-[#1E7E5A] dark:text-[#8EE0B9]" />
                )}
                {m.display_name}
                {m.status === 'cooling_down'
                  ? ` (${m.cooldown_seconds_remaining}s)`
                  : m.status === 'unavailable'
                    ? ' (unavailable)'
                    : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace (Matches PDF Page 5) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Interactive Mic & Command Card */}
        <section className="flex flex-col items-center rounded-2xl border border-[#E6ECE9] bg-white p-6 lg:col-span-7 dark:border-[#35565D] dark:bg-[#233E44]">
          <div className="text-xs font-semibold text-[#366E6A] dark:text-[#BCE3D0]">
            {isListening
              ? 'Listening...'
              : isProcessing
                ? 'Understanding & verifying with database...'
                : justSucceeded
                  ? 'Done!'
                  : errorMsg
                    ? 'Try again'
                    : 'Ready to listen'}
          </div>

          <div className={`relative mt-6 flex items-center justify-center ${errorMsg ? 'animate-shake' : ''}`}>
            {isListening && (
              <>
                <span
                  aria-hidden="true"
                  className="pulse-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#377375]/60 dark:border-[#A8D8CD]/60"
                />
                <span
                  aria-hidden="true"
                  className="pulse-ring-delayed pointer-events-none absolute inset-0 rounded-full border-2 border-[#A8D8CD]/50"
                />
                <span
                  aria-hidden="true"
                  style={{ animationDelay: '1.1s' }}
                  className="pulse-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#DDEFE3]/40"
                />
              </>
            )}

            <motion.button
              type="button"
              onClick={toggleMicrophone}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              animate={
                justSucceeded && !reduced
                  ? { scale: [1, 1.06, 1] }
                  : { scale: isListening ? 1.04 : 1 }
              }
              transition={{ duration: 0.2, ease: EASE_OUT }}
              aria-label={isListening ? 'Stop listening' : 'Tap microphone to speak'}
              className={`relative z-10 flex h-28 w-28 items-center justify-center rounded-full transition-colors duration-200 cursor-pointer ${isListening
                ? 'bg-[#2A484E] text-[#BCE3D0] ring-12 ring-[#BCE3D0]/30'
                : isProcessing
                  ? 'bg-[#377375] text-white ring-8 ring-[#DDEFE3] dark:ring-[#2E5259]'
                  : justSucceeded
                    ? 'bg-[#2A484E] text-[#A8D8CD] ring-8 ring-[#DDEFE3] dark:ring-[#2E5259]'
                    : errorMsg
                      ? 'bg-[#A62B1E] text-white ring-8 ring-[#FDECEB] dark:ring-[#3F2A27]'
                      : 'mic-idle-breathe bg-[#366E6A] text-white ring-8 ring-[#E9F5EE] hover:bg-[#2A484E] dark:ring-[#2E5259]'
                }`}
            >
              <AnimatePresence mode="wait">
                {isListening ? (
                  <motion.span
                    key="listening"
                    initial={reduced ? undefined : { opacity: 0, scale: 0.85 }}
                    animate={reduced ? undefined : { opacity: 1, scale: 1 }}
                    exit={reduced ? undefined : { opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15, ease: EASE_OUT }}
                  >
                    <MicOff className="h-10 w-10" />
                  </motion.span>
                ) : isProcessing ? (
                  <motion.span
                    key="processing"
                    initial={reduced ? undefined : { opacity: 0 }}
                    animate={reduced ? undefined : { opacity: 1 }}
                    exit={reduced ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="flex items-center gap-1.5"
                    aria-label="Processing"
                  >
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={reduced ? undefined : { y: [0, -5, 0] }}
                        transition={{
                          duration: 0.6,
                          repeat: Infinity,
                          delay: dot * 0.14,
                          ease: EASE_OUT,
                        }}
                        className="h-2.5 w-2.5 rounded-full bg-[#DDEFE3]"
                      />
                    ))}
                  </motion.span>
                ) : justSucceeded ? (
                  <motion.svg
                    key="success"
                    viewBox="0 0 24 24"
                    className="h-11 w-11 stroke-[#A8D8CD]"
                    fill="none"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <motion.path
                      d="M5 13l4 4L19 7"
                      initial={reduced ? undefined : { pathLength: 0 }}
                      animate={reduced ? undefined : { pathLength: 1 }}
                      transition={{ duration: 0.35, ease: EASE_OUT }}
                    />
                  </motion.svg>
                ) : errorMsg ? (
                  <motion.span
                    key="error"
                    initial={reduced ? undefined : { opacity: 0, scale: 0.85 }}
                    animate={reduced ? undefined : { opacity: 1, scale: 1 }}
                    exit={reduced ? undefined : { opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                  >
                    <AlertCircle className="h-10 w-10" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="idle"
                    initial={reduced ? undefined : { opacity: 0, scale: 0.85 }}
                    animate={reduced ? undefined : { opacity: 1, scale: 1 }}
                    exit={reduced ? undefined : { opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Mic className="h-10 w-10" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>

          {isListening && (
            <div className="mt-4 flex h-6 items-end gap-1.5" aria-hidden="true">
              <span className="waveform-bar h-4 w-1.5 rounded-full bg-[#377375] dark:bg-[#A8D8CD]" style={{ animationDelay: '0s' }} />
              <span className="waveform-bar h-6 w-1.5 rounded-full bg-[#377375] dark:bg-[#A8D8CD]" style={{ animationDelay: '0.12s' }} />
              <span className="waveform-bar h-4 w-1.5 rounded-full bg-[#377375] dark:bg-[#A8D8CD]" style={{ animationDelay: '0.24s' }} />
              <span className="waveform-bar h-6 w-1.5 rounded-full bg-[#377375] dark:bg-[#A8D8CD]" style={{ animationDelay: '0.36s' }} />
              <span className="waveform-bar h-3.5 w-1.5 rounded-full bg-[#377375] dark:bg-[#A8D8CD]" style={{ animationDelay: '0.18s' }} />
            </div>
          )}

          <div className="mt-4 flex items-center gap-2.5">
            <p className="text-sm text-[#546E74] dark:text-[#9EC4B2]">
              {isListening
                ? 'Boliye, main sun raha hoon...'
                : errorMsg
                  ? 'Dobara try karo'
                  : 'Ready to listen. Tap the mic.'}
            </p>
            {errorMsg && lastSpoken !== '—' && !isProcessing && (
              <button
                type="button"
                onClick={() => executeCommand(lastSpoken)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2A484E] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#377375] cursor-pointer dark:bg-[#A8D8CD] dark:text-[#1A2E33]"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            )}
          </div>

          {/* YOU SAID card */}
          <div className="mt-6 w-full rounded-xl border border-[#E6ECE9] bg-[#F9FAF8] p-4 dark:border-[#35565D] dark:bg-[#1B3136]">
            <div className="text-[11px] font-semibold text-[#607A80] dark:text-[#9EC4B2]">
              You said
            </div>
            <div className="mt-1 text-base font-semibold text-[#1A3338] dark:text-[#DDEFE3]">
              {lastSpoken === '—' ? '—' : <TypewriterText key={lastSpoken} text={lastSpoken} speedMs={12} />}
            </div>
          </div>

          {/* DUKAANMITRA reply card (hidden when error box is shown so error isn't duplicated) */}
          {!errorMsg && (
            <motion.div
              key={assistantReply}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="mt-3 w-full rounded-xl bg-[#2A484E] p-4 text-white"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#BCE3D0]">
                  {pendingConfirm ? (
                    <AlertCircle className="h-3.5 w-3.5 text-[#F4C982]" />
                  ) : justSucceeded ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#8EE0B9]" />
                  ) : null}
                  DukaanMitra
                </div>
                {lastExecutionMeta?.model_display_name && (
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {lastExecutionMeta.fallback_occurred ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#F4C982]/20 px-2 py-0.5 font-semibold text-[#F4C982]">
                        <RefreshCw className="h-3 w-3" /> Rate limit avoided · {lastExecutionMeta.model_display_name}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[#BCE3D0]">
                        <Zap className="h-3 w-3" /> {lastExecutionMeta.model_display_name}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="mt-1 text-sm font-medium leading-relaxed text-white">
                <TypewriterText key={assistantReply} text={assistantReply} />
              </div>

              {pendingConfirm && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3">
                  <PressableButton
                    type="button"
                    disabled={isProcessing}
                    onClick={() =>
                      executeCommand(pendingConfirm.text, {
                        confirmed: true,
                        idempotencyKey: pendingConfirm.idempotencyKey,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#BCE3D0] px-4 py-2 text-xs font-bold text-[#1A3338] transition-colors duration-150 hover:bg-[#A6D7BE] cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm &amp; Execute
                  </PressableButton>
                  <PressableButton
                    type="button"
                    onClick={() => {
                      setPendingConfirm(null);
                      setAssistantReply('Action cancelled. Koi change nahi kiya gaya.');
                    }}
                    className="rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-white/20 cursor-pointer"
                  >
                    Cancel
                  </PressableButton>
                </div>
              )}
            </motion.div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 w-full rounded-lg border border-[#F2C6C2] bg-[#FDECEB] px-3.5 py-2.5 text-xs text-[#A62B1E]"
            >
              {errorMsg}
            </div>
          )}

          {!speechSupported && !errorMsg && (
            <div className="mt-3 w-full rounded-lg border border-[#DCE6E1] bg-[#F2F7F4] px-3.5 py-2 text-center text-xs text-[#374F54] dark:border-[#35565D] dark:bg-[#1E363B] dark:text-[#BCE3D0]">
              Is browser me voice mic support nahi hai — neeche type karke ya sample buttons dabakar command chalayein.
            </div>
          )}

          {/* Text fallback input */}
          <form onSubmit={handleSubmit} className="mt-4 flex w-full gap-2">
            <label htmlFor="voice-text-input" className="sr-only">
              Type a voice command
            </label>
            <input
              id="voice-text-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder='Ya yahan type karo: "Amit ne 300 udhaar liye"'
              className="flex-1 rounded-xl border border-[#D4E0DA] bg-white px-4 py-2.5 text-sm text-[#1A3338] focus:border-[#2A484E] focus:outline-none dark:border-[#3A5D64] dark:bg-[#1B3136] dark:text-[#DDEFE3]"
            />
            <button
              type="submit"
              disabled={isProcessing || !inputText.trim()}
              aria-label="Send command"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#366E6A] text-white transition-colors hover:bg-[#2A484E] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

          {/* Quick clickable sample commands */}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SAMPLE_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isProcessing}
                onClick={() => executeCommand(item.text)}
                className="rounded-lg border border-[#DCE6E1] bg-[#F9FAF8] px-3 py-1.5 text-xs font-medium text-[#2A484E] transition-colors hover:bg-[#E9F5EE] cursor-pointer dark:border-[#35565D] dark:bg-[#1B3136] dark:text-[#BCE3D0]"
              >
                {item.label}
              </button>
            ))}
          </div>

          <p className="mt-4 text-center text-xs text-[#6B858B] dark:text-[#8FB7A5]">
            AI extracts intent via Gemini on the server; only allowlisted database operations run.
          </p>
        </section>

        {/* Right Conversation History Panel */}
        <section className="overflow-hidden rounded-2xl border border-[#E6ECE9] bg-white p-5 lg:col-span-5 dark:border-[#35565D] dark:bg-[#233E44]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1A3338] dark:text-[#DDEFE3]">
              Conversation history
            </h2>
            <div className="flex items-center gap-2">
              {history.some((h) => h.execution_status === 'failed') && (
                <button
                  type="button"
                  onClick={() => setShowFailedHistory((v) => !v)}
                  className="rounded-md border border-[#DCE6E1] px-2 py-0.5 text-[11px] font-medium text-[#374F54] hover:bg-[#F2F7F4] cursor-pointer dark:border-[#35565D] dark:text-[#A8D8CD]"
                >
                  {showFailedHistory ? 'Failed chhupao' : 'Failed dikhao'}
                </button>
              )}
              <span className="text-xs text-[#607A80] dark:text-[#9EC4B2]">
                {history.length} logged
              </span>
            </div>
          </div>

          <div className="mt-4 max-h-[540px] space-y-4 overflow-y-auto overflow-x-hidden pr-1">
            {(() => {
              const visibleHistory: Array<{ item: VoiceCommandRecord; repeatCount: number }> = [];
              for (const item of history) {
                if (item.execution_status === 'failed' && !showFailedHistory) {
                  continue;
                }
                const prev = visibleHistory[visibleHistory.length - 1];
                if (
                  prev &&
                  item.execution_status === 'failed' &&
                  prev.item.execution_status === 'failed' &&
                  prev.item.original_text.trim().toLowerCase() === item.original_text.trim().toLowerCase()
                ) {
                  prev.repeatCount += 1;
                } else {
                  visibleHistory.push({ item, repeatCount: 1 });
                }
              }

              if (visibleHistory.length === 0) {
                return (
                  <p className="py-10 text-center text-sm text-[#607A80] dark:text-[#9EC4B2]">
                    {history.length === 0
                      ? 'No voice commands recorded yet. Try speaking or typing a command!'
                      : 'Sirf failed commands the. Upar "Failed dikhao" dabakar dekh sakte hain.'}
                  </p>
                );
              }

              return visibleHistory.map(({ item, repeatCount }) => {
                const rawReply =
                  typeof item.execution_result?.reply === 'string'
                    ? item.execution_result.reply
                    : item.error_message || 'Processed';
                const safeReply =
                  rawReply.includes('{') && rawReply.includes('NOT_FOUND')
                    ? 'Abhi assistant busy hai, thodi der baad try karo.'
                    : rawReply;
                const isLong = safeReply.length > 180;
                const isExpanded = Boolean(expandedIds[item.id]);
                const displayedReply =
                  isLong && !isExpanded ? `${safeReply.slice(0, 180)}...` : safeReply;

                const statusColor =
                  item.execution_status === 'executed'
                    ? 'text-[#1E7E5A] dark:text-[#8EE0B9]'
                    : item.execution_status === 'clarification_needed' ||
                      item.execution_status === 'confirmation_required'
                      ? 'text-[#A15C07] dark:text-[#F4C982]'
                      : item.execution_status === 'duplicate'
                        ? 'text-[#24608B] dark:text-[#93C8EB]'
                        : 'text-[#C23B2B] dark:text-[#F4A69D]';

                const intentLabel =
                  item.interpreted_intent === 'UNKNOWN' ? 'Samjha nahi' : item.interpreted_intent;

                return (
                  <motion.div
                    layout={!reduced}
                    key={item.id}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: EASE_OUT }}
                    className="space-y-2"
                  >
                    <div className="ml-auto max-w-[85%] break-words rounded-xl bg-[#E3F3E9] px-3.5 py-2 text-xs font-medium text-[#1A3338] dark:bg-[#2F535A] dark:text-[#DDEFE3]">
                      {item.original_text}
                      {repeatCount > 1 && (
                        <span className="ml-1.5 rounded bg-[#C23B2B]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#A62B1E] dark:text-[#F6B4A6]">
                          {repeatCount} baar fail hua
                        </span>
                      )}
                    </div>
                    <div className="max-w-[92%] break-words rounded-xl bg-[#2A484E] px-3.5 py-2.5 text-xs leading-relaxed text-white">
                      {displayedReply}
                      {isLong && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedIds((prev) => ({ ...prev, [item.id]: !isExpanded }))
                          }
                          className="ml-2 font-semibold text-[#A8D8CD] underline cursor-pointer"
                        >
                          {isExpanded ? 'Kam dikhao' : 'Details dikhao'}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B858B] dark:text-[#9EC4B2]">
                      <span>{formatDateTime(item.created_at)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold capitalize ${statusColor}`}>
                        {item.execution_status.replace(/_/g, ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{intentLabel}</span>
                      {Boolean(item.execution_result?.model_display_name || item.execution_result?.model_used) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="rounded bg-[#E9F2EC] px-1.5 py-0.2 text-[10px] font-medium text-[#2A484E] dark:bg-[#1E363B] dark:text-[#BCE3D0]">
                            {String(item.execution_result?.model_display_name || item.execution_result?.model_used)}
                            {item.execution_result?.fallback_occurred ? ' (failover)' : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              });
            })()}
          </div>
        </section>
      </div>

      {/* Deliberate High-Value Command Confirmation Modal */}
      <AnimatePresence>
        {pendingConfirm && (
          <ModalOverlay
            onClick={() => {
              if (!isProcessing) {
                setPendingConfirm(null);
                setAssistantReply('Action cancelled. Koi change nahi kiya gaya.');
              }
            }}
          >
            <ModalDialog className="w-full max-w-md rounded-2xl border border-[#DCE6E1] bg-white p-6 shadow-xl dark:border-[#35565D] dark:bg-[#233E44]">
              <div className="flex items-center gap-2.5 text-[#A15C07] dark:text-[#F4C982]">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <h3 className="text-base font-bold text-[#1A3338] dark:text-[#DDEFE3]">
                  Confirm High-Value Action
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#374F54] dark:text-[#CDE8DA]">
                {pendingConfirm.prompt}
              </p>
              <div className="mt-5 flex flex-wrap justify-end gap-2.5">
                <PressableButton
                  type="button"
                  disabled={isProcessing}
                  onClick={() => {
                    setPendingConfirm(null);
                    setAssistantReply('Action cancelled. Koi change nahi kiya gaya.');
                  }}
                  className="rounded-lg border border-[#DCE6E1] bg-white px-4 py-2 text-xs font-semibold text-[#374F54] hover:bg-[#F2F7F4] cursor-pointer dark:border-[#35565D] dark:bg-[#1B3136] dark:text-[#DDEFE3]"
                >
                  Cancel
                </PressableButton>
                <PressableButton
                  type="button"
                  disabled={isProcessing}
                  onClick={() =>
                    executeCommand(pendingConfirm.text, {
                      confirmed: true,
                      idempotencyKey: pendingConfirm.idempotencyKey,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2A484E] px-4 py-2 text-xs font-bold text-white hover:bg-[#377375] disabled:opacity-60 cursor-pointer dark:bg-[#A8D8CD] dark:text-[#192D31]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isProcessing ? 'Executing...' : 'Confirm & Execute'}
                </PressableButton>
              </div>
            </ModalDialog>
          </ModalOverlay>
        )}
      </AnimatePresence>
    </div>
  );
}
