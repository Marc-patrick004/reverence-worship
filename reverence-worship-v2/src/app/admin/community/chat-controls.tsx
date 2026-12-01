"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { startTransition, useActionState, useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Paperclip, Plus, Send, Smile, X } from "lucide-react";
import { changeReaction, editPost, publishComment, publishPost } from "./actions";
import { attachmentLimit } from "./attachment";

const EmojiPicker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => <p role="status" className="rounded-xl bg-white p-3 text-sm">Loading emojis…</p>,
});

type ReactionCounts = Partial<Record<string, number>>;
const reactions = [
  { emoji: "👍", label: "Like" },
  { emoji: "❤️", label: "Love" },
  { emoji: "🙏", label: "Pray" },
  { emoji: "🎉", label: "Celebrate" },
] as const;

export function MessageComposer({ postId, replyTo, editing, onSent }: {
  postId?: number;
  replyTo?: number;
  editing?: { id: number; body: string; hasAttachment?: boolean };
  onSent?: () => void;
}) {
  const [body, setBody] = useState(editing?.body ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const filePicker = useRef<HTMLInputElement>(null);
  const photoPicker = useRef<HTMLInputElement>(null);
  const messageInput = useRef<HTMLTextAreaElement>(null);
  const emojiButton = useRef<HTMLButtonElement>(null);
  const emojiPanel = useRef<HTMLDivElement>(null);
  const emojiPanelId = useId();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const canAttach = !editing && postId === undefined;
  const canSend = Boolean(body.trim() || file || editing?.hasAttachment);
  useEffect(() => {
    if (photoPreview) return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);
  useEffect(() => {
    if (!emojiOpen) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !emojiPanel.current?.contains(event.target) &&
        !emojiButton.current?.contains(event.target)) setEmojiOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setEmojiOpen(false);
        emojiButton.current?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [emojiOpen]);

  const [result, submit, pending] = useActionState(async (_previous: { error: string } | null, data: FormData) => {
    try {
      if (canAttach && file) data.set("attachment", file);
      const result = editing ? await editPost(editing.id, null, data)
        : postId === undefined ? await publishPost(null, data) : await publishComment(postId, null, data);
      if (!result) {
        setBody("");
        setFile(null);
        setPhotoPreview(null);
        setFileError("");
        onSent?.();
      }
      return result;
    } catch {
      return { error: "The message could not be saved. Try again." };
    }
  }, null);
  const label = editing ? "Edit message" : photoPreview ? "Add a caption" : postId === undefined ? "Write a message" : "Write a thread reply";

  function selectAttachment(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!selected) return;
    if (!selected.size || selected.size > attachmentLimit) {
      setFileError("Choose an attachment up to 4 MB.");
      return;
    }
    setFileError("");
    setFile(selected);
    const isPhoto = event.currentTarget === photoPicker.current ||
      /\.(?:jpe?g|png|gif|webp)$/i.test(selected.name) ||
      /^image\/(?:jpeg|png|gif|webp)$/.test(selected.type);
    setPhotoPreview(isPhoto ? URL.createObjectURL(selected) : null);
  }

  function insertEmoji(emoji: string) {
    const input = messageInput.current;
    if (!input || pending) return;
    const { selectionStart, selectionEnd } = input;
    const next = body.slice(0, selectionStart) + emoji + body.slice(selectionEnd);
    if (next.length > input.maxLength) return;
    setBody(next);
    setEmojiOpen(false);
    requestAnimationFrame(() => {
      input.focus();
      const caret = selectionStart + emoji.length;
      input.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="relative">
      {emojiOpen && (
        <div id={emojiPanelId} ref={emojiPanel} role="region" aria-label="Emoji picker" className="absolute bottom-full left-0 z-20 mb-2 w-full max-w-90 rounded-xl shadow-lg">
          <EmojiPicker
            emojiStyle="native"
            width="100%"
            height="min(360px, 45dvh)"
            previewConfig={{ showPreview: false }}
            onEmojiClick={({ emoji }) => insertEmoji(emoji)}
          />
        </div>
      )}
      <form action={submit}>
        {replyTo !== undefined && <input type="hidden" name="replyTo" value={replyTo} />}
        {file && (
          <div className="mb-2 flex items-start gap-2 rounded-lg bg-indigo-50 p-2 text-sm text-indigo-900">
            {photoPreview ? (
              <div className="grid min-w-0 flex-1 place-items-center">
                <Image
                  key={photoPreview}
                  unoptimized
                  loading="eager"
                  src={photoPreview}
                  alt={`Preview of ${file.name}`}
                  width={480}
                  height={360}
                  onError={() => setPhotoPreview((current) => current === photoPreview ? null : current)}
                  className="h-auto max-h-[28dvh] w-auto max-w-full rounded-lg object-contain"
                />
              </div>
            ) : (
              <>
                <Paperclip size={16} className="my-2 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate py-1.5">{file.name}</span>
              </>
            )}
            <button type="button" disabled={pending} aria-label={photoPreview ? "Remove photo" : "Remove attachment"} onClick={() => { setFile(null); setPhotoPreview(null); setFileError(""); }} className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-indigo-100"><X size={16} aria-hidden="true" /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          {postId === undefined && (
            <button
              ref={emojiButton}
              type="button"
              disabled={pending}
              aria-label="Choose an emoji"
              aria-expanded={emojiOpen}
              aria-controls={emojiOpen ? emojiPanelId : undefined}
              onClick={() => setEmojiOpen((open) => !open)}
              className="grid size-11 shrink-0 place-items-center rounded-xl text-indigo-800 hover:bg-indigo-50 disabled:opacity-50"
            >
              <Smile size={20} aria-hidden="true" />
            </button>
          )}
          <textarea
            ref={messageInput}
            name="body"
            aria-label={label}
            placeholder={label}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            readOnly={pending}
            maxLength={4000}
            rows={1}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing ||
                !window.matchMedia("(pointer: fine)").matches) return;
              event.preventDefault();
              if (!pending && canSend) event.currentTarget.form?.requestSubmit();
            }}
            className="min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
          {canAttach && (
            <>
              <input ref={photoPicker} type="file" accept="image/jpeg,image/png,image/gif,image/webp,.jpg,.jpeg,.png,.gif,.webp" hidden onChange={selectAttachment} />
              <button type="button" disabled={pending} aria-label="Attach a photo" title="Attach a photo (up to 4 MB)" onClick={() => photoPicker.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-xl text-indigo-800 hover:bg-indigo-50 disabled:opacity-50">
                <ImagePlus size={20} aria-hidden="true" />
              </button>
              <input ref={filePicker} type="file" hidden onChange={selectAttachment} />
              <button type="button" disabled={pending} aria-label="Attach a file" title="Attach a file (up to 4 MB)" onClick={() => filePicker.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-xl text-indigo-800 hover:bg-indigo-50 disabled:opacity-50">
                <Paperclip size={20} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="submit"
            aria-label={editing ? "Save message" : "Send message"}
            disabled={pending || !canSend}
            className="grid min-h-11 min-w-11 place-items-center rounded-xl bg-blue-700 px-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {pending ? "…" : editing ? "Save" : <Send size={17} aria-hidden="true" />}
          </button>
        </div>
        {fileError && <p role="alert" className="mt-2 text-sm text-red-700">{fileError}</p>}
        {result && <p role="alert" className="mt-2 text-sm text-red-700">{result.error}</p>}
      </form>
    </div>
  );
}

export function PostReactions({ postId, counts, selected }: {
  postId: number;
  counts: ReactionCounts;
  selected?: string;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const choicesId = useId();
  const [result, submit, pending] = useActionState(async (_previous: { error: string } | null, data: FormData) => {
    try {
      const result = await changeReaction(postId, null, data);
      if (!result) {
        setOpen(false);
        setExpanded(false);
      }
      return result;
    } catch {
      return { error: "The reaction could not be saved. Try again." };
    }
  }, null);

  return (
    <>
      <form action={submit} aria-label="Post reactions" className="space-y-1">
        <button type="button" aria-expanded={open} aria-controls={open ? choicesId : undefined} onClick={() => { setOpen(!open); setExpanded(false); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-slate-100">
          <Smile size={16} aria-hidden="true" /> React
        </button>
        {open && <div id={choicesId} className="flex flex-wrap gap-1 px-1">
          {reactions.map(({ emoji, label }) => {
            const active = selected === emoji;
            const count = counts[emoji] ?? 0;
            return (
              <button
                key={emoji}
                type="submit"
                name={active ? "remove" : "add"}
                value={emoji}
                title={label}
                aria-label={`${label}, ${count} reactions`}
                aria-pressed={active}
                disabled={pending}
                className={`min-h-8 min-w-8 rounded-full px-1.5 text-sm disabled:opacity-60 ${active ? "bg-blue-100 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}
              >
                <span aria-hidden="true">{emoji}</span>{count > 0 && <span className="ml-1">{count}</span>}
              </button>
            );
          })}
          <button type="button" aria-label="More emoji reactions" title="More emoji reactions" aria-expanded={expanded} disabled={pending} onClick={() => setExpanded(!expanded)} className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200">
            <Plus size={17} aria-hidden="true" />
          </button>
        </div>}
        {result && <p role="alert" className="w-full text-sm text-red-700">{result.error}</p>}
      </form>
      {open && expanded && (
        <div data-reaction-picker className="mt-1">
          <EmojiPicker emojiStyle="native" width="100%" height={280} previewConfig={{ showPreview: false }} onEmojiClick={({ emoji }) => {
            if (pending) return;
            const data = new FormData();
            data.set(selected === emoji ? "remove" : "add", emoji);
            startTransition(() => submit(data));
          }} />
        </div>
      )}
    </>
  );
}

export function ReactionSummary({ counts }: { counts: ReactionCounts }) {
  const applied = Object.entries(counts).filter(([, count]) => count);
  if (!applied.length) return null;
  return (
    <div className="flex flex-wrap gap-1 text-xs text-indigo-800">
      {applied.map(([emoji, count]) => (
        <span key={emoji} title={`${count} reactions`} className="rounded-full bg-white/80 px-1.5 py-0.5">{emoji} {count}</span>
      ))}
    </div>
  );
}
