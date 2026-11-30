import { AppError } from './dataService.ts';

export function getConfiguredGeminiApiKey(): string {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (
    !apiKey ||
    apiKey === 'MY_GEMINI_API_KEY' ||
    apiKey.toUpperCase().includes('YOUR_GEMINI_API_KEY')
  ) {
    return '';
  }
  return apiKey;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getConfiguredGeminiApiKey());
}

export interface GeminiModelConfig {
  id: string;
  display_name: string;
  category: string;
  supportsThinking: boolean;
  rpm_limit: number;
}

export interface ModelHealthState {
  id: string;
  display_name: string;
  category: string;
  rpm_limit: number;
  requests_in_window: number;
  total_calls: number;
  success_count: number;
  total_errors: number;
  rate_limit_hits: number;
  status: 'healthy' | 'cooling_down' | 'exhausted' | 'unavailable';
  cooldown_until: string | null;
  cooldown_seconds_remaining: number;
}

export interface MultiModelPoolStatus {
  total_models: number;
  healthy_models_count: number;
  models: ModelHealthState[];
}

export interface MultiModelExecutionResult<T> {
  result: T;
  modelUsed: string;
  modelDisplayName: string;
  fallbackOccurred: boolean;
}

function formatModelDisplayName(id: string): string {
  return id
    .split('-')
    .map((part) => (part.length <= 2 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join(' ');
}

function buildModelsFromEnv(): GeminiModelConfig[] {
  const raw = (process.env.GEMINI_MODELS || '').trim();
  if (!raw) {
    return [
      {
        id: 'gemini-3.6-flash',
        display_name: 'Gemini 3.6 Flash',
        category: 'Text-out models',
        supportsThinking: false,
        rpm_limit: 15,
      },
      {
        id: 'gemini-3.5-flash-lite',
        display_name: 'Gemini 3.5 Flash-Lite',
        category: 'Text-out models',
        supportsThinking: false,
        rpm_limit: 30,
      },
      {
        id: 'gemini-3.8-flash',
        display_name: 'Gemini 3.8 Flash',
        category: 'Text-out models',
        supportsThinking: false,
        rpm_limit: 15,
      },
    ];
  }

  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((id) => ({
      id,
      display_name: formatModelDisplayName(id),
      category: 'Text-out models',
      supportsThinking: false,
      rpm_limit: id.includes('lite') ? 30 : 15,
    }));
}

interface InternalState {
  config: GeminiModelConfig;
  timestamps: number[];
  cooldownUntilMs: number;
  disabled: boolean;
  totalCalls: number;
  totalErrors: number;
  rateLimitHits: number;
}

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { status?: number; code?: number | string; message?: string };
  if (anyErr.status === 429 || anyErr.code === 429 || anyErr.status === 503) return true;
  const msg = (anyErr.message || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable')
  );
}

function isUnavailableModelError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { status?: number; code?: number | string; message?: string };
  const msg = (anyErr.message || '').toLowerCase();
  if (anyErr.status === 404 || anyErr.code === 404) return true;
  if (
    anyErr.status === 400 &&
    (msg.includes('not supported for generatecontent') ||
      msg.includes('is not found for api version') ||
      msg.includes('model not found'))
  ) {
    return true;
  }
  return (
    msg.includes('not_found') ||
    msg.includes('is not found for api version') ||
    msg.includes('not supported for generatecontent') ||
    msg.includes('model not found')
  );
}

export class MultiModelManager {
  private states: InternalState[];
  private cooldownDurationMs: number;
  private lastListSyncMs = 0;

  constructor(models: GeminiModelConfig[] = buildModelsFromEnv(), cooldownDurationMs = 45_000) {
    this.cooldownDurationMs = cooldownDurationMs;
    this.states = models.map((config) => ({
      config,
      timestamps: [],
      cooldownUntilMs: 0,
      disabled: false,
      totalCalls: 0,
      totalErrors: 0,
      rateLimitHits: 0,
    }));
  }

  private pruneWindow(state: InternalState, now: number): void {
    const cutoff = now - 60_000;
    state.timestamps = state.timestamps.filter((t) => t > cutoff);
  }

  private getStateStatus(state: InternalState, now: number): ModelHealthState['status'] {
    if (state.disabled) return 'unavailable';
    this.pruneWindow(state, now);
    if (state.cooldownUntilMs > now) return 'cooling_down';
    if (state.timestamps.length >= state.config.rpm_limit) return 'exhausted';
    return 'healthy';
  }

  /**
   * Syncs configured models against Gemini ListModels API (cached for 10 min)
   * so retired/unavailable models are marked 'unavailable' upfront.
   */
  async syncWithAvailableModels(force = false): Promise<void> {
    const apiKey = getConfiguredGeminiApiKey();
    if (!apiKey) return;

    const now = Date.now();
    if (!force && now - this.lastListSyncMs < 10 * 60_000) return;

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      if (!Array.isArray(data.models)) return;

      const available = new Set(
        data.models
          .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
          .map((m) => (m.name || '').replace(/^models\//, '')),
      );

      if (available.size > 0) {
        for (const state of this.states) {
          state.disabled = !available.has(state.config.id);
        }

        // Fallback: if no configured model is in ListModels, auto-add the first text flash model
        if (this.states.every((s) => s.disabled)) {
          const fallbackId = Array.from(available).find(
            (id) => /^gemini-.*flash/i.test(id) && !/image|tts|transcribe/i.test(id),
          );
          if (fallbackId) {
            this.states.push({
              config: {
                id: fallbackId,
                display_name: formatModelDisplayName(fallbackId),
                category: 'Text-out models',
                supportsThinking: false,
                rpm_limit: fallbackId.includes('lite') ? 30 : 15,
              },
              timestamps: [],
              cooldownUntilMs: 0,
              disabled: false,
              totalCalls: 0,
              totalErrors: 0,
              rateLimitHits: 0,
            });
          }
        }
      }
      this.lastListSyncMs = now;
    } catch {
      // Non-fatal: keep current state if ListModels network call fails
    }
  }

  /**
   * Probes each active model with a lightweight check so silently retired (404)
   * or rate-limited (429/503) models are flagged before user traffic hits them.
   */
  async probeModels(probeFn: (model: GeminiModelConfig) => Promise<void>): Promise<MultiModelPoolStatus> {
    await Promise.all(
      this.states
        .filter((s) => !s.disabled)
        .map(async (state) => {
          try {
            await probeFn(state.config);
          } catch (err) {
            if (isUnavailableModelError(err)) {
              state.disabled = true;
            } else if (isRateLimitError(err)) {
              state.rateLimitHits += 1;
              state.cooldownUntilMs = Date.now() + this.cooldownDurationMs;
            }
          }
        }),
    );
    return this.getStatus();
  }

  async executeWithMultiModel<T>(
    fn: (model: GeminiModelConfig, supportsThinking: boolean) => Promise<T>,
  ): Promise<MultiModelExecutionResult<T>> {
    const now = Date.now();
    const activeStates = this.states.filter((s) => !s.disabled);
    const healthy = activeStates.filter((s) => this.getStateStatus(s, now) === 'healthy');
    const candidates =
      healthy.length > 0
        ? healthy
        : [...activeStates].sort((a, b) => a.cooldownUntilMs - b.cooldownUntilMs);

    if (candidates.length === 0) {
      throw new AppError(
        503,
        'ALL_MODELS_UNAVAILABLE',
        'No active Gemini models are currently available.',
      );
    }

    let lastError: unknown = null;

    for (let i = 0; i < candidates.length; i++) {
      const state = candidates[i];
      state.timestamps.push(Date.now());
      state.totalCalls += 1;

      try {
        const result = await fn(state.config, state.config.supportsThinking);
        return {
          result,
          modelUsed: state.config.id,
          modelDisplayName: state.config.display_name,
          fallbackOccurred: i > 0,
        };
      } catch (err) {
        lastError = err;
        state.totalErrors += 1;

        if (err instanceof AppError && err.statusCode === 503 && err.code === 'GEMINI_NOT_CONFIGURED') {
          throw err;
        }

        if (isUnavailableModelError(err)) {
          console.warn(`[MultiModel] Disabling unavailable model ${state.config.id} for session.`);
          state.disabled = true;
          continue;
        }

        if (isRateLimitError(err)) {
          state.rateLimitHits += 1;
          state.cooldownUntilMs = Date.now() + this.cooldownDurationMs;
          continue;
        }

        // Real error (e.g. bad prompt, invalid argument, auth error): do not cascade
        throw err;
      }
    }

    if (lastError) {
      console.error('[MultiModel] all failed:', lastError);
    }
    throw new AppError(
      503,
      'ALL_MODELS_UNAVAILABLE',
      'Assistant abhi available nahi hai. Thodi der baad try karo ya type karke bolo.',
    );
  }

  getStatus(): MultiModelPoolStatus {
    const now = Date.now();
    const models: ModelHealthState[] = this.states.map((s) => {
      const status = this.getStateStatus(s, now);
      const cooldownRemaining =
        !s.disabled && s.cooldownUntilMs > now ? Math.ceil((s.cooldownUntilMs - now) / 1000) : 0;
      return {
        id: s.config.id,
        display_name: s.config.display_name,
        category: s.config.category,
        rpm_limit: s.config.rpm_limit,
        requests_in_window: s.timestamps.length,
        total_calls: s.totalCalls,
        success_count: Math.max(0, s.totalCalls - s.totalErrors),
        total_errors: s.totalErrors,
        rate_limit_hits: s.rateLimitHits,
        status,
        cooldown_until:
          !s.disabled && s.cooldownUntilMs > now ? new Date(s.cooldownUntilMs).toISOString() : null,
        cooldown_seconds_remaining: cooldownRemaining,
      };
    });

    return {
      total_models: models.length,
      healthy_models_count: models.filter((m) => m.status === 'healthy').length,
      models,
    };
  }
}

export const multiModelManager = new MultiModelManager();
