"use client";

import { useState } from "react";
import { ExternalLink, KeyRound, Loader2 } from "lucide-react";
import { Button, Field, cn, inputCls } from "../ui";
import type { ProviderDef } from "@/lib/providers/catalog";
import { connectProvider } from "@/lib/providers/settings";
import { startOpenRouterConnect } from "@/lib/providers/openrouter-oauth";
import { useUI } from "@/lib/store";

interface ConnectFormProps {
  provider: ProviderDef;
  onDone: (connectionId: string) => void;
  onCancel: () => void;
}

/** Paste a key (tested before it's saved), or sign in with the provider where it supports that. */
export function ConnectForm({ provider, onDone, onCancel }: ConnectFormProps) {
  const [key, setKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsKey = !provider.baseUrlEditable;
  const canSubmit = !busy && (needsKey ? key.trim().length > 0 : baseUrl.trim().length > 8);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const { id, test } = await connectProvider({ providerId: provider.id, key, baseUrl: provider.baseUrlEditable ? baseUrl : undefined });
      useUI.getState().toast({ tone: "success", title: `${provider.name} connected`, body: test.balance ?? test.message });
      onDone(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't connect.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-white/[0.06] bg-ink-900/70 p-4">
      {provider.auth === "oauth_or_key" && (
        <>
          <Button type="button" variant="primary" className="w-full" onClick={() => void startOpenRouterConnect()}>
            Connect with {provider.name}
          </Button>
          <div className="text-center text-[11px] text-fog-600">or paste a key</div>
        </>
      )}
      {provider.baseUrlEditable && (
        <Field label="Server address" hint="ends in /v1">
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.together.xyz/v1" className={inputCls} autoComplete="off" spellCheck={false} />
        </Field>
      )}
      <Field label={provider.keyLabel}>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fog-600" />
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={provider.keyPlaceholder}
            className={cn(inputCls, "pl-8 font-mono text-[13px]")}
            autoComplete="off"
            spellCheck={false}
            autoFocus={provider.auth !== "oauth_or_key" && !provider.baseUrlEditable}
          />
        </div>
      </Field>
      {error && (
        <p className="text-[12.5px] text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={!canSubmit}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {busy ? "Checking…" : "Test and connect"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <a href={provider.keyUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-[12px] text-fog-500 hover:text-fog-200">
          Get a key <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </form>
  );
}
