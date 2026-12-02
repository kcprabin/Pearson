import React from 'react';
import { Sparkles } from 'lucide-react';

interface PromptChipsProps {
  onSelectPrompt: (prompt: string) => void;
  disabled?: boolean;
}

const STARTER_PROMPTS = [
  "Summarize today's orders and revenue",
  'Which menu items received negative feedback this week?',
  'Audit current pgvector menu index',
];

export const PromptChips: React.FC<PromptChipsProps> = ({
  onSelectPrompt,
  disabled = false,
}) => {
  return (
    <div className="flex flex-wrap gap-2">
      {STARTER_PROMPTS.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelectPrompt(prompt)}
          className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50/70 px-3 py-1.5 text-xs font-medium text-violet-700 transition hover:border-violet-300 hover:bg-violet-100/80 disabled:opacity-50 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300 dark:hover:bg-violet-500/20"
        >
          <Sparkles size={12} className="text-violet-500" />
          <span>{prompt}</span>
        </button>
      ))}
    </div>
  );
};
