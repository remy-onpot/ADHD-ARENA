/**
 * Agent roles available in the system
 */
export type AgentRole = 
  | 'Explainer' 
  | 'Skeptic' 
  | 'Chaos' 
  | 'RealWorld' 
  | 'Judge' 
  | 'Sarcastic'
  | 'Memer'
  | 'User'
  | 'System';

/**
 * Agent configuration type
 */
export interface AgentConfig {
  role: AgentRole;
  systemPrompt: string;
  temperature: number;
  icon: string;
  color: string;
  bgColor?: string;
  borderColor?: string;
  description: string;
}

/**
 * Agent strategy interface for Strategy Pattern
 */
export interface AgentStrategy {
  getConfig(): AgentConfig;
  shouldHandle(message: string): boolean;
}

/**
 * Display configuration for each agent
 */
export const AGENT_DISPLAY_CONFIG: Record<AgentRole, { 
  label: string; 
  color: string; 
  bgColor: string;
  borderColor: string;
}> = {
  Explainer: {
    label: 'Explainer',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/30',
  },
  Skeptic: {
    label: 'Skeptic',
    color: 'text-rose-400',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/30',
  },
  Chaos: {
    label: 'Chaos',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
  },
  RealWorld: {
    label: 'RealWorld',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
  },
  Judge: {
    label: 'Judge',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
  },
  Sarcastic: {
    label: 'Sarcastic',
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/30',
  },
  Memer: {
    label: 'Memer',
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/10',
    borderColor: 'border-pink-500/30',
  },
  User: {
    label: 'You',
    color: 'text-slate-300',
    bgColor: 'bg-slate-700/50',
    borderColor: 'border-slate-600/50',
  },
  System: {
    label: 'System',
    color: 'text-gray-400',
    bgColor: 'bg-gray-500/10',
    borderColor: 'border-gray-500/30',
  },
};
