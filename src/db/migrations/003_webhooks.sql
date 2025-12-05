-- Migration: Webhooks Table
-- Stores webhook configurations for event notifications

CREATE TABLE IF NOT EXISTS webhooks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id          UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    url             TEXT NOT NULL,
    secret          TEXT, -- For signature verification
    events          TEXT[] NOT NULL DEFAULT '{}', -- Event types to subscribe to
    headers         JSONB DEFAULT '{}'::JSONB,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    retry_count     INTEGER DEFAULT 3,
    timeout_seconds INTEGER DEFAULT 10,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhooks_org_id ON webhooks (org_id);
CREATE INDEX IF NOT EXISTS idx_webhooks_active ON webhooks (is_active);
CREATE INDEX IF NOT EXISTS idx_webhooks_events ON webhooks USING GIN (events);

-- Add comment
COMMENT ON TABLE webhooks IS 'Webhook configurations for event notifications';
COMMENT ON COLUMN webhooks.events IS 'Array of event types: alert.created, indicator.found, etc.';

