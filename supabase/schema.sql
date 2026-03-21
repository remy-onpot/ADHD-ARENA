-- ADHD Learning Arena Database Schema
-- Run this in your Supabase SQL Editor to set up the database

-- ============================================
-- TABLE: raw_debates
-- Stores all AI agent debate messages in real-time
-- ============================================
CREATE TABLE IF NOT EXISTS raw_debates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    session_id TEXT NOT NULL,
    agent_role TEXT NOT NULL CHECK (agent_role IN ('Explainer', 'Skeptic', 'Chaos', 'RealWorld', 'Judge', 'User')),
    content TEXT NOT NULL,
    tagged_agents TEXT[] DEFAULT '{}'
);

-- Index for faster session-based queries
CREATE INDEX IF NOT EXISTS idx_raw_debates_session_id ON raw_debates(session_id);
CREATE INDEX IF NOT EXISTS idx_raw_debates_created_at ON raw_debates(created_at);

-- ============================================
-- TABLE: knowledge_nodes
-- Stores accumulated knowledge notes with confidence scores
-- ============================================
CREATE TABLE IF NOT EXISTS knowledge_nodes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    course_id TEXT NOT NULL,
    topic TEXT NOT NULL,
    content TEXT NOT NULL,
    confidence_score TEXT NOT NULL CHECK (confidence_score IN ('red', 'yellow', 'green'))
);

-- Index for faster course-based queries
CREATE INDEX IF NOT EXISTS idx_knowledge_nodes_course_id ON knowledge_nodes(course_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_nodes_topic ON knowledge_nodes(topic);

-- Trigger to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_knowledge_nodes_updated_at
    BEFORE UPDATE ON knowledge_nodes
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ENABLE REALTIME
-- Enable real-time subscriptions for both tables
-- ============================================

-- Add tables to the publication (required for Realtime to work)
ALTER PUBLICATION supabase_realtime ADD TABLE raw_debates;
ALTER PUBLICATION supabase_realtime ADD TABLE knowledge_nodes;

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on both tables
ALTER TABLE raw_debates ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_nodes ENABLE ROW LEVEL SECURITY;

-- Policy: Allow all operations (for prototype/demo purposes)
-- In production, you would want to restrict these based on authentication
CREATE POLICY "Allow all operations on raw_debates" 
    ON raw_debates 
    FOR ALL 
    USING (true) 
    WITH CHECK (true);

CREATE POLICY "Allow all operations on knowledge_nodes" 
    ON knowledge_nodes 
    FOR ALL 
    USING (true) 
    WITH CHECK (true);

-- ============================================
-- SAMPLE DATA (Optional - for testing)
-- ============================================

-- Insert sample debate messages
INSERT INTO raw_debates (session_id, agent_role, content, tagged_agents) VALUES
('demo-session', 'Explainer', 'Welcome to the ADHD Learning Arena! I''m here to break down complex topics into digestible pieces.', ARRAY[]::TEXT[]),
('demo-session', 'Skeptic', 'Hold on there, Explainer. Let''s not oversimplify things. We need to question every assumption.', ARRAY['Explainer']),
('demo-session', 'Judge', 'Let''s keep it civil, agents. We''re here to learn together.', ARRAY[]::TEXT[]);

-- Insert sample knowledge nodes
INSERT INTO knowledge_nodes (course_id, topic, content, confidence_score) VALUES
('adhd-basics', 'What is ADHD?', 'ADHD (Attention-Deficit/Hyperactivity Disorder) is a neurodevelopmental condition characterized by differences in brain development and activity that affect attention, impulsivity, and energy levels.', 'green'),
('adhd-basics', 'Executive Function', 'Executive functions are cognitive processes including working memory, flexible thinking, and self-control. ADHD often impacts these functions.', 'yellow'),
('adhd-basics', 'Dopamine Regulation', 'People with ADHD often have different dopamine regulation patterns, which affects motivation and reward processing.', 'red');
