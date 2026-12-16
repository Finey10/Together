"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, MessageCircle, RefreshCw, Send, Trash2, Video } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { DiscordInviteSchema, MessageSchema, type SquadMessage } from "@/lib/validation/chat";
import { ChatText } from "./ChatText";
import { mergeMessages, watchMessages, type ChatState } from "./poll";

const primary = "inline-flex items-center justify-center gap-2 rounded-full bg-[#263042] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E2736] disabled:opacity-50 dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]";
const field = "w-full rounded-xl border border-(--color-border) bg-[#F8FAFC] px-3 py-2.5 text-sm dark:bg-[#0B0F17]";
const secondary = "inline-flex items-center justify-center gap-1.5 text-xs font-bold hover:underline disabled:opacity-50";
const labels = { loading: "Loading…", connected: "Members only", retrying: "Reconnecting…", denied: "Access unavailable" };

function SquadLinks({ base, owner, discord, onSave }: {
  base: string; owner: boolean; discord: string | null; onSave: (link: string | null) => void;
}) {
  const { pushToast } = useToast();
  const [busy, setBusy] = useState(false);

  async function update(kind: "call" | "discord", link?: string | null) {
    if (kind === "call" && !window.confirm("Create a new call link for future calls? Existing Jitsi rooms may stay open.")) return;
    if (link && !DiscordInviteSchema.safeParse(link).success) {
      pushToast("Enter an HTTPS invite from discord.gg or discord.com/invite.", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(base + "/" + kind, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: kind === "discord" ? JSON.stringify({ discordInviteLink: link }) : undefined,
      });
      if (!res.ok) throw new Error();
      if (kind === "discord") onSave(link ?? null);
      pushToast(kind === "call" ? "New call link ready." : link ? "Discord invite saved." : "Discord invite removed.", "success");
    } catch {
      pushToast("Couldn’t update the squad link. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="card-surface space-y-4 p-4 sm:p-5">
      <h3 className="text-xs font-extrabold uppercase tracking-wider">Squad links</h3>
      <form method="post" action={base + "/call"} target="_blank" rel="noopener noreferrer">
        <button className={primary + " w-full"}><Video className="size-4" /> Start voice/video call</button>
        <p className="mt-2 text-xs text-(--color-muted)">Opens your squad’s Jitsi room in a new tab.</p>
      </form>
      {discord && (
        <a href={discord} target="_blank" rel="noopener noreferrer"
          className="pill-steel flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold">
          Join our Discord <ArrowUpRight className="size-4" />
        </a>
      )}
      {owner && (
        <details className="border-t border-(--color-border) pt-3 text-xs">
          <summary className="cursor-pointer font-bold">Manage links</summary>
          <button type="button" className={secondary + " mt-4"} disabled={busy} onClick={() => update("call")}>
            <RefreshCw className="size-3.5" /> Regenerate call link
          </button>
          <form className="mt-4 space-y-2" onSubmit={event => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("invite");
            void update("discord", String(value ?? "").trim() || null);
          }}>
            <label className="grid gap-2 font-semibold">Discord invite link
              <input key={discord} type="url" name="invite" defaultValue={discord ?? ""} maxLength={512}
                placeholder="https://discord.gg/…" className={field} />
            </label>
            <div className="flex items-center gap-3">
              <button disabled={busy} className={primary}>Save invite</button>
              {discord && <button type="button" disabled={busy} className={secondary} onClick={() => update("discord", null)}>Remove</button>}
            </div>
          </form>
        </details>
      )}
    </aside>
  );
}

export function ChatClient({ squadId, userId, owner }: { squadId: string; userId: string; owner: boolean }) {
  const base = "/api/squads/" + squadId;
  const endpoint = base + "/messages";
  const { pushToast } = useToast();
  const [messages, setMessages] = useState<SquadMessage[]>([]);
  const [state, setState] = useState<ChatState>("loading");
  const [discord, setDiscord] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  useEffect(() => watchMessages(endpoint, (incoming, link) => {
    setMessages(previous => mergeMessages(previous, incoming));
    setDiscord(link);
  }, setState), [endpoint]);

  useEffect(() => {
    if (pinned.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        pushToast(data.error ?? "Couldn’t send message.", "error");
        return;
      }
      const sent = MessageSchema.parse(data.message);
      pinned.current = true;
      setMessages(previous => mergeMessages(previous, [sent]));
      setDraft(current => current === draft ? "" : current);
    } catch {
      pushToast("Couldn’t confirm delivery. Check the chat before retrying.", "error");
    } finally {
      setSending(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this message for everyone?")) return;
    try {
      const response = await fetch(endpoint + "/" + id, { method: "DELETE" });
      if (!response.ok) throw new Error();
      const deleted = MessageSchema.parse((await response.json()).message);
      setMessages(previous => mergeMessages(previous, [deleted]));
    } catch {
      pushToast("Couldn’t delete the message.", "error");
    }
  }

  if (state === "denied") return <p role="alert">Chat access is unavailable. Check your sign-in and squad membership.</p>;
  return (
    <div className="grid items-start gap-5 text-(--color-charcoal) xl:grid-cols-[minmax(0,1fr)_280px]">
      <section className="card-surface min-w-0 overflow-hidden" aria-labelledby="chat-title">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--color-border) px-5 py-4">
          <h2 id="chat-title" className="flex items-center gap-2 text-lg font-extrabold">
            <MessageCircle className="size-5" /> Squad chat
          </h2>
          <span role="status" className="text-xs text-(--color-muted)">{labels[state]}</span>
        </div>
        <div role="log" aria-label="Squad messages" ref={log} tabIndex={0}
          className="h-[clamp(18rem,47dvh,36rem)] space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5"
          onScroll={e => {
            const box = e.currentTarget;
            pinned.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
          }}>
          {state === "connected" && !messages.length && (
            <div className="grid h-full place-content-center justify-items-center gap-2 text-center">
              <MessageCircle className="mb-1 size-9 text-(--color-steel-dark)" />
              <p className="font-bold">Start the conversation</p>
              <p className="text-sm text-(--color-muted)">Ask a question or share a study link.</p>
            </div>
          )}
          {messages.map(m => {
            const mine = m.user_id === userId;
            return (
              <article key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <div className="mb-1 flex max-w-full items-center gap-2 text-[11px] text-(--color-muted)">
                  <strong className="truncate text-xs text-(--color-charcoal)">{m.display_name}{mine && " (you)"}</strong>
                  <time dateTime={m.created_at} className="shrink-0" title={new Date(m.created_at).toLocaleString()}>
                    {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </time>
                  {!m.deleted && (owner || mine) && (
                    <button type="button" aria-label={"Delete message from " + m.display_name}
                      onClick={() => remove(m.id)} className="rounded p-1 hover:text-red-600 dark:hover:text-red-300">
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
                <p className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere ${mine ? "rounded-tr-sm bg-(--color-steel-light)" : "rounded-tl-sm bg-(--color-canvas)"}`}>
                  {m.deleted ? <em className="text-(--color-muted)">Message deleted</em> : <ChatText text={m.text} />}
                </p>
              </article>
            );
          })}
        </div>
        <form onSubmit={submit} className="border-t border-(--color-border) p-3 sm:p-4">
          <textarea required rows={2} value={draft} maxLength={1000} onChange={e => setDraft(e.target.value)}
            placeholder="Message your squad…" aria-label="Message your squad" className={field + " resize-y"}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }} />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs tabular-nums text-(--color-muted)">{draft.length}/1000 <span className="hidden sm:inline">· Shift + Enter for a new line</span></span>
            <button className={primary} disabled={sending || !draft.trim()}>
              {sending ? "Sending…" : "Send"} <Send className="size-3.5" />
            </button>
          </div>
        </form>
      </section>
      <SquadLinks base={base} owner={owner} discord={discord} onSave={setDiscord} />
    </div>
  );
}
