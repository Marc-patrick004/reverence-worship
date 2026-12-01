"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowDown, ChevronDown, Copy, Download, Pencil, Pin, PinOff, Reply, Search, Settings, Trash2, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, useTransition, type MouseEvent, type PointerEvent } from "react";
import { deletePost, setPinnedMessage } from "./actions";
import { MessageComposer, PostReactions, ReactionSummary } from "./chat-controls";
import { useAppDialog } from "@/components/app-dialog-provider";

type Quote = { id: number; name: string; body: string };
export type ChatMessage = Quote & {
  own: boolean;
  createdAt: string;
  edited: boolean;
  deleted: boolean;
  quote: Quote | null;
  attachment: { name: string; imageType: string | null } | null;
  attachmentExpired: boolean;
  comments: (Quote & { createdAt: string })[];
  counts: Partial<Record<string, number>>;
  selected?: string;
};

const path = "/admin/community";
const replySwipeDistance = 60;
type ReplySwipe = { pointerId: number; x: number; y: number; horizontal: boolean };
const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Africa/Johannesburg" });
const time = new Intl.DateTimeFormat("en", { timeStyle: "short", timeZone: "Africa/Johannesburg" });

function QuotedMessage({ quote }: { quote: Quote }) {
  return (
    <span className="block min-w-0 rounded-md border-l-3 border-indigo-500 bg-indigo-50 px-2.5 py-1.5 text-left">
      <span className="block truncate text-xs font-semibold text-indigo-800">{quote.name}</span>
      <span className="block truncate text-xs text-slate-700">{quote.body}</span>
    </span>
  );
}

function MessageActions({ message, pinned, busy, canReact, onReply, onCopy, onPin, onEdit, onDelete }: {
  message: ChatMessage;
  pinned: boolean;
  busy: boolean;
  canReact: boolean;
  onReply?: () => void;
  onCopy?: () => void;
  onPin?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const itemClass = "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-slate-100 disabled:opacity-50";

  function run(action: () => void) {
    menu.current?.hidePopover();
    action();
  }

  function positionMenu(event: MouseEvent<HTMLButtonElement>) {
    const panel = menu.current;
    if (!panel) return;
    const anchor = event.currentTarget.getBoundingClientRect();
    const below = window.innerHeight - anchor.bottom - 8;
    const above = anchor.top - 8;
    const opensUp = below < 280 && above > below;
    panel.style.maxHeight = `${Math.max(48, opensUp ? above : below)}px`;
    panel.style.left = "auto";
    panel.style.right = `clamp(8px, ${window.innerWidth - anchor.right}px, calc(100vw - var(--message-menu-width) - 8px))`;
    panel.style.top = opensUp ? "auto" : `${anchor.bottom + 4}px`;
    panel.style.bottom = opensUp ? `${window.innerHeight - anchor.top + 4}px` : "auto";
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label="Message options"
        title="Message options"
        onClick={positionMenu}
        className="absolute top-1 right-1 grid size-7 place-items-center rounded-md bg-white/95 text-indigo-900 shadow-sm transition-opacity focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      <div id={id} ref={menu} popover="auto" role="group" aria-label="Message options" className="fixed m-0 w-[var(--message-menu-width)] max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 text-sm text-slate-800 shadow-lg [--message-menu-width:13rem] has-[[data-reaction-picker]]:[--message-menu-width:20rem]">
        {onReply && <button type="button" onClick={() => run(onReply)} className={itemClass}><Reply size={16} aria-hidden="true" /> Reply</button>}
        {onCopy && <button type="button" onClick={() => run(onCopy)} className={itemClass}><Copy size={16} aria-hidden="true" /> Copy</button>}
        {canReact && <PostReactions postId={message.id} counts={message.counts} selected={message.selected} />}
        {onPin && (
          <button type="button" disabled={busy} onClick={() => run(onPin)} className={itemClass}>
            {pinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}{pinned ? "Unpin" : "Pin"}
          </button>
        )}
        {onEdit && <button type="button" onClick={() => run(onEdit)} className={itemClass}><Pencil size={16} aria-hidden="true" /> Edit</button>}
        {message.attachment && (
          <a href={`${path}/attachment/${message.id}`} download onClick={() => menu.current?.hidePopover()} className={itemClass}>
            <Download size={16} aria-hidden="true" /> Download
          </a>
        )}
        {onDelete && <button type="button" disabled={busy} onClick={() => run(onDelete)} className={`${itemClass} text-red-700`}><Trash2 size={16} aria-hidden="true" /> Delete</button>}
      </div>
    </>
  );
}

export function ChatRoom({ messages, archive, query, olderBefore, pinned, settingsHref, canWrite, canReact }: {
  messages: ChatMessage[];
  archive: boolean;
  query: string;
  olderBefore?: number;
  pinned: Quote | null;
  settingsHref?: string;
  canWrite: boolean;
  canReact: boolean;
}) {
  const router = useRouter();
  const { confirm } = useAppDialog();
  const history = useRef<HTMLDivElement>(null);
  const swipe = useRef<ReplySwipe | null>(null);
  const swipedMessage = useRef<number | null>(null);
  const follow = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const [reply, setReply] = useState<Quote | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [error, setError] = useState("");
  const [showSearch, setShowSearch] = useState(Boolean(query));
  const [updating, startUpdate] = useTransition();
  const latestId = messages.at(-1)?.id;

  useEffect(() => {
    if (archive) return;
    const refresh = () => {
      if (document.visibilityState === "visible" && navigator.onLine) router.refresh();
    };
    const interval = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [archive, router]);

  useLayoutEffect(() => {
    if (follow.current && history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [latestId]);

  function scrollToLatest() {
    follow.current = true;
    setAtBottom(true);
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }

  async function removeMessage(id: number) {
    if (!await confirm({
      title: "Delete message",
      message: "Delete this message for everyone?",
      confirmLabel: "Delete message",
      tone: "danger",
    })) return;
    setError("");
    startUpdate(async () => {
      try {
        const result = await deletePost(id);
        if (result) setError(result.error);
        if (editing?.id === id) setEditing(null);
      } catch {
        setError("The message could not be deleted. Try again.");
      }
    });
  }

  function togglePin(id: number) {
    setError("");
    startUpdate(async () => {
      try {
        const result = await setPinnedMessage(id, pinned?.id !== id);
        if (result) setError(result.error);
      } catch {
        setError("The pin could not be updated. Try again.");
      }
    });
  }

  async function copyMessage(body: string) {
    setError("");
    try {
      await navigator.clipboard.writeText(body);
    } catch {
      setError("The message could not be copied.");
    }
  }

  function chooseReply(message: ChatMessage) {
    setEditing(null);
    setReply({ ...message, body: message.body || message.attachment?.name || (message.attachmentExpired ? "Attachment expired" : "") });
    const focusComposer = () => document.querySelector<HTMLTextAreaElement>("#community-composer textarea")?.focus({ preventScroll: true });
    focusComposer();
    if (editing) requestAnimationFrame(focusComposer);
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    swipedMessage.current = null;
    if (!event.isPrimary || event.pointerType === "mouse" ||
      (event.target instanceof Element && event.target.closest("button, input, textarea, select, summary"))) return;
    swipe.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
  }

  function moveSwipe(event: PointerEvent<HTMLElement>) {
    const gesture = swipe.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const x = event.clientX - gesture.x;
    const y = Math.abs(event.clientY - gesture.y);
    if (!gesture.horizontal) {
      if (Math.max(Math.abs(x), y) < 10) return;
      if (x <= y * 1.4) {
        swipe.current = null;
        return;
      }
      gesture.horizontal = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    event.currentTarget.style.translate = `${Math.max(0, Math.min(72, x))}px`;
  }

  function finishSwipe(event: PointerEvent<HTMLElement>, message?: ChatMessage) {
    const gesture = swipe.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    swipe.current = null;
    event.currentTarget.style.translate = "";
    if (!message || !gesture.horizontal) return;
    swipedMessage.current = message.id;
    const x = event.clientX - gesture.x;
    const y = Math.abs(event.clientY - gesture.y);
    if (x >= replySwipeDistance && x > y * 1.4) chooseReply(message);
  }

  return (
    <section className="mx-auto flex h-[calc(100dvh-11rem)] min-h-80 w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:h-[calc(100dvh-8rem)] lg:max-w-none">
      <header className="flex min-h-12 shrink-0 items-center gap-2 border-b border-slate-200 px-2 py-1 sm:px-4">
        {settingsHref && (
          <Link href={settingsHref} scroll={false} aria-label="Community settings" title="Community settings" className="grid size-10 shrink-0 place-items-center rounded-lg text-indigo-800 hover:bg-indigo-50">
            <Settings size={20} aria-hidden="true" />
          </Link>
        )}
        {pinned && (
          <Link href={messages.some(({ id }) => id === pinned.id) ? `#message-${pinned.id}` : `${path}?before=${pinned.id + 1}#message-${pinned.id}`} className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg bg-indigo-50 px-2.5 text-sm text-indigo-900 hover:bg-indigo-100">
            <Pin size={16} className="shrink-0" aria-hidden="true" />
            <span className="truncate"><span className="font-semibold">Pinned message</span>{pinned.body && <span className="ml-2">{pinned.body}</span>}</span>
          </Link>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          {archive && <Link href={path} className="px-1 text-sm font-semibold text-indigo-800 hover:underline">Latest messages</Link>}
          <button type="button" aria-label="Search messages" aria-expanded={showSearch} onClick={() => setShowSearch((open) => !open)} className="flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-50">
            <Search size={18} aria-hidden="true" />
            {!archive && <span className={pinned ? "hidden sm:inline" : undefined}>Search messages</span>}
          </button>
        </div>
      </header>
      {showSearch && (
        <form action={path} className="flex shrink-0 gap-2 border-b border-slate-200 px-3 py-2 sm:px-5">
          <input type="search" name="q" required aria-label="Search message text" placeholder="Search messages" defaultValue={query} maxLength={100} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base" />
          <button type="submit" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white">Search</button>
        </form>
      )}
      <div
        ref={history}
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          follow.current = scrollHeight - scrollTop - clientHeight < 64;
          setAtBottom(follow.current);
        }}
        className="min-h-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto overscroll-contain bg-slate-100 px-3 py-4 sm:px-5"
        aria-label="Message history"
        tabIndex={0}
      >
        {olderBefore && <div className="text-center"><Link href={`${path}?before=${olderBefore}${query ? `&q=${encodeURIComponent(query)}` : ""}`} className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-indigo-800 hover:underline">{query ? "Older matches" : "Older messages"}</Link></div>}
        {!messages.length && <p className="my-8 text-center text-sm text-slate-600">{query ? "No messages match your search." : archive ? "There are no older messages." : "No messages yet. Start the conversation."}</p>}
        {messages.map((message, index) => {
          const createdAt = new Date(message.createdAt);
          const date = day.format(createdAt);
          const previous = messages[index - 1];
          const showDate = !previous || date !== day.format(new Date(previous.createdAt));
          return (
            <div key={message.id}>
              {showDate && <div className="my-3 text-center"><span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600">{date}</span></div>}
              <article
                id={`message-${message.id}`}
                {...(canWrite && !archive && !message.deleted ? {
                  onPointerDown: startSwipe,
                  onPointerMove: moveSwipe,
                  onPointerUp: (event: PointerEvent<HTMLElement>) => finishSwipe(event, message),
                  onPointerCancel: (event: PointerEvent<HTMLElement>) => finishSwipe(event),
                  onLostPointerCapture: (event: PointerEvent<HTMLElement>) => {
                    if (event.target === event.currentTarget) finishSwipe(event);
                  },
                  onClickCapture: (event: MouseEvent<HTMLElement>) => {
                    if (event.detail && swipedMessage.current === message.id) {
                      swipedMessage.current = null;
                      event.preventDefault();
                      event.stopPropagation();
                    }
                  },
                } : {})}
                className={`group relative w-fit min-w-32 max-w-[92%] space-y-1.5 rounded-2xl px-3 py-2 shadow-sm sm:max-w-[76%] lg:max-w-[min(76%,42rem)] ${canWrite && !archive && !message.deleted ? "touch-pan-y touch-pinch-zoom" : ""} ${message.own ? "ml-auto rounded-tr-sm bg-indigo-100" : "rounded-tl-sm bg-white"}`}
              >
                {!message.deleted && (canWrite || canReact || message.body || message.attachment) && (
                  <MessageActions
                    message={message}
                    pinned={pinned?.id === message.id}
                    busy={updating}
                    canReact={canReact}
                    onReply={canWrite && !archive ? () => chooseReply(message) : undefined}
                    onCopy={message.body ? () => void copyMessage(message.body) : undefined}
                    onPin={canWrite ? () => togglePin(message.id) : undefined}
                    onEdit={canWrite && !archive && message.own ? () => { setReply(null); setEditing(message); } : undefined}
                    onDelete={canWrite && message.own ? () => removeMessage(message.id) : undefined}
                  />
                )}
                {!message.own && <p className="break-words pr-6 text-xs font-semibold text-indigo-800">{message.name}</p>}
                {!message.deleted && message.quote && (
                  <Link className="block" href={messages.some(({ id }) => id === message.quote?.id)
                    ? `#message-${message.quote.id}` : `${path}?before=${message.quote.id + 1}#message-${message.quote.id}`}>
                    <QuotedMessage quote={message.quote} />
                  </Link>
                )}
                {message.attachment && (
                  message.attachment.imageType ? (
                      <a href={`${path}/attachment/${message.id}?preview=1`} target="_blank" rel="noreferrer" className="block">
                        <Image unoptimized src={`${path}/attachment/${message.id}?preview=1`} alt={message.attachment.name} width={480} height={360} className="h-auto max-h-80 w-auto max-w-full rounded-lg object-contain" />
                      </a>
                  ) : (
                    <a href={`${path}/attachment/${message.id}`} download className="flex min-h-8 items-center gap-2 rounded-lg bg-white/75 px-2 text-sm font-medium text-indigo-800 hover:underline">
                      <Download size={16} className="shrink-0" aria-hidden="true" /><span className="[overflow-wrap:anywhere]">{message.attachment.name}</span>
                    </a>
                  )
                )}
                {(message.body || message.deleted) && <p className={`whitespace-pre-wrap text-sm [overflow-wrap:anywhere] ${message.deleted ? "italic text-slate-500" : "pr-6 text-slate-900"}`}>
                  {message.deleted ? "Message deleted" : message.body}
                </p>}
                {message.attachmentExpired && <p className="pr-6 text-sm italic text-slate-500">Attachment expired</p>}
                <div className="flex flex-wrap items-center justify-end gap-x-2 text-xs text-slate-600">
                  {!message.deleted && message.edited && <span>Edited</span>}
                  <time dateTime={message.createdAt}>{time.format(createdAt)}</time>
                </div>
                {!message.deleted && (
                  <>
                    <ReactionSummary counts={message.counts} />
                    {message.comments.length > 0 && (
                      <details className="text-xs">
                        <summary className="cursor-pointer font-semibold text-indigo-800">{message.comments.length} in thread</summary>
                        <div className="mt-2 space-y-2">
                          {message.comments.map((comment) => (
                            <div key={comment.id} className="rounded-lg bg-white/80 p-2">
                              <p className="font-semibold">{comment.name} <time dateTime={comment.createdAt} className="font-normal text-slate-600">{time.format(new Date(comment.createdAt))}</time></p>
                              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{comment.body}</p>
                            </div>
                          ))}
                          {canWrite && <MessageComposer postId={message.id} />}
                        </div>
                      </details>
                    )}
                  </>
                )}
              </article>
            </div>
          );
        })}
      </div>
      {error && <p className="px-3 py-1 text-sm text-red-700" role="alert">{error}</p>}
      {!canWrite && <p className="border-t border-slate-200 px-4 py-3 text-sm text-slate-700">{canReact ? "Only administrators can post. You can still react to messages." : "You have read-only access to Community Chat."}</p>}
      {!archive && canWrite && (
        <div id="community-composer" className="relative shrink-0 space-y-2 border-t border-slate-200 px-3 py-2.5 sm:px-4">
          {!atBottom && <button type="button" onClick={scrollToLatest} className="absolute right-3 bottom-full mb-2 flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-semibold text-indigo-800 shadow"><ArrowDown size={14} aria-hidden="true" /> Latest</button>}
          {(reply || editing) && (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><QuotedMessage quote={editing ? { ...editing, name: "Editing message" } : reply!} /></div>
              <button type="button" aria-label={editing ? "Cancel edit" : "Cancel reply"} onClick={() => { setReply(null); setEditing(null); }} className="grid size-10 place-items-center rounded-full text-slate-700 hover:bg-slate-100"><X size={18} aria-hidden="true" /></button>
            </div>
          )}
          <MessageComposer key={editing?.id ?? "new"} editing={editing ? { ...editing, hasAttachment: Boolean(editing.attachment) } : undefined} replyTo={reply?.id} onSent={() => { setReply(null); setEditing(null); scrollToLatest(); }} />
        </div>
      )}
    </section>
  );
}
