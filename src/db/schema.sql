-- DarkWave Intelligence Platform - Database Schema
-- PostgreSQL DDL for MVP

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================================
-- CORE ENUMS
-- ============================================================================

CREATE TYPE indicator_type AS ENUM (
    'EMAIL',
    'DOMAIN',
    'IP_ADDRESS',
    'URL',
    'HASH',
    'USERNAME',
    'CREDENTIAL',
    'TOKEN',
    'OTHER'
);

CREATE TYPE source_type AS ENUM (
    'STEALER_DUMP',
    'TELEGRAM',
    'BREACH_FEED',
    'PASTE_SITE',
    'MARKETPLACE',
    'OTHER'
);

CREATE TYPE sighting_severity AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

CREATE TYPE exposure_period_type AS ENUM ('DAY', 'WEEK', 'MONTH', 'CUSTOM');

CREATE TYPE alert_severity AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

CREATE TYPE alert_status AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'SUPPRESSED');

-- ============================================================================
-- ORGANIZATIONS
-- ============================================================================

CREATE TABLE organizations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    legal_name      VARCHAR(512),
    primary_domain  VARCHAR(255),
    domains         TEXT[] DEFAULT '{}',
    sector          VARCHAR(128),
    country_code    CHAR(2),
    external_ref    VARCHAR(255),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organizations_primary_domain ON organizations (primary_domain);
CREATE INDEX idx_organizations_domains_gin ON organizations USING GIN (domains);
CREATE INDEX idx_organizations_name_trgm ON organizations USING GIN (name gin_trgm_ops);
CREATE INDEX idx_organizations_is_active ON organizations (is_active);

-- ============================================================================
-- SOURCES
-- ============================================================================

CREATE TABLE sources (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    source_type     source_type NOT NULL,
    locator         TEXT,
    reliability     NUMERIC(3,2) DEFAULT 0.5 CHECK (reliability >= 0 AND reliability <= 1),
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sources_type ON sources (source_type);
CREATE INDEX idx_sources_reliability ON sources (reliability);

-- ============================================================================
-- ARTEFACTS
-- ============================================================================

CREATE TABLE artefacts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id       UUID NOT NULL REFERENCES sources(id) ON DELETE RESTRICT,
    storage_uri     TEXT NOT NULL,
    title           TEXT,
    description     TEXT,
    captured_at     TIMESTAMPTZ,
    original_ts     TIMESTAMPTZ,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_artefacts_source_id ON artefacts (source_id);
CREATE INDEX idx_artefacts_captured_at ON artefacts (captured_at);
CREATE INDEX idx_artefacts_original_ts ON artefacts (original_ts);

-- ============================================================================
-- INDICATORS
-- ============================================================================

CREATE TABLE indicators (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    indicator_type      indicator_type NOT NULL,
    value               TEXT NOT NULL,
    normalized_value    TEXT,
    first_seen_at       TIMESTAMPTZ,
    last_seen_at        TIMESTAMPTZ,
    global_risk_score   NUMERIC(5,2) DEFAULT 0.0 CHECK (global_risk_score >= 0 AND global_risk_score <= 100),
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(indicator_type, value)
);

CREATE INDEX idx_indicators_value ON indicators (value);
CREATE INDEX idx_indicators_type_value ON indicators (indicator_type, value);
CREATE INDEX idx_indicators_value_trgm ON indicators USING GIN (value gin_trgm_ops);
CREATE INDEX idx_indicators_first_seen_at ON indicators (first_seen_at);
CREATE INDEX idx_indicators_last_seen_at ON indicators (last_seen_at);
CREATE INDEX idx_indicators_risk_score ON indicators (global_risk_score);

-- ============================================================================
-- SIGHTINGS
-- ============================================================================

CREATE TABLE sightings (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    indicator_id        UUID NOT NULL REFERENCES indicators(id) ON DELETE CASCADE,
    artefact_id         UUID NOT NULL REFERENCES artefacts(id) ON DELETE CASCADE,
    source_id           UUID NOT NULL REFERENCES sources(id) ON DELETE RESTRICT,
    org_id              UUID REFERENCES organizations(id) ON DELETE SET NULL,
    first_seen_at       TIMESTAMPTZ NOT NULL,
    last_seen_at        TIMESTAMPTZ NOT NULL,
    confidence          NUMERIC(3,2) NOT NULL DEFAULT 0.8 CHECK (confidence >= 0 AND confidence <= 1),
    severity            sighting_severity NOT NULL DEFAULT 'MEDIUM',
    summary             TEXT,
    context             JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sightings_indicator_id ON sightings (indicator_id);
CREATE INDEX idx_sightings_org_id ON sightings (org_id);
CREATE INDEX idx_sightings_source_id ON sightings (source_id);
CREATE INDEX idx_sightings_artefact_id ON sightings (artefact_id);
CREATE INDEX idx_sightings_first_seen_at ON sightings (first_seen_at);
CREATE INDEX idx_sightings_last_seen_at ON sightings (last_seen_at);
CREATE INDEX idx_sightings_org_time ON sightings (org_id, first_seen_at);
CREATE INDEX idx_sightings_severity ON sightings (severity);
CREATE INDEX idx_sightings_confidence ON sightings (confidence);

-- ============================================================================
-- ORGANIZATION EXPOSURE SCORES
-- ============================================================================

CREATE TABLE org_exposure_scores (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id              UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    period_type         exposure_period_type NOT NULL DEFAULT 'MONTH',
    period_start        DATE NOT NULL,
    period_end          DATE NOT NULL,
    score               NUMERIC(5,2) NOT NULL CHECK (score >= 0 AND score <= 100),
    delta_vs_previous   NUMERIC(6,2),
    breakdown           JSONB NOT NULL DEFAULT '{}'::JSONB,
    narrative           TEXT,
    computed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_org_exposure_period
    ON org_exposure_scores (org_id, period_type, period_start, period_end);

CREATE INDEX idx_org_exposure_scores_org_id ON org_exposure_scores (org_id);
CREATE INDEX idx_org_exposure_scores_period_start ON org_exposure_scores (period_start);
CREATE INDEX idx_org_exposure_scores_score ON org_exposure_scores (score);

-- ============================================================================
-- ALERTS
-- ============================================================================

CREATE TABLE alerts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    indicator_id    UUID REFERENCES indicators(id) ON DELETE SET NULL,
    sighting_id     UUID REFERENCES sightings(id) ON DELETE SET NULL,
    severity        alert_severity NOT NULL,
    status          alert_status NOT NULL DEFAULT 'OPEN',
    title           TEXT NOT NULL,
    description     TEXT,
    metadata        JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at       TIMESTAMPTZ
);

CREATE INDEX idx_alerts_org_status ON alerts (org_id, status);
CREATE INDEX idx_alerts_created_at ON alerts (created_at);
CREATE INDEX idx_alerts_severity ON alerts (severity);
CREATE INDEX idx_alerts_indicator_id ON alerts (indicator_id);

-- ============================================================================
-- ACTORS (for future graph expansion)
-- ============================================================================

CREATE TABLE actors (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    handle          VARCHAR(255) NOT NULL,
    aliases         TEXT[] DEFAULT '{}',
    reputation_score NUMERIC(3,2) DEFAULT 0.5 CHECK (reputation_score >= 0 AND reputation_score <= 1),
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_actors_handle ON actors (handle);
CREATE INDEX idx_actors_aliases_gin ON actors USING GIN (aliases);

-- ============================================================================
-- CAMPAIGNS (for future graph expansion)
-- ============================================================================

CREATE TABLE campaigns (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    status          VARCHAR(50) DEFAULT 'ACTIVE',
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_campaigns_status ON campaigns (status);
CREATE INDEX idx_campaigns_name ON campaigns (name);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Auto-update updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sources_updated_at BEFORE UPDATE ON sources
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_artefacts_updated_at BEFORE UPDATE ON artefacts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_indicators_updated_at BEFORE UPDATE ON indicators
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sightings_updated_at BEFORE UPDATE ON sightings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alerts_updated_at BEFORE UPDATE ON alerts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_actors_updated_at BEFORE UPDATE ON actors
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to automatically update indicator first_seen_at and last_seen_at
CREATE OR REPLACE FUNCTION update_indicator_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE indicators
    SET 
        first_seen_at = COALESCE(
            LEAST(indicators.first_seen_at, NEW.first_seen_at),
            NEW.first_seen_at
        ),
        last_seen_at = GREATEST(
            COALESCE(indicators.last_seen_at, NEW.last_seen_at),
            NEW.last_seen_at
        )
    WHERE id = NEW.indicator_id;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_indicator_timestamps_trigger
    AFTER INSERT OR UPDATE ON sightings
    FOR EACH ROW EXECUTE FUNCTION update_indicator_timestamps();


