"use client";
/** @flow slug="sign-up-and-set-up" */

/**
 * Sign up and set up: the Auth Card in sign-up mode (email, then a code), the Setup Wizard once the code checks
 * out, then the Onboarding Checklist on the first screen. Wire `onSendCode` and `onVerify` to your auth backend,
 * `onFinishSetup` to save the wizard's answers, and keep `checklist[].done` in step with your data.
 * Steps and states: https://ui.knowns.dev/flows/sign-up-and-set-up
 */
import { useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { AuthCard } from "../blocks/auth/auth-card";
import type { AuthMode, AuthResult } from "../blocks/auth/auth-utils";
import { SetupWizard, type WizardReview, type WizardStep } from "../blocks/setup/setup-wizard";
import { OnboardingChecklist, type ChecklistStep } from "../blocks/onboarding/onboarding-checklist";

export type SignUpAndSetUpStage = "sign-up" | "setup" | "checklist";

export interface SignUpAndSetUpFlowProps {
  /** Sends the sign-up code. `name` is set when the person typed one. */
  onSendCode: (email: string, extra: { mode: AuthMode; name?: string }) => Promise<AuthResult>;
  /** Checks the code. On { ok: true } the flow moves to setup. */
  onVerify: (email: string, code: string) => Promise<AuthResult>;
  /** "code" (default) or "both": a code and a link in the same email. */
  delivery?: "code" | "both";
  /** The terms line under the sign-up button. */
  terms?: ReactNode;
  /** An error on the email step from the start, e.g. an expired link. */
  initialError?: string;
  /** The wizard's steps: your own fields, each with an optional `validate`. */
  setupSteps: WizardStep[];
  /** A review screen after the last step. */
  review?: WizardReview;
  /** Saves the answers. When it resolves the flow moves to the checklist. */
  onFinishSetup?: () => void | Promise<void>;
  /** The wizard screen to open on (the review screen is `setupSteps.length`). */
  defaultSetupStep?: number;
  /** First-run steps. You own `done`. */
  checklist: ChecklistStep[];
  checklistTitle?: ReactNode;
  onStepAction?: (id: string) => void;
  onDismiss?: () => void;
  /** Shown when every checklist step is done. */
  completeTitle?: ReactNode;
  completeDescription?: ReactNode;
  /** Controlled stage. Leave it out and the flow keeps its own. */
  stage?: SignUpAndSetUpStage;
  defaultStage?: SignUpAndSetUpStage;
  onStageChange?: (stage: SignUpAndSetUpStage) => void;
  className?: string;
}

/** Create the account, answer a few questions, land on a checklist. */
export function SignUpAndSetUpFlow({
  onSendCode,
  onVerify,
  delivery = "code",
  terms,
  initialError,
  setupSteps,
  review,
  onFinishSetup,
  defaultSetupStep,
  checklist,
  checklistTitle,
  onStepAction,
  onDismiss,
  completeTitle,
  completeDescription,
  stage: stageProp,
  defaultStage = "sign-up",
  onStageChange,
  className,
}: SignUpAndSetUpFlowProps) {
  const [own, setOwn] = useState<SignUpAndSetUpStage>(defaultStage);
  const stage = stageProp ?? own;
  const go = (s: SignUpAndSetUpStage) => {
    setOwn(s);
    onStageChange?.(s);
  };

  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-3", className)}>
      {stage === "sign-up" ? (
        <AuthCard
          mode="sign-up"
          delivery={delivery}
          providers={[]}
          terms={terms}
          initialError={initialError}
          onSendCode={onSendCode}
          onVerify={async (email, code) => {
            const r = await onVerify(email, code);
            if (r.ok) go("setup");
            return r;
          }}
        />
      ) : stage === "setup" ? (
        <SetupWizard
          className="max-w-[640px]"
          aria-label="Set up your workspace"
          steps={setupSteps}
          review={review}
          defaultCurrent={defaultSetupStep}
          finishLabel="Finish setup"
          onFinish={async () => {
            await onFinishSetup?.();
            go("checklist");
          }}
        />
      ) : (
        <OnboardingChecklist
          className="w-full max-w-[420px]"
          steps={checklist}
          title={checklistTitle}
          onStepAction={onStepAction}
          onDismiss={onDismiss}
          completeTitle={completeTitle}
          completeDescription={completeDescription}
        />
      )}
    </div>
  );
}

export default SignUpAndSetUpFlow;
