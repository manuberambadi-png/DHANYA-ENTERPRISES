import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import type { Language } from '../data/servicesData';

interface AiAssistantWidgetProps {
  lang: Language;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const QUICK_PROMPTS_KN = [
  'RTC / ಪಹಣಿ ಪಡೆಯಲು ಏನು ದಾಖಲೆ ಬೇಕು?',
  'ಕಚೇರಿ ಸಮಯ ಮತ್ತು ವಿಳಾಸ ತಿಳಿಸಿ',
  'ಟ್ರಾವೆಲ್ಸ್ ಬುಕಿಂಗ್ ಇಮೇಲ್ ಯಾವುದು?',
  'GST / ITR ಅರ್ಜಿ ಹೇಗೆ ಸಲ್ಲಿಸುವುದು?',
];

const QUICK_PROMPTS_EN = [
  'What documents are needed for RTC / Pahani?',
  'Office timings and Gundlupet address',
  'Which email is for Travels booking?',
  'How do I apply for GST / ITR?',
];

export function AiAssistantWidget({ lang }: AiAssistantWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text:
        lang === 'kn'
          ? 'ನಮಸ್ಕಾರ! ನಾನು ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ AI ಸಹಾಯಕ. ಸರ್ಕಾರಿ ಇ-ಸೇವೆ, ಟ್ರಾವೆಲ್ಸ್, ವಿಮೆ, ಬ್ಯಾಂಕಿಂಗ್, ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ದಾಖಲೆಗಳ ಬಗ್ಗೆ ಏನಾದರೂ ಕೇಳಿ.'
          : 'Hello! I am the Dhanya Enterprises AI Assistant. Ask me about Gov e-Seva, Travels, Insurance, Banking, Certificates, or required documents.',
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [
          {
            id: 'welcome',
            role: 'assistant',
            text:
              lang === 'kn'
                ? 'ನಮಸ್ಕಾರ! ನಾನು ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ AI ಸಹಾಯಕ. ಸರ್ಕಾರಿ ಇ-ಸೇವೆ, ಟ್ರಾವೆಲ್ಸ್, ವಿಮೆ, ಬ್ಯಾಂಕಿಂಗ್, ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ದಾಖಲೆಗಳ ಬಗ್ಗೆ ಏನಾದರೂ ಕೇಳಿ.'
                : 'Hello! I am the Dhanya Enterprises AI Assistant. Ask me about Gov e-Seva, Travels, Insurance, Banking, Certificates, or required documents.',
          },
        ];
      }
      return prev;
    });
  }, [lang]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages, isLoading]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const sendMessage = async (textRaw: string) => {
    const trimmed = textRaw.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          lang,
          history: historyPayload,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            isError: true,
            text:
              data.error ||
              (lang === 'kn'
                ? 'ಈಗ ಉತ್ತರ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
                : 'Unable to get a response right now. Please try again shortly.'),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply!,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          isError: true,
          text:
            lang === 'kn'
              ? 'ನೆಟ್‌ವರ್ಕ್ ಸಮಸ್ಯೆಯಿಂದ AI ಸಹಾಯಕ ತಲುಪಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ.'
              : 'Network error while reaching the AI Assistant.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const quickPrompts = lang === 'kn' ? QUICK_PROMPTS_KN : QUICK_PROMPTS_EN;

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex flex-col items-end gap-2.5 print:hidden">
      {isOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={lang === 'kn' ? 'ಧನ್ಯ AI ಸಹಾಯಕ' : 'Dhanya AI Assistant'}
          className="w-[calc(100vw-2rem)] sm:w-[370px] max-h-[72vh] sm:max-h-[540px] rounded-2xl bg-white border border-[#CBD9EE] shadow-[0_22px_50px_-10px_rgba(7,25,35,0.45),0_6px_0_rgba(7,25,35,0.2)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-digital-card text-white px-4 py-3 border-b-2 border-[#F97316] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-8 h-8 rounded-lg bg-gradient-to-br from-[#F97316] to-[#EA4B0E] border border-[#FBBF24]/70 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold leading-tight truncate">
                  {lang === 'kn' ? 'ಧನ್ಯ AI ಸಹಾಯಕ' : 'Dhanya AI Assistant'}
                </div>
                <div className="text-[10.5px] text-cyan-200 truncate">
                  {lang === 'kn'
                    ? '24×7 ಸೇವಾ & ದಾಖಲೆ ಮಾರ್ಗದರ್ಶನ'
                    : 'Instant Services & Document Guide'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={lang === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close'}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#EDF6F8]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#0B3C8C] text-white rounded-br-sm shadow-[0_2px_0_#051636]'
                      : m.isError
                      ? 'bg-red-50 text-red-900 border border-red-200 rounded-bl-sm'
                      : 'bg-white text-slate-800 border border-[#CBD9EE] rounded-bl-sm shadow-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#CBD9EE] rounded-xl rounded-bl-sm px-3.5 py-2.5 inline-flex items-center gap-1.5 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-[#0B3C8C] animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-[#EA4B0E] animate-bounce [animation-delay:0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce [animation-delay:0.3s]" />
                </div>
              </div>
            )}

            {messages.length === 1 && !isLoading && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="text-left text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#0B3C8C] text-[#0B4F6C] hover:text-white border border-cyan-200 cursor-pointer transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              placeholder={
                lang === 'kn'
                  ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ...'
                  : 'Ask about any service or document...'
              }
              className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-[13px] rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B3C8C]/25 focus:border-[#0B3C8C]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label={lang === 'kn' ? 'ಕಳುಹಿಸಿ' : 'Send'}
              className="w-9 h-9 rounded-lg bg-[#EA4B0E] hover:bg-[#C2410C] disabled:opacity-50 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[0_2px_0_#7C2D12] active:translate-y-[1px] transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* 3D Floating AI Assistant Launcher */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="ai-fab-3d relative inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-full text-white text-xs sm:text-[13px] font-bold cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="icon-beacon-dot absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white"
        />
        {isOpen ? (
          <X className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
        ) : (
          <Sparkles className="w-4 h-4 text-[#FBBF24] icon-blink shrink-0" aria-hidden="true" />
        )}
        <span className="whitespace-nowrap">
          {lang === 'kn' ? 'AI ಸಹಾಯಕ' : 'AI Assistant'}
        </span>
      </button>
    </div>
  );
}
