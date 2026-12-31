"use client";

import { Loader2, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useActionState, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { completeSignUpAction, resendSignUpCodeAction, startSignUpAction, type SignUpState } from "@/lib/auth/actions";
import { DISTRICTS } from "@/lib/auth/fields";
import { useMessage, useT } from "@/lib/i18n/client";
import { Field } from "./field";
import { FormAlert } from "./form-alert";
import { PasswordInput } from "./password-input";

/**
 * Two steps (plan 0001 D-26): the details, then the code texted to the mobile.
 * The details (password included) stay in this component's memory between the
 * steps and are sent again with the code; they are never put into the page.
 */
export function RegisterForm({ examYears }: { examYears: string[] }) {
  const details = useRef<FormData | null>(null);
  const t = useT();
  const r = t.auth.register;
  const [start, startAction, starting] = useActionState<SignUpState, FormData>(startSignUpAction, {});
  const [done, completeAction, completing] = useActionState<SignUpState, FormData>(completeSignUpAction, {});
  const [editing, setEditing] = useState(false);
  const [mobile, setMobile] = useState("");
  // The step submitted last decides what shows: completing can send the student back to the details.
  const [last, setLast] = useState<"start" | "done">("start");
  const latest = last === "done" ? done : start;
  const onCodeStep = latest.step === "code" && !editing;

  if (onCodeStep) {
    return (
      <CodeStep
        state={latest}
        pending={completing}
        mobile={mobile}
        onSubmit={(fd) => {
          setLast("done");
          for (const [k, v] of details.current ?? []) if (!fd.has(k)) fd.set(k, v);
          completeAction(fd);
        }}
        onChangeNumber={() => setEditing(true)}
      />
    );
  }

  const err = latest.fieldErrors ?? {};
  const v = latest.values ?? {};
  return (
    // key resets uncontrolled fields to the returned values after each submit
    <form
      key={JSON.stringify(v) + String(editing)}
      action={(fd) => {
        details.current = fd;
        setMobile(String(fd.get("mobile") ?? ""));
        setLast("start");
        setEditing(false);
        startAction(fd);
      }}
      className="space-y-4"
      noValidate
    >
      <FormAlert message={latest.step === "details" || !latest.step ? latest.error : undefined} />
      <Field id="name" label={r.name} error={err.name}>
        <Input id="name" name="name" autoComplete="name" defaultValue={v.name} aria-invalid={Boolean(err.name)} className="h-12 bg-background" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="mobile" label={r.mobile} error={err.mobile} hint={r.mobileHint}>
          <Input id="mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={v.mobile} aria-invalid={Boolean(err.mobile)} className="h-12 bg-background" required />
        </Field>
        <Field id="email" label={r.email} error={err.email}>
          <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" defaultValue={v.email} aria-invalid={Boolean(err.email)} className="h-12 bg-background" />
        </Field>
      </div>
      <Field id="password" label={t.auth.password} error={err.password} hint={t.auth.passwordHint}>
        <PasswordInput id="password" name="password" autoComplete="new-password" aria-invalid={Boolean(err.password)} required />
      </Field>
      <Field id="school" label={r.school} error={err.school}>
        <Input id="school" name="school" autoComplete="organization" placeholder={r.schoolPh} defaultValue={v.school} aria-invalid={Boolean(err.school)} className="h-12 bg-background" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="district" label={r.district} error={err.district}>
          <NativeSelect id="district" name="district" defaultValue={v.district ?? ""} aria-invalid={Boolean(err.district)} className="h-12 bg-background" required>
            <option value="" disabled>{r.chooseDistrict}</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="examYear" label={r.examYear} error={err.examYear}>
          <NativeSelect id="examYear" name="examYear" defaultValue={v.examYear ?? ""} aria-invalid={Boolean(err.examYear)} className="h-12 bg-background" required>
            <option value="" disabled>{r.chooseYear}</option>
            {examYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Button type="submit" className="h-12 w-full text-base" disabled={starting}>
        {starting && <Loader2 className="animate-spin" />} {r.continue}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {r.already}{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">{r.login}</Link>
      </p>
    </form>
  );
}

function CodeStep({
  state,
  pending,
  mobile,
  onSubmit,
  onChangeNumber,
}: {
  state: SignUpState;
  pending: boolean;
  mobile: string;
  onSubmit: (fd: FormData) => void;
  onChangeNumber: () => void;
}) {
  const [resending, startResend] = useTransition();
  const t = useT();
  const tm = useMessage();
  const r = t.auth.register;
  return (
    <form action={onSubmit} className="space-y-4" noValidate>
      <div className="flex gap-3 rounded-xl bg-secondary/70 p-4 text-sm">
        <MessageSquareText className="mt-0.5 size-5 shrink-0 text-primary" />
        <p>
          {r.sentBefore} <span className="font-semibold">{state.sentTo}</span>{r.sentAfter}
        </p>
      </div>
      <FormAlert message={state.error} />
      <Field id="code" label={t.auth.codeLabel} error={state.fieldErrors?.code}>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          placeholder="123456"
          aria-invalid={Boolean(state.fieldErrors?.code)}
          className="h-14 bg-background text-center font-mono text-xl tracking-[0.4em]"
          autoFocus
          required
        />
      </Field>
      <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {r.create}
      </Button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={onChangeNumber} className="text-muted-foreground hover:text-foreground hover:underline">
          {r.change}
        </button>
        <button
          type="button"
          disabled={resending}
          onClick={() =>
            startResend(async () => {
              const res = await resendSignUpCodeAction(mobile);
              if (res.error) toast.error(tm(res.error));
              else toast.success(r.resent);
            })
          }
          className="font-medium text-primary hover:underline disabled:opacity-50"
        >
          {resending ? r.sending : r.resend}
        </button>
      </div>
    </form>
  );
}
