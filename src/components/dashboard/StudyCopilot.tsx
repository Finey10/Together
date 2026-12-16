"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, FileText, Library, Loader2, LockKeyhole, Sparkles, Upload } from "lucide-react";
import { CopilotResponseSchema, type Card, type CopilotResponse } from "@/ai/schemas/copilot";

interface Space { id: string; name: string; exam_date: string | null }
const field = "w-full min-w-0 rounded-xl border border-(--color-border) bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium dark:bg-[#0B0F17] dark:[color-scheme:dark]";
const button = "inline-flex items-center justify-center gap-2 rounded-full bg-[#263042] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1E2736] disabled:opacity-60 dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]";
const icons = { coach: Sparkles, paper: FileText, explainer: BookOpen, resource: Library };

function VideoLinks({ card }: { card: Extract<Card, { agent: "resource" }> }) {
  return card.details?.map(group => (
    <div key={group.topic} className="mt-3 space-y-2">
      <h4 className="text-xs font-bold">{group.topic}</h4>
      {group.searchLink && (
        <a href={group.searchLink.url} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4 dark:text-[#99C2EC]">
          {group.searchLink.title} <ArrowUpRight className="size-3.5" />
        </a>
      )}
      {group.videos.map(video => (
        <a key={video.videoId} href={video.url} target="_blank" rel="noopener noreferrer"
          className="group flex items-start gap-3 rounded-xl border border-(--color-border) p-2 transition hover:bg-(--color-steel-light)">
          <span className="relative w-24 shrink-0 overflow-hidden rounded-lg sm:w-28">
            <Image src={video.thumbnail} width={160} height={90} alt="" referrerPolicy="no-referrer"
              className="aspect-video w-full object-cover" />
            <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 text-[10px] font-bold tabular-nums text-white">
              {video.duration}
            </span>
          </span>
          <span className="min-w-0 text-xs leading-snug">
            <span className="line-clamp-2 font-bold group-hover:underline">{video.title}</span>
            <span className="mt-1 block text-(--color-muted)">{video.channel}</span>
            <span className="mt-1 block">{video.whyItHelps}</span>
          </span>
          <ArrowUpRight aria-hidden className="ml-auto size-4 shrink-0" />
        </a>
      ))}
    </div>
  ));
}

function Details({ card }: { card: Card }) {
  if (card.agent === "resource" && card.details?.every(group => !group.videos.length)) {
    return <VideoLinks card={card} />;
  }
  if (!card.details || (Array.isArray(card.details) && !card.details.length)) return null;
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-xs font-bold dark:text-[#99C2EC]">More details</summary>
      <div className="mt-3 space-y-3 text-sm leading-relaxed">
        {card.agent === "resource" && <VideoLinks card={card} />}
        {card.agent === "coach" && <p>{card.details}</p>}
        {card.agent === "paper" && card.details.map((item, index) => (
          <fieldset key={item.id} className="space-y-1 border-t border-(--color-border) pt-2">
            <legend className="font-semibold">{index + 1}. {item.question}</legend>
            {item.options.map(option => (
              <label key={option.id} className="flex cursor-pointer items-baseline gap-2">
                <input type="radio" name={item.id} value={option.id} />
                {option.id}. {option.text}
              </label>
            ))}
            <p className="pt-1 text-xs text-(--color-muted)">
              {item.source.fileName} · p. {item.source.pageNumber} · {item.status === "needs_review" ? "Needs review" : "Verified"}
            </p>
          </fieldset>
        ))}
        {card.agent === "explainer" && (
          <>
            <p>{card.details.sentences.join(" ")}</p>
            <ul className="list-disc space-y-1 pl-5">{card.details.keyPoints.map((point, i) => <li key={i}>{point}</li>)}</ul>
            <p><strong>Example</strong> · {card.details.example}</p>
            <p><strong>Memory trick</strong> · {card.details.memoryTrick}</p>
            {card.sources.map((source, i) => (
              <p key={i} className="text-xs text-(--color-muted)">{source.fileName} · p. {source.pageNumber}</p>
            ))}
          </>
        )}
      </div>
    </details>
  );
}

export function CopilotResults({ result }: { result: CopilotResponse }) {
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-live="polite">
      {result.cards.map(card => {
        const Icon = icons[card.agent];
        const busy = card.status === "loading";
        return (
          <article key={card.agent} aria-busy={busy}
            className={`min-w-0 rounded-2xl border border-(--color-border) p-4 wrap-anywhere ${card.agent === "coach" ? "bg-(--color-steel-light) sm:col-span-2" : "bg-(--color-surface)"}`}>
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4 shrink-0" />}
              {card.title}
            </h3>
            <p className={`mt-1 text-xs leading-relaxed ${card.status === "error" ? "text-red-700 dark:text-red-300" : "text-(--color-muted)"}`}>
              {card.summary}
            </p>
            {card.agent === "coach" && result.focus.length > 0 && (
              <ol className="mt-3 divide-y divide-(--color-border)">
                {result.focus.map((item, i) => (
                  <li key={i} className="flex items-baseline gap-3 py-2 first:pt-0">
                    <span className="text-xs font-bold text-(--color-muted)">0{i + 1}</span>
                    <div className="flex flex-1 flex-wrap justify-between gap-x-4 gap-y-1">
                      <div><strong className="text-sm">{item.title}</strong>
                        <p className="text-xs text-(--color-muted)">{item.reason}</p>
                      </div>
                      <p className="text-xs font-semibold">{item.action}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <Details card={card} />
          </article>
        );
      })}
    </div>
  );
}

export function StudyCopilot({ squads }: { squads: Space[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [personal, setPersonal] = useState<Space>();
  const spaces = personal && !squads.some(s => s.id === personal.id) ? [personal, ...squads] : squads;
  const space = spaces.find(s => s.id === selected) ?? spaces[0];
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CopilotResponse>();

  async function createSpace() {
    setRunning(true);
    setError("");
    try {
      const res = await fetch("/api/squads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Personal space", subject: "Independent study" }),
      });
      if (!res.ok) throw new Error();
      const { squad } = await res.json();
      setPersonal(squad);
      setSelected(squad.id);
      router.refresh();
    } catch {
      setError("Couldn’t create your space. Please try again.");
    } finally {
      setRunning(false);
    }
  }

  async function ask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!space) return;
    const form = new FormData(event.currentTarget);
    setRunning(true);
    setError("");
    setResult(undefined);
    try {
      const response = await fetch(`/api/squads/${space.id}/copilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({
          prompt: form.get("prompt"), examDate: form.get("exam") || undefined,
          hoursAvailable: Number(form.get("hours")) || undefined,
          language: form.get("language") || undefined,
          examContext: String(form.get("examContext") ?? "").trim() || undefined,
        }),
      });
      if (!response.ok) {
        setError((await response.json()).error ?? "Couldn’t start this session.");
        return;
      }
      const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let complete = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const snapshot = CopilotResponseSchema.parse(JSON.parse(line));
          setResult(snapshot);
          complete = snapshot.cards.every(c => c.status !== "loading");
        }
      }
      if (!complete) throw new Error();
    } catch {
      setError("Connection interrupted. Try your request again.");
      setResult(current => current && ({ ...current, cards: current.cards.map(c =>
        c.status === "loading" ? { ...c, status: "error", summary: "Connection interrupted." } : c
      ) }));
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="card-surface mt-6 p-4 text-(--color-charcoal) sm:p-5" aria-labelledby="copilot-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="copilot-heading" className="flex items-center gap-2 text-lg font-extrabold dark:text-xl">
          <span className="pill-steel p-2"><Sparkles className="size-4" /></span> Study Copilot
        </h2>
        {space && (
          <Link href={`/squads/${space.id}/materials`} className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline dark:text-[#99C2EC]">
            <Upload className="size-3.5" /> Upload materials
          </Link>
        )}
      </div>
      {space ? (
        <form onSubmit={ask} className="mt-4">
          <textarea required maxLength={2000} rows={2} name="prompt" aria-label="What do you need to study?"
            placeholder="Exam tomorrow, 4 hours, Operating Systems. Help me practise deadlocks."
            className={field + " resize-y"} />
          <div className="mt-3 grid grid-cols-2 items-end gap-3 text-xs font-semibold md:grid-cols-[1fr_170px_110px_auto]">
            <label className="col-span-2 grid min-w-0 gap-1.5 md:col-span-1">Study space
              <select className={field} value={space.id} disabled={running} onChange={e => {
                setSelected(e.target.value); setResult(undefined); setError("");
              }}>
                {spaces.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1.5">Exam date
              <input key={space.id} type="date" className={field} name="exam" />
            </label>
            <label className="grid min-w-0 gap-1.5">Hours available
              <input className={field} name="hours" type="number" step="any" min="0.1" max="24" placeholder="e.g. 4" />
            </label>
            <button className={button + " col-span-2 md:col-span-1"} disabled={running}>
              {running ? "Working…" : "Ask Copilot"} <ArrowRight className="size-4" />
            </button>
          </div>
          <details className="mt-3 text-xs font-semibold">
            <summary className="cursor-pointer">Video language and exam</summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">Language
                <input name="language" className={field} maxLength={40} placeholder="English, Hindi, Tamil…" />
              </label>
              <label className="grid gap-1.5">Exam context
                <input name="examContext" className={field} maxLength={100} placeholder="UPSC or B.Tech semester exam" />
              </label>
            </div>
            <p className="mt-2 font-normal text-(--color-muted)">Ask for videos to search YouTube by topic, language and exam.</p>
          </details>
          <p className="mt-3 flex items-start gap-1.5 text-xs text-(--color-muted)">
            <LockKeyhole className="size-3.5 shrink-0" /> Coach uses only your own answers and preparation marks. Exam date and hours are optional.
            {space.exam_date && ` Squad exam date is ${space.exam_date}.`}
          </p>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">Studying solo? Start with a one-person squad for your notes and practice.</p>
          <button onClick={createSpace} disabled={running} className={button}>
            {running ? "Creating…" : "Create Personal space"} <ArrowRight className="size-4" />
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {result && <CopilotResults result={result} />}
    </section>
  );
}
