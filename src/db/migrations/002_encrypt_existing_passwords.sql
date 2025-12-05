-- Migration: Encrypt Existing Passwords
-- This migration marks existing credentials for encryption
-- Actual encryption should be done via application-level script

-- Add encryption status to indicators metadata
-- Existing passwords should be marked as needing encryption
UPDATE indicators
SET metadata = jsonb_set(
  COALESCE(metadata, '{}'::jsonb),
  '{encryption_status}',
  '"needs_encryption"'
)
WHERE indicator_type = 'CREDENTIAL'
AND metadata->>'password' IS NOT NULL
AND (metadata->>'encrypted' IS NULL OR metadata->>'encrypted' = 'false');

-- Add index for finding unencrypted credentials
CREATE INDEX IF NOT EXISTS idx_indicators_encryption_status 
ON indicators USING GIN ((metadata->'encryption_status'))
WHERE indicator_type = 'CREDENTIAL';

-- Add comment
COMMENT ON INDEX idx_indicators_encryption_status IS 
'Index for finding credentials that need encryption';

