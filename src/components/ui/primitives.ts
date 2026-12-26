import { clsx, type ClassValue } from 'clsx';
import { cva } from 'class-variance-authority';

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

export const pillButtonVariants = cva(
  'press-scale inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-40 cursor-pointer',
  {
    variants: {
      intent: {
        primary: 'bg-primary text-on-primary hover:opacity-95',
        secondary: 'bg-secondary text-on-secondary hover:opacity-95',
        surface: 'bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest',
        active: 'bg-pill-active text-on-pill-active',
        coral: 'bg-coral text-on-coral hover:opacity-95',
        ghost: 'text-on-surface-variant hover:text-on-surface',
      },
      size: {
        sm: 'px-3.5 py-1.5 text-xs',
        md: 'px-5 py-2.5 text-sm',
        lg: 'px-6 py-3.5 text-sm',
      },
    },
    defaultVariants: {
      intent: 'surface',
      size: 'md',
    },
  }
);

export const clayCardVariants = cva('rounded-xl p-6', {
  variants: {
    tone: {
      obsidian: 'bg-surface-container border border-outline-variant text-on-surface',
      lime: 'bg-primary text-on-primary clay-highlight',
      yellow: 'bg-secondary text-on-secondary clay-highlight',
      cyan: 'bg-tertiary text-on-tertiary clay-highlight',
      coral: 'bg-coral text-on-coral clay-highlight',
      violet: 'bg-violet text-on-violet clay-highlight',
    },
  },
  defaultVariants: {
    tone: 'obsidian',
  },
});
