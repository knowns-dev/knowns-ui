export type PlaygroundInput = { model: string; temperature: number; prompt: string };

export type PlaygroundStep = {
  label: string;
  detail?: string;
  phase?: "think" | "read" | "tool" | "write";
};

export type PlaygroundResult = {
  input: PlaygroundInput;
  output: string;
  steps: PlaygroundStep[];
  elapsedMs: number;
};

export function normalizeInput(input: PlaygroundInput, models: readonly string[]): PlaygroundInput {
  const { temperature, model } = input;
  return {
    prompt: input.prompt,
    model: models.includes(model) ? model : models[0] ?? "",
    temperature: Number.isFinite(temperature) ? Math.max(0, Math.min(1, temperature)) : 0,
  };
}

export function sameInput(a: PlaygroundInput, b: PlaygroundInput) {
  return a.temperature === b.temperature && a.prompt === b.prompt && a.model === b.model;
}
