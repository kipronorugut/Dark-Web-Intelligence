/**
 * Core Type Definitions
 * Shared types across the DarkWave platform
 */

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

export type ExposurePeriodType = 'DAY' | 'WEEK' | 'MONTH' | 'CUSTOM';

export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'SUPPRESSED';

// Database entity types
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
  created_at: Date;
  updated_at: Date;
}

export interface Source {
  id: string;
  name: string;
  source_type: SourceType;
  locator?: string;
  reliability: number;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface Artefact {
  id: string;
  source_id: string;
  storage_uri: string;
  title?: string;
  description?: string;
  captured_at?: Date;
  original_ts?: Date;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface Indicator {
  id: string;
  indicator_type: IndicatorType;
  value: string;
  normalized_value?: string;
  first_seen_at?: Date;
  last_seen_at?: Date;
  global_risk_score: number;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface Sighting {
  id: string;
  indicator_id: string;
  artefact_id: string;
  source_id: string;
  org_id?: string;
  first_seen_at: Date;
  last_seen_at: Date;
  confidence: number;
  severity: SightingSeverity;
  summary?: string;
  context: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface OrgExposureScore {
  id: string;
  org_id: string;
  period_type: ExposurePeriodType;
  period_start: Date;
  period_end: Date;
  score: number;
  delta_vs_previous?: number;
  breakdown: Record<string, any>;
  narrative?: string;
  computed_at: Date;
}

export interface Alert {
  id: string;
  org_id: string;
  indicator_id?: string;
  sighting_id?: string;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  description?: string;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
  closed_at?: Date;
}

// API request/response types
export interface SearchIndicatorsRequest {
  domains?: string[];
  emails?: string[];
  ips?: string[];
  orgName?: string;
  timeRange?: {
    start: string;
    end: string;
  };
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
    start: Date;
    end: Date;
  };
}

export interface GraphNeighborsRequest {
  nodeType: 'organization' | 'indicator' | 'actor' | 'campaign';
  nodeId: string;
  depth: number;
}

export interface GraphNode {
  id: string;
  type: string;
  label: string;
  properties: Record<string, any>;
}

export interface GraphEdge {
  from: string;
  to: string;
  type: string;
  properties: Record<string, any>;
}

export interface GraphNeighborsResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  depth: number;
}

export interface ExposureBriefRequest {
  orgId: string;
  timeRange: {
    start: string;
    end: string;
  };
  format: 'json' | 'html' | 'markdown';
}

export interface ExposureBrief {
  org: Organization;
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    total_exposures: number;
    new_exposures: number;
    risk_score: number;
    trend: 'improving' | 'deteriorating' | 'stable';
  };
  top_indicators: IndicatorExposure[];
  recommendations: string[];
  generated_at: Date;
}

// Ingestion types
export interface IngestionJob {
  id: string;
  source_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  started_at?: Date;
  completed_at?: Date;
  records_processed: number;
  errors: string[];
  metadata: Record<string, any>;
}

export interface ParsedRecord {
  type: 'credential' | 'indicator' | 'context';
  data: Record<string, any>;
  confidence: number;
  source_metadata: Record<string, any>;
}


