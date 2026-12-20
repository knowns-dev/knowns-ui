"use client";
/** @registry name="agent-playground" type="block" title="Agent Playground" description="Edit a prompt, tune the model, then inspect the output and trace of a cancellable agent run." */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { writeClipboard } from "@/registry/knowns/lib/knowns/utils";
import { AgentLoader } from "../../agent-loader/agent-loader";
import { Button } from "../../button";
import { Kbd } from "../../kbd";
import { SegmentedControl } from "../../segmented-control";
import { Combobox } from "../../combobox";
import { Dialog } from "../../dialog";
import { MotionStyle, Odometer } from "@/registry/knowns/lib/knowns/motion";
import { Slider } from "../../slider";
import { Textarea } from "../../textarea";
import { normalizeInput, sameInput, type PlaygroundInput, type PlaygroundStep, type PlaygroundResult } from "./agent-playground-utils";

export type { PlaygroundInput, PlaygroundStep, PlaygroundResult };

export interface AgentPlaygroundProps {
  name?: string;
  avatar?: ReactNode;
  note?: string;
  models?: readonly string[];
  samples?: readonly string[];
  modelDetails?: Record<string, { icon?: ReactNode; description?: string }>;
  previousResult?: PlaygroundResult;
  value?: PlaygroundInput;
  defaultValue?: PlaygroundInput;
  initialResult?: PlaygroundResult;
  onChange?: (input: PlaygroundInput) => void;
  onRun?: (input: PlaygroundInput, signal: AbortSignal, report: (step: PlaygroundStep) => void) => Promise<string>;
  renderOutput?: (result: PlaygroundResult) => ReactNode;
}

const paths = {
  expand: "M9 4H4v5M4 4l6 6m5 10h5v-5m0 5-6-6M4 15v5h5m6-16h5v5",
  compare: "M3 4h7v16H3zM14 4h7v16h-7z",
  model: "m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5",
  shuffle: "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3.5M14 9.5C15.5 7 16 6 18 6h3m-3-3 3 3-3 3",
  play: "M6 4.5a1 1 0 0 1 1.5-.85l13 7.5a1 1 0 0 1 0 1.7l-13 7.5A1 1 0 0 1 6 19.5Z",
  stop: "M5 5h14v14H5z",
  reset: "M4 5v6h6M4 11a8 8 0 1 1 2 7",
  copy: "M9 9h11v12H9zM15 6V3H4v12h2",
  check: "m4 12 5 5 11-11",
  output: "M4 5h16M4 12h16M4 19h10",
  trace: "M3 6h8v3H3zM9 12h8v3H9zM16 18h5v2h-5z",
  time: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
};

function Glyph({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill={name === "play" || name === "stop" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={paths[name]} /></svg>;
}

function Steps({ steps, running }: { steps: PlaygroundStep[]; running: boolean }) {
  return <ol className="grid gap-4">
    {steps.map((step, index) => {
      const current = running && index === steps.length - 1;
      return <li key={index} className="relative flex gap-3">
        {index < steps.length - 1 && <span aria-hidden="true" className="absolute top-6 -bottom-3 left-2 border-l border-border" />}
        <span className="mt-0.5"><AgentLoader phase={current ? step.phase ?? "think" : "done"} showLabel={false} /></span>
        <div className="min-w-0">
          <div className="font-medium">{step.label}</div>
          {step.detail && <p className="mt-1 text-xs text-muted-foreground">{step.detail}</p>}
        </div>
      </li>;
    })}
  </ol>;
}

const formatTemperature = (n: number) => n.toFixed(2).replace(/(\.\d)0$/, "$1");

function Temperature({ value, disabled, onChange }: { value: number; disabled: boolean; onChange: (n: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const readout = useRef<HTMLButtonElement>(null);
  return (
    <div className="grid gap-1">
      <div className="flex h-6 items-center justify-between gap-2">
        <span className="font-medium">Temperature</span>
        {editing ? <input autoFocus aria-label="Temperature value" inputMode="decimal" defaultValue={formatTemperature(value)}
          onFocus={e => e.currentTarget.select()}
          className="h-6 w-14 rounded-[7px] bg-card px-2 text-center tabular-nums ring-1 ring-border focus:outline-primary"
          onKeyDown={e => {
            if (e.key === "Escape" || e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") e.currentTarget.value = formatTemperature(value);
              e.currentTarget.blur();
              requestAnimationFrame(() => readout.current?.focus());
            }
          }}
          onBlur={e => {
            const raw = e.currentTarget.value.trim().replace(",", ".");
            const n = Number(raw);
            if (raw && Number.isFinite(n)) onChange(Math.min(1, Math.max(0, Math.round(n * 100) / 100)));
            setEditing(false);
          }} /> :
          <Button ref={readout} variant="secondary" size="xs" type="button" aria-label={"Edit temperature, " + formatTemperature(value)}
            title="Enter a value from 0 to 1" className="w-14 tabular-nums" disabled={disabled} onClick={() => setEditing(true)}>
            {dragging ? formatTemperature(value) : <Odometer value={value} format={formatTemperature} />}
          </Button>}
      </div>
      <div onGotPointerCapture={() => setDragging(true)} onLostPointerCapture={() => setDragging(false)}>
      <Slider ruler aria-label="Temperature" min={0} max={1} step={0.01} largeStep={0.1}
        value={value} formatValue={formatTemperature} disabled={disabled} onValueChange={onChange} />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        {["Precise", "Balanced", "Creative"].map((label, i) => (
          <Button key={label} type="button" variant="quiet" size="xs" disabled={disabled}
            title={"Set to " + formatTemperature(i / 2)} onClick={() => onChange(i / 2)}>{label}</Button>
        ))}
      </div>
    </div>
  );
}

function Comparison({ current, previous, load }: { current: PlaygroundResult; previous: PlaygroundResult; load: (input: PlaygroundInput) => void }) {
  const longest = Math.max(current.elapsedMs, previous.elapsedMs, 1);
  return <div className="grid grid-cols-2 gap-3 p-0.5 @min-[760px]:gap-4">
    {[current, previous].map((run, i) => (
      <div key={i} className="flex min-w-0 flex-col gap-3 border-border last:border-l last:pl-3 @min-[760px]:last:pl-4">
        <div>
          <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground tabular-nums">
            <span>{i ? "Previous" : "Latest"}</span>
            <span>{(run.elapsedMs / 1000).toFixed(2)} s</span>
          </div>
          <div aria-hidden="true" className="my-2 h-1 overflow-hidden rounded-full bg-muted">
            <div className={i ? "h-full rounded-full bg-muted-foreground" : "h-full rounded-full bg-primary"}
              style={{ width: Math.max(0, run.elapsedMs) / longest * 100 + "%" }} />
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <span className="truncate font-medium">{run.input.model}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">Temp {formatTemperature(run.input.temperature)}</span>
          </div>
        </div>
        <p className="grow whitespace-pre-wrap text-xs @min-[760px]:text-[13px] @min-[760px]:leading-5">{run.output || "Empty response"}</p>
        <Button className="px-1! @max-[460px]:[&_svg]:hidden" type="button" variant="secondary" size="sm" aria-label={i ? "Use previous settings" : "Use latest settings"}
          icon={<Glyph name="reset" />} onClick={() => load(run.input)}>Use settings</Button>
      </div>
    ))}
  </div>;
}

export function AgentPlayground({
  name = "Agent playground", avatar, note, models = ["Default"], samples = [],
  value, defaultValue, initialResult, previousResult, modelDetails, onChange, onRun, renderOutput,
}: AgentPlaygroundProps) {
  const [draft, setDraft] = useState(defaultValue ?? initialResult?.input ?? { model: models[0] ?? "", temperature: 0.4, prompt: "" });
  const input = normalizeInput(value ?? draft, models);
  const [result, setResult] = useState(initialResult);
  const [previous, setPrevious] = useState(previousResult);
  const [view, setView] = useState("output");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pending, setPending] = useState<{ input: PlaygroundInput; steps: PlaygroundStep[] } | null>(null);
  const [notice, setNotice] = useState<"failed" | "stopped" | null>(null);
  const [copy, setCopy] = useState("");
  const active = useRef<AbortController | null>(null);
  const runButton = useRef<HTMLButtonElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  const busy = pending !== null;
  const changed = result && !sameInput(input, result.input);
  const disabled = !input.model || !input.prompt.trim();
  const nextSample = samples.length ? samples[(samples.indexOf(input.prompt) + 1) % samples.length] : undefined;
  useEffect(() => {
    if (!copy) return;
    const timer = setTimeout(() => setCopy(""), 1800);
    return () => clearTimeout(timer);
  }, [copy]);
  const update = (patch: Partial<PlaygroundInput>) => {
    const next = { ...input, ...patch };
    setDraft(next);
    onChange?.(next);
    setNotice(null);
    setCopy("");
  };

  async function run() {
    if (active.current) {
      active.current.abort();
      active.current = null;
      setPending(null);
      setNotice("stopped");
      return;
    }
    if (disabled) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const start = performance.now();
    const steps: PlaygroundStep[] = [];
    const report = (step: PlaygroundStep) => {
      if (signal.aborted || active.current !== controller) return;
      steps.push(step);
      setPending({ input, steps: [...steps] });
    };
    setNotice(null);
    setCopy("");
    setPending({ input, steps: [] });
    setView("output");
    try {
      const output = onRun ? await onRun(input, signal, report) : input.prompt;
      if (!signal.aborted) {
        if (result) setPrevious(result);
        setResult({ input, output, steps, elapsedMs: performance.now() - start });
      }
    } catch {
      if (!signal.aborted) setNotice("failed");
    } finally {
      if (!signal.aborted) {
        active.current = null;
        setPending(null);
      }
    }
  }

  async function copyOutput() {
    if (!result) return;
    try {
      await writeClipboard(result.output);
      setCopy("Copied");
    } catch {
      setCopy("Copy failed");
    }
  }

  const progress = pending?.steps.at(-1)?.label ?? "Running";
  const snapshot = pending ?? result;
  const status = busy ? progress : notice === "failed" ? (result ? "Failed · Last result" : "Run failed. Retry when ready.") : notice === "stopped" ? (result ? "Stopped · Last result" : "Run stopped.") : changed ? "Draft changed" : result ? "Completed" : "Ready";

  return (
    <div onKeyDown={e => {
      if (expanded === null && (e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.nativeEvent.isComposing && !e.repeat) {
        e.preventDefault();
        if (!busy && disabled) return;
        runButton.current?.focus({ preventScroll: true });
        void run();
      }
    }} className="@container w-full min-w-0 overflow-hidden rounded-2xl border border-border bg-card text-[13px] leading-5 text-foreground shadow-xs">
      <MotionStyle />
      <Dialog open={expanded !== null} title="Edit prompt" sheet
        onOpenChange={open => { if (!open) setExpanded(null); }}
        footer={<>
          <Button type="button" variant="secondary" onClick={() => setExpanded(null)}>Cancel</Button>
          <Button type="button" onClick={() => { update({ prompt: expanded ?? "" }); setExpanded(null); }}>Apply</Button>
        </>}>
        <Textarea aria-label="Expanded prompt" minRows={10} resize="none" count="characters"
          value={expanded ?? ""} onChange={event => setExpanded(event.target.value)} />
      </Dialog>
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-4 @min-[480px]:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className="shrink-0">{avatar ?? <Glyph name="model" />}</span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{name}</div>
            <div className="truncate text-xs text-muted-foreground">{note ?? (onRun ? "Connected" : "Local echo")}</div>
          </div>
        </div>
        <Button ref={runButton} type="button" aria-keyshortcuts="Meta+Enter Control+Enter" disabled={!busy && disabled}
          className="min-w-20 @min-[480px]:min-w-32" onClick={run} icon={<Glyph name={busy ? "stop" : "play"} />}
          iconRight={<Kbd size="sm" tone="inverse" className="hidden! @min-[480px]:inline-flex!">⌘ ↵</Kbd>}>
          {busy ? "Stop" : notice === "failed" ? "Retry" : "Run"}
        </Button>
      </div>
      <div className="grid @min-[650px]:grid-cols-[42%_58%]">
        <div className="flex min-w-0 flex-col gap-4 bg-muted/35 p-4 @min-[480px]:px-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">Prompt</span>
            <div className="flex items-center gap-2">
            {nextSample && nextSample !== input.prompt && <Button type="button" size="sm" variant="quiet" disabled={busy}
              icon={<Glyph name="shuffle" />} onClick={() => update({ prompt: nextSample })}>Try another</Button>}
            <Button type="button" size="sm" variant="ghost" icon={<Glyph name="expand" />} aria-label="Expand prompt" title="Expand prompt"
              disabled={busy} onClick={() => setExpanded(input.prompt)} />
            </div>
          </div>
          <Textarea className="-mt-2 h-[144px] leading-5!" resize="none" aria-label="Prompt" disabled={busy}
            placeholder="What should the agent do?" value={input.prompt}
            onChange={e => update({ prompt: e.target.value })} />
          <div className="grid min-w-0 gap-2">
            <span className="font-medium">Model</span>
            <Combobox aria-label="Model" presentation="auto" searchable={models.length > 5}
              options={models.map(model => ({ value: model, label: model, ...modelDetails?.[model] }))}
              icon={<Glyph name="model" />} disabled={busy || !input.model} value={input.model} onValueChange={model => update({ model })} />
          </div>
          <Temperature value={input.temperature} disabled={busy} onChange={temperature => update({ temperature })} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 border-t border-border p-4 @min-[480px]:px-5 @min-[650px]:border-t-0 @min-[650px]:border-l">
          <div className="flex items-center justify-between gap-1">
            <SegmentedControl aria-label="Result view" size="sm" value={view} onValueChange={setView}
              className="min-w-0 @max-[380px]:[&_svg]:hidden @min-[650px]:@max-[700px]:[&_svg]:hidden" options={[
                { value: "output", label: "Output", icon: <Glyph name="output" /> },
                { value: "trace", label: "Trace", icon: <Glyph name="trace" /> },
                { value: "compare", label: "Compare", icon: <Glyph name="compare" /> },
              ]} />
            <Button type="button" size="sm" variant="ghost" aria-label="Copy output" title="Copy output"
              disabled={busy || !result?.output} onClick={copyOutput} icon={<Glyph name={copy === "Copied" ? "check" : "copy"} />} />
          </div>
          <div key={view + (busy ? "-active" : "")} className="h-[276px] @min-[780px]:h-[260px] min-w-0 grow overflow-auto [overflow-wrap:anywhere]">
            {view === "compare" ? (
              busy ? <p className="text-muted-foreground">Waiting for the new result…</p> : result && previous ? <Comparison current={result} previous={previous} load={settings => { update(settings); setView("output"); }} />
                : <p className="text-muted-foreground">Complete two runs to compare their outputs.</p>
            ) : view === "trace" && snapshot ? (
              <div className="grid gap-4">
                {snapshot.steps.length > 0 && <Steps steps={snapshot.steps} running={busy} />}
                <details className="border-t border-border pt-4">
                  <summary className="cursor-pointer font-medium">Prompt · {snapshot.input.model} · {formatTemperature(snapshot.input.temperature)}</summary>
                  <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{snapshot.input.prompt}</p>
                </details>
              </div>
            ) : pending ? (
              <div className="grid h-full place-content-center">
                <AgentLoader phase={pending.steps.at(-1)?.phase ?? "think"} size="xl" label={progress} />
              </div>
            ) : !result ? (
              <div className="grid h-full place-content-center gap-2 text-center text-muted-foreground">
                <span className="mx-auto"><Glyph name="output" /></span>
                {input.model ? "Run a prompt to see the result here." : "Add a model to start."}
              </div>
            ) : !result.output.trim() ? "The model returned an empty response." :
              renderOutput ? renderOutput(result) : <div className="whitespace-pre-wrap">{result.output}</div>}
          </div>
          <div className="flex h-10 items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <span role="status" className="flex min-w-0 items-center gap-1.5">
              {!busy && !notice && !changed && result && <AgentLoader phase="done" showLabel={false} />}
              <span className="[overflow-wrap:anywhere]">{copy || (busy && view === "output" ? "Running" : status)}</span>
            </span>
            {changed && !busy ? (
              <Button type="button" size="xs" variant="ghost" icon={<Glyph name="reset" />} onClick={() => update(result.input)}>Restore</Button>
            ) : result && !busy && !notice && <span className="flex shrink-0 items-center gap-1.5 tabular-nums"><Glyph name="time" />{(result.elapsedMs / 1000).toFixed(2)} s</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
