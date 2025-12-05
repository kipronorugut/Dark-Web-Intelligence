// Frontend type definitions matching backend types

export type IndicatorType =
  | 'EMAIL'
  | 'DOMAIN'
  | 'IP_ADDRESS'
  | 'URL'
  | 'HASH'
  | 'USERNAME'
  | 'CREDENTIAL'
  | 'TOKEN'
  | 'OTHER';

export type SourceType =
  | 'STEALER_DUMP'
  | 'TELEGRAM'
  | 'BREACH_FEED'
  | 'PASTE_SITE'
  | 'MARKETPLACE'
  | 'OTHER';

export type SightingSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'SUPPRESSED';

export interface Organization {
  id: string;
  name: string;
  legal_name?: string;
  primary_domain?: string;
  domains: string[];
  sector?: string;
  country_code?: string;
  external_ref?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Indicator {
  id: string;
  indicator_type: IndicatorType;
  value: string;
  normalized_value?: string;
  first_seen_at?: string;
  last_seen_at?: string;
  global_risk_score: number;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface Sighting {
  id: string;
  indicator_id: string;
  artefact_id: string;
  source_id: string;
  org_id?: string;
  first_seen_at: string;
  last_seen_at: string;
  confidence: number;
  severity: SightingSeverity;
  summary?: string;
  context: Record<string, any>;
  created_at: string;
  updated_at: string;
  org_name?: string;
  source_name?: string;
}

export interface IndicatorExposure {
  indicator: Indicator;
  sightings: Sighting[];
  org?: Organization;
  risk_score: number;
}

export interface SearchIndicatorsResponse {
  exposures: IndicatorExposure[];
  total: number;
  query_time_ms: number;
}

export interface RiskScoreResponse {
  org_id: string;
  org_name: string;
  score: number;
  delta_vs_previous?: number;
  breakdown: {
    credentials_last_30_days: number;
    high_severity_sightings: number;
    actor_reputation_factor: number;
    recency_factor: number;
  };
  period: {
    start: string;
    end: string;
  };
}

export interface OrgExposureScore {
  id: string;
  org_id: string;
  period_type: 'DAY' | 'WEEK' | 'MONTH' | 'CUSTOM';
  period_start: string;
  period_end: string;
  score: number;
  delta_vs_previous?: number;
  breakdown: Record<string, any>;
  narrative?: string;
  computed_at: string;
}

export interface HealthStatus {
  status: 'healthy' | 'unhealthy';
  services: {
    database: 'up' | 'down';
    dataLake: 'up' | 'down';
  };
  timestamp: string;
}

