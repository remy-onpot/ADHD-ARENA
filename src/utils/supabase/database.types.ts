export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      raw_debates: {
        Row: {
          id: string;
          created_at: string;
          session_id: string;
          agent_role: 'Explainer' | 'Skeptic' | 'Chaos' | 'RealWorld' | 'Judge' | 'Sarcastic' | 'Memer' | 'User';
          content: string;
          tagged_agents: string[];
          // Event Loop columns
          turn_number: number;
          event_id: string | null;
          in_response_to: string | null;
          metadata: Json;
        };
        Insert: {
          id?: string;
          created_at?: string;
          session_id: string;
          agent_role: 'Explainer' | 'Skeptic' | 'Chaos' | 'RealWorld' | 'Judge' | 'Sarcastic' | 'Memer' | 'User';
          content: string;
          tagged_agents?: string[];
          turn_number?: number;
          event_id?: string | null;
          in_response_to?: string | null;
          metadata?: Json;
        };
        Update: {
          id?: string;
          created_at?: string;
          session_id?: string;
          agent_role?: 'Explainer' | 'Skeptic' | 'Chaos' | 'RealWorld' | 'Judge' | 'User';
          content?: string;
          tagged_agents?: string[];
          turn_number?: number;
          event_id?: string | null;
          in_response_to?: string | null;
          metadata?: Json;
        };
      };
      knowledge_nodes: {
        Row: {
          id: string;
          created_at: string;
          updated_at: string;
          course_id: string;
          topic: string;
          content: string;
          confidence_score: 'red' | 'yellow' | 'green';
        };
        Insert: {
          id?: string;
          created_at?: string;
          updated_at?: string;
          course_id: string;
          topic: string;
          content: string;
          confidence_score: 'red' | 'yellow' | 'green';
        };
        Update: {
          id?: string;
          created_at?: string;
          updated_at?: string;
          course_id?: string;
          topic?: string;
          content?: string;
          confidence_score?: 'red' | 'yellow' | 'green';
        };
      };
      conversation_sessions: {
        Row: {
          id: string;
          session_id: string;
          created_at: string;
          updated_at: string;
          status: 'active' | 'completed' | 'max_turns_reached' | 'error';
          max_turns: number;
          current_turn: number;
          metadata: Json;
        };
        Insert: {
          id?: string;
          session_id: string;
          created_at?: string;
          updated_at?: string;
          status?: 'active' | 'completed' | 'max_turns_reached' | 'error';
          max_turns?: number;
          current_turn?: number;
          metadata?: Json;
        };
        Update: {
          id?: string;
          session_id?: string;
          created_at?: string;
          updated_at?: string;
          status?: 'active' | 'completed' | 'max_turns_reached' | 'error';
          max_turns?: number;
          current_turn?: number;
          metadata?: Json;
        };
      };
      agent_visits: {
        Row: {
          id: string;
          session_id: string;
          agent_role: string;
          visit_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          agent_role: string;
          visit_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          agent_role?: string;
          visit_count?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
  };
}
