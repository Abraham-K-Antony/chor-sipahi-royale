import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { QUICK_EMOJIS, getAvatar } from '../game/avatars';
import { ChatMessage } from '../game/types';

interface ChatDrawerProps {
  messages: ChatMessage[];
  myPlayerId: string;
  onSend: (text: string, isEmoji?: boolean) => void;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({ messages, myPlayerId, onSend }) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [seenCount, setSeenCount] = useState(messages.length);
  const listEndRef = useRef<HTMLDivElement>(null);

  const unread = open ? 0 : Math.max(0, messages.length - seenCount);

  useEffect(() => {
    if (open) {
      setSeenCount(messages.length);
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSend(draft.trim(), false);
    setDraft('');
  };

  return (
    <>
      {/* Persistent green floating button like chorsipahi.com */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-[0_8px_28px_rgba(16,185,129,0.5)] transition hover:scale-105 active:scale-95"
        aria-label="Toggle chat"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Dark translucent chat panel */}
      {open && (
        <div className="fixed bottom-20 right-4 z-40 flex h-[430px] max-h-[68vh] w-[320px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-slate-700/80 bg-[#0d1022]/95 shadow-2xl backdrop-blur-md animate-popIn">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div>
              <div className="text-sm font-bold text-white">Court Chat</div>
              <div className="text-[10px] text-slate-400">Bluff, accuse &amp; drop reactions</div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
            {messages.map((m) => {
              if (m.isSystem) {
                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-2.5 py-1.5 text-center text-[11px] font-medium text-amber-200"
                  >
                    {m.text}
                  </div>
                );
              }
              const mine = m.senderId === myPlayerId;
              const av = getAvatar(m.avatarId);
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div className="mb-0.5 flex items-center gap-1 px-1 text-[10px] text-slate-400">
                    {!mine && <span>{av.emoji}</span>}
                    <span>{mine ? 'You' : m.senderName}</span>
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-1.5 ${
                      m.isEmoji
                        ? 'text-2xl bg-slate-800/70'
                        : mine
                          ? 'bg-blue-600 text-xs text-white'
                          : 'bg-slate-800 text-xs text-slate-100'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })}
            <div ref={listEndRef} />
          </div>

          {/* Quick reaction emojis */}
          <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => onSend(em, true)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-base transition hover:scale-125 hover:bg-white/10"
              >
                {em}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-slate-800 p-2.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type your message..."
              maxLength={200}
              className="flex-1 rounded-full border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-500 active:scale-95"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
