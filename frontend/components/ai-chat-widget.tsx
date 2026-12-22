'use client';

import { Bot, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { Fragment, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-background/80 px-1 py-0.5 font-mono text-[10px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i++;
      continue;
    }

    // Markdown table block
    if (line.startsWith('|') && line.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const rows = tableLines
        .filter((l) => !/^\|[\s:-]+\|$/.test(l.replace(/\|[\s:-]+/g, '|---')))
        .map((l) =>
          l
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim()),
        );

      if (rows.length > 0) {
        const [header, ...body] = rows;
        blocks.push(
          <div key={`tbl-${i}`} className="overflow-x-auto rounded-lg border bg-background/70">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="border-b bg-muted/60">
                  {header.map((h, ci) => (
                    <th key={ci} className="px-2 py-1 text-left font-semibold">
                      {renderInlineMarkdown(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {body.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-2 py-1 align-top">
                        {renderInlineMarkdown(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
      }
      continue;
    }

    // Bullet list block
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc space-y-1 pl-4">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Heading
    if (/^#{1,3}\s+/.test(line)) {
      blocks.push(
        <p key={`h-${i}`} className="font-semibold text-foreground">
          {renderInlineMarkdown(line.replace(/^#{1,3}\s+/, ''))}
        </p>,
      );
      i++;
      continue;
    }

    blocks.push(<p key={`p-${i}`}>{renderInlineMarkdown(line)}</p>);
    i++;
  }

  return <div className="space-y-2">{blocks}</div>;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const TRACKING_PROMPTS = [
  'Where is this parcel right now?',
  'What is the next expected step?',
  'When is the estimated delivery?',
];

const GENERAL_PROMPTS = [
  'Track TRK-DEMO-1001',
  'Explain shipment statuses',
  'How does live GPS work?',
];

export function AiChatWidget() {
  const pathname = usePathname();
  const trackMatch = pathname?.match(/^\/track\/([^/]+)/i);
  const activeTrackingId = trackMatch?.[1]
    ? decodeURIComponent(trackMatch[1]).toUpperCase()
    : undefined;

  const initialGreeting: ChatMessage = {
    role: 'assistant',
    content: activeTrackingId
      ? `Hi! I am **Trackora AI**. Ask me anything about **${activeTrackingId}** — status, ETA, hubs, or next steps.`
      : 'Hi! I am **Trackora AI**. Ask me about any shipment (e.g. `TRK-DEMO-1001`), delivery ETAs, or how tracking works.',
  };

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([initialGreeting]);

  const quickPrompts = activeTrackingId ? TRACKING_PROMPTS : GENERAL_PROMPTS;

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const nextUserMsg: ChatMessage = { role: 'user', content: trimmed };
    const updatedHistory = [...messages, nextUserMsg];
    setMessages(updatedHistory);
    setInput('');
    setSending(true);

    try {
      const data = await apiFetch<{ reply: string }>('/api/ai/chat', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          message: trimmed,
          trackingId: activeTrackingId,
          history: messages.slice(-6),
        }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'Sorry, I could not reach Trackora AI right now.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className="h-11 rounded-full px-4 shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          <Bot className="mr-2 size-4" />
          Ask Trackora AI
        </Button>
      ) : (
        <div className="flex h-[460px] w-[340px] sm:w-[380px] flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl">
          <div className="flex items-center justify-between border-b bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4" />
              <div>
                <p className="text-sm font-semibold leading-none">Trackora AI</p>
                <p className="mt-1 text-[11px] opacity-80">
                  {activeTrackingId ? `Context: ${activeTrackingId}` : 'Powered by Groq'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Reset AI chat"
                title="Clear chat"
                onClick={() => setMessages([initialGreeting])}
                className="rounded-md p-1 opacity-80 hover:bg-primary-foreground/15 hover:opacity-100"
              >
                <RotateCcw className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label="Close AI chat"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 opacity-80 hover:bg-primary-foreground/15 hover:opacity-100"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-primary text-primary-foreground whitespace-pre-wrap'
                      : 'border bg-muted/60 text-foreground'
                  }`}
                >
                  {m.role === 'user' ? m.content : <FormattedMessage content={m.content} />}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border bg-muted/60 px-3.5 py-2 text-xs text-muted-foreground">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {messages.length <= 2 && (
            <div className="flex flex-wrap gap-1.5 border-t bg-muted/30 px-3 py-2">
              {quickPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="rounded-full border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t p-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                activeTrackingId
                  ? `Ask about ${activeTrackingId}...`
                  : 'Ask about a TRK-... shipment...'
              }
              className="h-9 flex-1 rounded-md border bg-background px-3 text-xs outline-none focus:ring-2 focus:ring-ring/50"
            />
            <Button type="submit" size="sm" disabled={sending || !input.trim()}>
              <Send className="size-3.5" />
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
