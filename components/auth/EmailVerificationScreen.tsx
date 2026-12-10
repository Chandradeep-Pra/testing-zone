"use client";

import { useEffect, useRef, useState } from "react";
import { sendVerificationEmail, verificationResendSeconds } from "@/lib/urologics-auth";

export function EmailVerificationScreen({ uid, email, checking, checkMessage, onCheck, onSignOut }: {
  uid: string; email: string; checking: boolean; checkMessage: string;
  onCheck: () => void; onSignOut: () => void;
}) {
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(() => verificationResendSeconds(uid));
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState("");
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const timer = window.setInterval(() => setCooldown(verificationResendSeconds(uid)), 1000);
    return () => { alive.current = false; window.clearInterval(timer); };
  }, [uid]);

  async function send() {
    if (lock.current || checking || cooldown > 0) return;
    lock.current = true;
    setSending(true);
    setSendError("");
    setSent(false);
    try {
      const result = await sendVerificationEmail(uid);
      if (alive.current) { setCooldown(result.retryAfter); setSent(result.sent); }
    } catch (error) {
      if (alive.current) setSendError(error instanceof Error ? error.message : "We couldn't send the email. Please try again.");
    } finally {
      lock.current = false;
      if (alive.current) setSending(false);
    }
  }

  return <main className="grid min-h-dvh place-items-center px-4 py-8">
    <section className="urologics-panel w-full max-w-md p-7" aria-labelledby="verify-heading">
      <h1 id="verify-heading" className="text-2xl font-semibold">Verify your email to continue</h1>
      <p className="mt-3 text-sm leading-6">Request a verification link for <strong className="break-all">{email}</strong>. Open it in your email, then return here and select “I&apos;ve verified”.</p>
      <p role="status" className="mt-3 text-sm">{sent ? "Verification email sent. Check your inbox and spam folder for the link." : ""}</p>
      {sendError && <p role="alert" className="mt-3 text-sm">{sendError}</p>}
      <p role="status" className="mt-3 text-sm">{checkMessage}</p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" className="urologics-button-primary" disabled={sending || checking || cooldown > 0} onClick={() => void send()}>
          {sending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : sent ? "Resend verification email" : "Send verification email"}
        </button>
        <button type="button" className="text-sm underline" disabled={checking || sending} onClick={onCheck}>{checking ? "Checking…" : "I've verified"}</button>
        <button type="button" className="text-sm underline" onClick={onSignOut}>Use another account</button>
      </div>
    </section>
  </main>;
}
