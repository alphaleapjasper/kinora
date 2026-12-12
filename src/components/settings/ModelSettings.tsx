"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert, Loader2, RefreshCw, Trash2, Upload } from "lucide-react";
import { Badge, Button, cn, inputCls } from "../ui";
import { ConnectForm } from "./ConnectForm";
import { CAPABILITIES, PROVIDERS, getProvider, type Capability } from "@/lib/providers/catalog";
import {
  allConnections,
  connectProvider,
  disconnect,
  loadAccountConnections,
  moveToAccount,
  recheck,
  suggestedModel,
  useModelSettings,
  type Connection,
} from "@/lib/providers/settings";
import { finishOpenRouterConnect } from "@/lib/providers/openrouter-oauth";
import { useAccount, useUI } from "@/lib/store";

const KINORA = "kinora";

/** Settings → Models: who pays for each capability, and the person's connected provider accounts. */
export function ModelSettings() {
  const status = useAccount((s) => s.status);
  const account = useModelSettings((s) => s.account);
  const local = useModelSettings((s) => s.local);
  const connections = useMemo(() => allConnections({ ...useModelSettings.getState(), account, local }), [account, local]);
  const [adding, setAdding] = useState<string | null>(null);
  useOpenRouterCallback();

  useEffect(() => {
    if (status === "signed-in") void loadAccountConnections().catch(() => undefined);
  }, [status]);

  const available = PROVIDERS.filter((p) => p.status === "available");
  const planned = PROVIDERS.filter((p) => p.status === "planned");

  return (
    <div className="h-full overflow-y-auto scroll-thin">
      <div className="mx-auto max-w-[920px] px-8 pb-24 pt-10">
        <h1 className="font-display text-[48px] leading-none text-fog-50">Models</h1>
        <p className="mt-2 max-w-[600px] text-[14.5px] text-fog-400">
          Pay with Kinora credits, or connect your own provider accounts and use the credits you already have there. Kinora adds no markup on your own accounts.
        </p>
        {status !== "signed-in" && (
          <p className="mt-4 rounded-xl border border-amber/20 bg-amber/[0.06] px-4 py-3 text-[13px] text-fog-300">
            Keys you add now stay in this browser. Sign in to keep them encrypted in your account and use them on any device.
          </p>
        )}

        <section className="mt-10">
          <h2 className="text-[13px] font-medium uppercase tracking-wider text-fog-500">Who makes what</h2>
          <div className="mt-3 divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-ink-850">
            {CAPABILITIES.map((c) => (
              <CapabilityRow key={c.id} cap={c.id} label={c.label} noun={c.noun} connections={connections} />
            ))}
          </div>
        </section>

        {connections.length > 0 && (
          <section className="mt-10">
            <h2 className="text-[13px] font-medium uppercase tracking-wider text-fog-500">Your accounts</h2>
            <div className="mt-3 space-y-2">
              {connections.map((c) => (
                <ConnectionRow key={c.id} c={c} signedIn={status === "signed-in"} />
              ))}
            </div>
          </section>
        )}

        <section className="mt-10">
          <h2 className="text-[13px] font-medium uppercase tracking-wider text-fog-500">Connect a provider</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {available.map((p) => (
              <div key={p.id} className={cn("rounded-2xl border bg-ink-850 p-4 transition-colors", adding === p.id ? "border-violet/40 sm:col-span-2" : "border-white/[0.06]")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-fog-50">{p.name}</div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-fog-500">{p.blurb}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.capabilities.map((cap) => (
                        <Badge key={cap}>{CAPABILITIES.find((c) => c.id === cap)?.label}</Badge>
                      ))}
                    </div>
                  </div>
                  {adding !== p.id && (
                    <Button size="sm" onClick={() => setAdding(p.id)}>
                      Connect
                    </Button>
                  )}
                </div>
                {adding === p.id && <ConnectForm provider={p} onCancel={() => setAdding(null)} onDone={(id) => (setAdding(null), routeNewConnection(id))} />}
              </div>
            ))}
          </div>
          <p className="mt-6 text-[12.5px] leading-relaxed text-fog-600">
            Next on the list: {planned.map((p) => p.name).join(", ")}. Most of their models are already reachable through OpenRouter, fal or Replicate.
          </p>
        </section>
      </div>
    </div>
  );
}

/** After a new connection, point the capabilities still on Kinora credits at it, so it starts working at once. */
function routeNewConnection(connectionId: string) {
  const s = useModelSettings.getState();
  const conn = allConnections(s).find((c) => c.id === connectionId);
  const def = conn && getProvider(conn.providerId);
  if (!conn || !def) return;
  for (const cap of def.capabilities) {
    if (s.routes[cap]) continue;
    const model = suggestedModel(connectionId, cap);
    if (model) s.setRoute(cap, { connectionId, model });
  }
}

interface CapabilityRowProps {
  cap: Capability;
  label: string;
  noun: string;
  connections: Connection[];
}

function CapabilityRow({ cap, label, noun, connections }: CapabilityRowProps) {
  const route = useModelSettings((s) => s.routes[cap]);
  const live = useModelSettings((s) => (route ? s.liveModels[route.connectionId]?.[cap] : undefined));
  const setRoute = useModelSettings((s) => s.setRoute);
  const usable = connections.filter((c) => getProvider(c.providerId)?.capabilities.includes(cap));
  const current = route && usable.some((c) => c.id === route.connectionId) ? route : null;
  const conn = current && usable.find((c) => c.id === current.connectionId);
  const def = conn ? getProvider(conn.providerId) : undefined;
  const suggestions = useMemo(() => [...new Set([...(def?.models[cap]?.map((m) => m.id) ?? []), ...(live ?? [])])], [def, cap, live]);

  return (
    <div className="grid grid-cols-[120px_1fr] items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:grid-cols-[140px_220px_1fr]">
      <div>
        <div className="text-[14px] font-medium text-fog-100">{label}</div>
        <div className="text-[11.5px] text-fog-600">{noun}</div>
      </div>
      <select
        aria-label={`${label}: who pays`}
        value={current?.connectionId ?? KINORA}
        onChange={(e) => {
          const id = e.target.value;
          if (id === KINORA) return setRoute(cap, null);
          setRoute(cap, { connectionId: id, model: suggestedModel(id, cap) });
        }}
        className={cn(inputCls, "h-9 cursor-pointer py-0 text-[13px]")}
      >
        <option value={KINORA} className="bg-ink-800">
          Kinora credits
        </option>
        {usable.map((c) => (
          <option key={c.id} value={c.id} className="bg-ink-800">
            My {c.label}
            {c.keyHint ? ` ·${c.keyHint}` : ""}
          </option>
        ))}
      </select>
      <div className="col-span-2 sm:col-span-1">
        {current ? (
          <ModelInput
            key={`${current.connectionId}:${current.model}`}
            label={label}
            listId={`models-${cap}`}
            value={current.model}
            suggestions={suggestions}
            onCommit={(model) => setRoute(cap, { ...current, model })}
          />
        ) : (
          <span className="text-[12.5px] text-fog-500">{usable.length ? (cap === "director" ? "Claude, on Kinora" : "Kinora picks the best model for each shot") : `Connect a provider that offers ${noun} to use your own account`}</span>
        )}
      </div>
    </div>
  );
}

interface ModelInputProps {
  label: string;
  listId: string;
  value: string;
  suggestions: string[];
  onCommit: (model: string) => void;
}

/** Free-text model id with suggestions (catalog plus the provider's live list): model ids change too often to hard-code. */
function ModelInput({ label, listId, value, suggestions, onCommit }: ModelInputProps) {
  const [draft, setDraft] = useState(value);
  return (
    <>
      <input
        aria-label={`${label} model`}
        list={listId}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft.trim() !== value && onCommit(draft.trim())}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        placeholder="Model id"
        className={cn(inputCls, "h-9 font-mono text-[12.5px]", !draft.trim() && "border-danger/50")}
        spellCheck={false}
      />
      <datalist id={listId}>
        {suggestions.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
    </>
  );
}

function ConnectionRow({ c, signedIn }: { c: Connection; signedIn: boolean }) {
  const check = useModelSettings((s) => s.checks[c.id]);
  const [busy, setBusy] = useState<"test" | "move" | "remove" | null>(null);
  const def = getProvider(c.providerId);
  const ok = check ? check.ok : c.status === "ok";
  const run = async (what: "test" | "move" | "remove") => {
    setBusy(what);
    try {
      if (what === "test") {
        const t = await recheck(c.id);
        useUI.getState().toast({ tone: t.ok ? "success" : "error", title: t.ok ? `${c.label} works` : `${c.label} failed`, body: t.balance ?? t.message });
      } else if (what === "move") {
        await moveToAccount(c.id);
        useUI.getState().toast({ tone: "success", title: `${c.label} saved to your account`, body: "The key is now encrypted on Kinora's server and removed from this browser." });
      } else {
        await disconnect(c.id);
        useUI.getState().toast({ tone: "info", title: `${c.label} disconnected`, body: "If the key might have leaked, revoke it at the provider too." });
      }
    } catch (e) {
      useUI.getState().toast({ tone: "error", title: "That didn't work", body: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-850 px-4 py-3">
      {ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-mint" /> : <CircleAlert className="h-4 w-4 shrink-0 text-danger" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[14px] text-fog-100">
          {c.label}
          {c.keyHint && <span className="font-mono text-[11.5px] text-fog-600">…{c.keyHint}</span>}
          <Badge tone={c.where === "account" ? "mint" : "amber"}>{c.where === "account" ? "Account" : "This browser"}</Badge>
        </div>
        <div className="truncate text-[12px] text-fog-500">
          {check?.balance ? `${check.balance} · ` : ""}
          {(!ok && (check?.message ?? c.lastError)) || def?.capabilities.map((cap) => CAPABILITIES.find((x) => x.id === cap)?.label).join(", ")}
        </div>
      </div>
      <Button size="sm" variant="ghost" onClick={() => void run("test")} disabled={busy !== null} aria-label={`Test ${c.label}`}>
        {busy === "test" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Test
      </Button>
      {signedIn && c.where === "browser" && (
        <Button size="sm" variant="ghost" onClick={() => void run("move")} disabled={busy !== null}>
          <Upload className="h-3.5 w-3.5" /> Save to account
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => void run("remove")} disabled={busy !== null} aria-label={`Disconnect ${c.label}`}>
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

/** Finish "Connect with OpenRouter" when OpenRouter sends the person back here with a code. */
function useOpenRouterCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const status = useAccount((s) => s.status);
  useEffect(() => {
    if (!params.get("code") || status === "loading") return;
    const current = new URLSearchParams(params.toString());
    router.replace("/settings", { scroll: false });
    void (async () => {
      try {
        const key = await finishOpenRouterConnect(current);
        if (!key) return;
        const { id, test } = await connectProvider({ providerId: "openrouter", key, via: "oauth" });
        routeNewConnection(id);
        useUI.getState().toast({ tone: "success", title: "OpenRouter connected", body: test.balance ?? test.message });
      } catch (e) {
        useUI.getState().toast({ tone: "error", title: "Couldn't connect OpenRouter", body: e instanceof Error ? e.message : undefined });
      }
    })();
  }, [params, router, status]);
}
