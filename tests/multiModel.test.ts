import test from 'node:test';
import assert from 'node:assert/strict';
import { MultiModelManager, type GeminiModelConfig } from '../server/lib/multiModel.ts';

const TEST_MODELS: GeminiModelConfig[] = [
  { id: 'model-a', display_name: 'Model A', category: 'Text-out models', supportsThinking: true, rpm_limit: 5 },
  { id: 'model-b', display_name: 'Model B', category: 'Text-out models', supportsThinking: false, rpm_limit: 5 },
];

test('MultiModelManager falls back to next model on 429 rate-limit error', async () => {
  const manager = new MultiModelManager(TEST_MODELS, 5_000);

  const res = await manager.executeWithMultiModel(async (model) => {
    if (model.id === 'model-a') {
      const err = new Error('429 RESOURCE_EXHAUSTED: Quota exceeded') as Error & { status: number };
      err.status = 429;
      throw err;
    }
    return `ok-from-${model.id}`;
  });

  assert.equal(res.result, 'ok-from-model-b');
  assert.equal(res.modelUsed, 'model-b');
  assert.equal(res.fallbackOccurred, true);

  const status = manager.getStatus();
  assert.equal(status.total_models, 2);
  assert.equal(status.healthy_models_count, 1);
  assert.equal(status.models[0].status, 'cooling_down');
  assert.equal(status.models[0].rate_limit_hits, 1);
  assert.equal(status.models[1].status, 'healthy');
});

test('MultiModelManager recovers primary model after cooldown expires', async () => {
  const manager = new MultiModelManager(TEST_MODELS, 40);

  // Trigger 429 on model-a
  await manager.executeWithMultiModel(async (model) => {
    if (model.id === 'model-a') {
      const err = new Error('429 rate limit') as Error & { status: number };
      err.status = 429;
      throw err;
    }
    return 'fallback';
  });

  assert.equal(manager.getStatus().models[0].status, 'cooling_down');

  // Wait past 40ms cooldown
  await new Promise((r) => setTimeout(r, 60));

  const statusAfter = manager.getStatus();
  assert.equal(statusAfter.models[0].status, 'healthy');

  const res = await manager.executeWithMultiModel(async (model) => `primary-${model.id}`);
  assert.equal(res.modelUsed, 'model-a');
  assert.equal(res.fallbackOccurred, false);
});

test('MultiModelManager throws clear error when all models fail', async () => {
  const manager = new MultiModelManager(TEST_MODELS, 1_000);

  await assert.rejects(
    () =>
      manager.executeWithMultiModel(async (model) => {
        const err = new Error(`429 quota exceeded on ${model.id}`) as Error & { status: number };
        err.status = 429;
        throw err;
      }),
    (e: unknown) => (e as { code?: string }).code === 'ALL_MODELS_UNAVAILABLE',
  );

  const status = manager.getStatus();
  assert.equal(status.healthy_models_count, 0);
  assert.equal(status.models[0].status, 'cooling_down');
  assert.equal(status.models[1].status, 'cooling_down');
});

test('MultiModelManager disables model for session on 404 NOT_FOUND and falls back', async () => {
  const manager = new MultiModelManager(TEST_MODELS, 5_000);

  const res = await manager.executeWithMultiModel(async (model) => {
    if (model.id === 'model-a') {
      const err = new Error('404 NOT_FOUND: models/model-a is not found for API version') as Error & { status: number };
      err.status = 404;
      throw err;
    }
    return `ok-from-${model.id}`;
  });

  assert.equal(res.result, 'ok-from-model-b');
  assert.equal(res.modelUsed, 'model-b');
  assert.equal(res.fallbackOccurred, true);

  const status = manager.getStatus();
  assert.equal(status.healthy_models_count, 1);
  assert.equal(status.models[0].status, 'unavailable');
  assert.equal(status.models[1].status, 'healthy');

  // Subsequent calls skip disabled model-a directly
  const second = await manager.executeWithMultiModel(async (model) => `direct-${model.id}`);
  assert.equal(second.modelUsed, 'model-b');
  assert.equal(second.fallbackOccurred, false);
});

test('MultiModelManager throws immediately on non-transient errors without cascading', async () => {
  const manager = new MultiModelManager(TEST_MODELS, 5_000);
  const called: string[] = [];

  await assert.rejects(
    () =>
      manager.executeWithMultiModel(async (model) => {
        called.push(model.id);
        const err = new Error('400 INVALID_ARGUMENT: Invalid API key for model') as Error & { status: number };
        err.status = 400;
        throw err;
      }),
    /Invalid API key for model/,
  );

  assert.deepEqual(called, ['model-a']);
  assert.equal(manager.getStatus().models[0].status, 'healthy');
});

test('MultiModelManager probeModels flags 404 models unavailable and 429 models cooling_down', async () => {
  const manager = new MultiModelManager(
    [
      ...TEST_MODELS,
      { id: 'model-c', display_name: 'Model C', category: 'Text-out models', supportsThinking: false, rpm_limit: 5 },
    ],
    5_000,
  );

  const status = await manager.probeModels(async (model) => {
    if (model.id === 'model-a') {
      const err = new Error('404 NOT_FOUND') as Error & { status: number };
      err.status = 404;
      throw err;
    }
    if (model.id === 'model-b') {
      const err = new Error('429 rate limit') as Error & { status: number };
      err.status = 429;
      throw err;
    }
  });

  assert.equal(status.models[0].status, 'unavailable');
  assert.equal(status.models[1].status, 'cooling_down');
  assert.equal(status.models[2].status, 'healthy');
  assert.equal(status.healthy_models_count, 1);
});
