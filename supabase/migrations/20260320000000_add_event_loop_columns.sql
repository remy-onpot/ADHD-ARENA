-- Migration: Add Event Loop tracking columns
-- Created: 2026-03-20

-- Add columns to raw_debates for event tracking
ALTER TABLE raw_debates 
ADD COLUMN IF NOT EXISTS turn_number INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS event_id UUID,
ADD COLUMN IF NOT EXISTS in_response_to UUID,
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Create indexes for event loop queries
CREATE INDEX IF NOT EXISTS idx_raw_debates_turn ON raw_debates(session_id, turn_number);
CREATE INDEX IF NOT EXISTS idx_raw_debates_event_id ON raw_debates(event_id);
CREATE INDEX IF NOT EXISTS idx_raw_debates_in_response_to ON raw_debates(in_response_to);

-- Add conversation sessions table for tracking
CREATE TABLE IF NOT EXISTS conversation_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'max_turns_reached', 'error')),
    max_turns INTEGER DEFAULT 10,
    current_turn INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}'
);

-- Enable RLS on conversation_sessions
ALTER TABLE conversation_sessions ENABLE ROW LEVEL SECURITY;

-- Permissive policy for development (restrict in production)
CREATE POLICY "Allow all operations on conversation_sessions" 
    ON conversation_sessions 
    FOR ALL 
    USING (true) 
    WITH CHECK (true);

-- Index for session lookups
CREATE INDEX IF NOT EXISTS idx_conversation_sessions_session_id ON conversation_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_conversation_sessions_status ON conversation_sessions(status);

-- Auto-update updated_at trigger (reuse existing function if exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_conversation_sessions_updated_at'
    ) THEN
        CREATE TRIGGER update_conversation_sessions_updated_at
            BEFORE UPDATE ON conversation_sessions
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Add agent visit tracking table
CREATE TABLE IF NOT EXISTS agent_visits (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id TEXT NOT NULL,
    agent_role TEXT NOT NULL,
    visit_count INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(session_id, agent_role)
);

CREATE INDEX IF NOT EXISTS idx_agent_visits_session ON agent_visits(session_id);

-- Enable RLS
ALTER TABLE agent_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations on agent_visits" 
    ON agent_visits 
    FOR ALL 
    USING (true) 
    WITH CHECK (true);
