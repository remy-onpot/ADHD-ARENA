import { AgentRole, AgentConfig, AGENT_DISPLAY_CONFIG } from '@/types/agent';
import { agentRouter } from '@/services/chat/agent-router';

/**
 * Get agent configuration by role
 */
export function getAgentConfig(role: AgentRole | string): AgentConfig & {
  label: string;
  bgColor: string;
  borderColor: string;
} {
  const config = agentRouter.getConfig(role as AgentRole);
  const display = AGENT_DISPLAY_CONFIG[role as AgentRole] || AGENT_DISPLAY_CONFIG.User;
  
  return {
    ...config,
    ...display,
  };
}

/**
 * Get all available agents (excluding User)
 */
export function getAvailableAgents(): AgentRole[] {
  return ['Explainer', 'Skeptic', 'Chaos', 'RealWorld', 'Judge', 'Sarcastic', 'Memer'];
}

/**
 * Check if a role is a valid agent
 */
export function isValidAgent(role: string): role is AgentRole {
  return ['Explainer', 'Skeptic', 'Chaos', 'RealWorld', 'Judge', 'Sarcastic', 'Memer', 'User'].includes(role);
}
