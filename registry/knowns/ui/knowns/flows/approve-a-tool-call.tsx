"use client";
/** @flow slug="approve-a-tool-call" */

/**
 * Approve a tool call: the agent's plan (Agent Plan) is approved first, then its tool calls run (Tool Call Card) until
 * one needs a person (Approval Prompt); the run goes on after Approve or Deny. Wire `onApprovePlan` and `onDecision`
 * to your agent runtime and feed back `steps`, `calls` and `approvals` as the run moves.
 * Steps and states: https://ui.knowns.dev/flows/approve-a-tool-call
 */
import { useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import type { Actor, Approval, ApprovalDecision, Span } from "@/registry/knowns/lib/knowns/types";
import { AgentPlan, type PlanStep } from "../agent-plan/agent-plan";
import { ToolCallCard } from "../tool-call-card/tool-call-card";
import { ApprovalPrompt } from "../approval-prompt/approval-prompt";

export type ApproveAToolCallStage = "plan" | "run";

export interface ApproveAToolCallFlowProps {
  /** The plan, in order. Its step states follow the run. */
  steps: PlanStep[];
  /** What the plan is for, under its title. */
  goal?: ReactNode;
  /** The agent and its tools, for names and icons. */
  actors: Actor[];
  /** The tool calls so far, oldest first. A call with no outcome is running. */
  calls: Span[];
  /** Requests waiting on the person, and the ones already decided. */
  approvals: Approval[];
  /** The person approved the plan: start the run. */
  onApprovePlan?: () => void;
  /** Shows Edit plan next to Approve plan. */
  onEditPlan?: () => void;
  /** Approve or Deny on a request. The flow shows the answer at once; send it to the run. */
  onDecision?: (approval: Approval, decision: ApprovalDecision) => void;
  /** Adds Edit to a request: change the proposal before deciding. */
  onEditRequest?: (approval: Approval) => void;
  /** Shows Retry on a failed call. */
  onRetry?: (call: Span) => void;
  /** Replaces the code block under a request: a diff, a cost line. */
  renderDetail?: (approval: Approval) => ReactNode;
  /** Controlled stage. Leave it out and the flow keeps its own. */
  stage?: ApproveAToolCallStage;
  defaultStage?: ApproveAToolCallStage;
  onStageChange?: (stage: ApproveAToolCallStage) => void;
  className?: string;
}

/** Approve the plan, watch the calls, answer the one that needs you, and the run goes on. */
export function ApproveAToolCallFlow({ steps, goal, actors, calls, approvals, onApprovePlan, onEditPlan, onDecision, onEditRequest, onRetry, renderDetail, stage: stageProp, defaultStage = "plan", onStageChange, className }: ApproveAToolCallFlowProps) {
  const [own, setOwn] = useState<ApproveAToolCallStage>(defaultStage);
  const stage = stageProp ?? own;
  const go = (s: ApproveAToolCallStage) => {
    setOwn(s);
    onStageChange?.(s);
  };
  // Answers given here show at once, before the host sends the request back decided.
  const [answers, setAnswers] = useState<Record<string, { decision: ApprovalDecision; at: number }>>({});
  const shown = approvals.map((a) => (a.decision || !answers[a.id] ? a : { ...a, decision: answers[a.id]!.decision, decidedAt: answers[a.id]!.at }));

  if (stage === "plan") {
    return (
      <div className={cn("flex min-w-0 flex-col gap-3", className)}>
        <AgentPlan
          steps={steps}
          goal={goal}
          onApprove={() => {
            onApprovePlan?.();
            go("run");
          }}
          onEdit={onEditPlan}
        />
      </div>
    );
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      <AgentPlan steps={steps} goal={goal} defaultCollapsed />
      {calls.length > 0 && (
        <div className="flex flex-col gap-0.5 rounded-xl border border-border bg-card p-1">
          {calls.map((c) => (
            <ToolCallCard key={c.id} span={c} actors={actors} onRetry={onRetry} />
          ))}
        </div>
      )}
      <ApprovalPrompt
        approvals={shown}
        actors={actors}
        renderDetail={renderDetail}
        onEdit={onEditRequest}
        onDecision={(a, d) => {
          setAnswers((x) => ({ ...x, [a.id]: { decision: d, at: Date.now() } }));
          onDecision?.(a, d);
        }}
      />
    </div>
  );
}

export default ApproveAToolCallFlow;
