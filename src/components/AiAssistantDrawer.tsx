import React, { useState, useEffect, useRef } from 'react';
import { X, Send, ShieldCheck, AlertTriangle } from 'lucide-react';
import { AppTab, ComponentDefinition } from '../types/electronics';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  selectedComponent: ComponentDefinition | null;
  constructionMode: boolean;
  activeTab: AppTab;
  queuedPrompt: string | null;
  onClearQueuedPrompt: () => void;
}

const STARTER_PROMPTS = [
  'What is the difference between BIOS and CMOS?',
  'How does an N-channel MOSFET work and how do I test it?',
  'Why are 0.1 µF ceramic decoupling capacitors placed near ICs?',
  'How do I calculate the right current-limiting resistor for an LED?',
];

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  onClose,
  selectedComponent,
  constructionMode,
  activeTab,
  queuedPrompt,
  onClearQueuedPrompt,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Ask about any electronic component, datasheet specification, pin function, multimeter test procedure, or hardware concept. While you are in Construction Mode, I will never spoil your circuit or critique your wiring before you press START TEST.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const sendQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const resp = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          history: nextHistory.slice(-6),
          selectedComponent: selectedComponent
            ? {
                name: selectedComponent.name,
                partNumber: selectedComponent.partNumber,
                manufacturer: selectedComponent.manufacturer,
                packageType: selectedComponent.packageType,
                specs: selectedComponent.keySpecs,
                pins: selectedComponent.pins.map((p) => ({
                  number: p.number,
                  label: p.label,
                  description: p.description,
                })),
              }
            : null,
          constructionMode: activeTab === 'circuit-builder' && constructionMode,
          activeView: activeTab,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Assistant request failed');
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: data.answer }]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Electronics Assistant.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && queuedPrompt) {
      sendQuestion(queuedPrompt);
      onClearQueuedPrompt();
    }
  }, [open, queuedPrompt]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  if (!open) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[400px] bg-[#121419] border-l border-[#2C3340] shadow-2xl flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 bg-[#161920] border-b border-[#262B35] flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">AI Electronics Assistant</h3>
          <div className="text-[11px] text-[#94A3B8]">
            {selectedComponent
              ? `Context: ${selectedComponent.shortName} (${selectedComponent.partNumber})`
              : 'General electronics & hardware reference'}
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 text-[#94A3B8] hover:text-white cursor-pointer"
          aria-label="Close AI assistant"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Construction Mode Neutrality Guard Notice */}
      {activeTab === 'circuit-builder' && constructionMode && (
        <div className="px-4 py-2 bg-[#161B24] border-b border-[#262B35] flex items-center gap-2 text-[11px] text-[#CBD5E1]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
          <span>Construction Mode active — answers stay neutral and will not reveal wiring errors.</span>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`p-3 border leading-relaxed whitespace-pre-wrap ${
              m.role === 'user'
                ? 'bg-[#1B202B] border-[#384152] text-white ml-6'
                : 'bg-[#15181F] border-[#262B35] text-[#E2E8F0] mr-3'
            }`}
          >
            <div className="text-[10px] font-mono text-[#64748B] mb-1">
              {m.role === 'user' ? 'YOU' : 'ELECTRONICS ASSISTANT'}
            </div>
            {m.content}
          </div>
        ))}

        {loading && (
          <div className="p-3 bg-[#15181F] border border-[#262B35] text-[#94A3B8] font-mono text-[11px]">
            Consulting technical documentation…
          </div>
        )}

        {errorMsg && (
          <div className="p-3 border border-rose-500/50 bg-rose-950/20 text-rose-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {messages.length <= 1 && (
          <div className="space-y-1.5 pt-2">
            <div className="text-[11px] text-[#64748B]">Suggested Questions:</div>
            {STARTER_PROMPTS.map((sp) => (
              <button
                key={sp}
                onClick={() => sendQuestion(sp)}
                className="w-full text-left px-3 py-2 border border-[#262B35] bg-[#14171D] hover:border-[#FACC15]/60 text-[#CBD5E1] cursor-pointer"
              >
                {sp}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="p-3 border-t border-[#262B35] bg-[#14171D] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a component, pinout, or test method…"
          className="flex-1 px-3 py-2 bg-[#0B0C0E] border border-[#2C3340] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="p-2 bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-40 text-[#0B0C0E] cursor-pointer"
          aria-label="Send question"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
