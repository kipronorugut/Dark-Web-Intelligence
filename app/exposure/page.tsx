'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { apiClient } from '@/lib/api-client';
import { Organization, RiskScoreResponse, OrgExposureScore } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';

export default function ExposurePage() {
  const searchParams = useSearchParams();
  const orgId = searchParams.get('orgId');

  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [riskScore, setRiskScore] = useState<RiskScoreResponse | null>(null);
  const [history, setHistory] = useState<OrgExposureScore[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadOrganizations();
  }, []);

  useEffect(() => {
    if (orgId) {
      const org = orgs.find((o) => o.id === orgId);
      if (org) {
        setSelectedOrg(org);
        loadExposureData(org.id);
      }
    }
  }, [orgId, orgs]);

  async function loadOrganizations() {
    try {
      const data = await apiClient.get<{ organizations: Organization[] }>('/api/v1/orgs');
      setOrgs(data.organizations);
    } catch (error) {
      console.error('[Exposure] Error loading orgs:', error);
    }
  }

  async function loadExposureData(orgId: string) {
    setIsLoading(true);
    try {
      const [scoreData, historyData] = await Promise.all([
        apiClient.get<RiskScoreResponse>(`/api/v1/exposure/orgs/${orgId}`).catch(() => null),
        apiClient.get<{ scores: OrgExposureScore[] }>(`/api/v1/exposure/orgs/${orgId}/history`).catch(() => ({ scores: [] })),
      ]);

      if (scoreData) setRiskScore(scoreData);
      if (historyData) setHistory(historyData.scores);
    } catch (error) {
      console.error('[Exposure] Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  }

  function handleOrgSelect(org: Organization) {
    setSelectedOrg(org);
    loadExposureData(org.id);
  }

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="font-heading text-3xl font-bold text-text-primary mb-2">
            Exposure Tracking
          </h1>
          <p className="text-text-secondary">
            Monitor and analyze organization exposure scores over time
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Organization Selector */}
          <Card variant="elevated" className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Organizations</CardTitle>
              <CardDescription>Select an organization to view exposure</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {orgs.map((org) => (
                  <button
                    key={org.id}
                    onClick={() => handleOrgSelect(org)}
                    className={`w-full text-left p-3 rounded-lg transition-all duration-base ${
                      selectedOrg?.id === org.id
                        ? 'bg-surface-hover border border-accent'
                        : 'bg-surface hover:bg-surface-hover border border-transparent'
                    }`}
                  >
                    <p className="font-medium text-text-primary">{org.name}</p>
                    {org.primary_domain && (
                      <p className="text-xs text-text-tertiary mt-1">{org.primary_domain}</p>
                    )}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Exposure Details */}
          <div className="lg:col-span-2 space-y-6">
            {!selectedOrg ? (
              <Card variant="elevated">
                <CardContent className="py-12 text-center text-text-secondary">
                  Select an organization to view exposure details
                </CardContent>
              </Card>
            ) : isLoading ? (
              <Card variant="elevated">
                <CardContent className="py-12 text-center text-text-secondary">
                  Loading...
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Current Score */}
                {riskScore && (
                  <Card variant="elevated">
                    <CardHeader>
                      <CardTitle>Current Exposure Score</CardTitle>
                      <CardDescription>
                        {riskScore.org_name} - {formatDate(riskScore.period.start)} to{' '}
                        {formatDate(riskScore.period.end)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-6 mb-6">
                        <div className="text-center">
                          <p className="text-5xl font-bold text-text-primary mb-2">
                            {riskScore.score.toFixed(1)}
                          </p>
                          <p className="text-sm text-text-secondary">Current Score</p>
                        </div>
                        {riskScore.delta_vs_previous !== undefined && (
                          <div className="flex-1">
                            <p
                              className={`text-lg font-semibold mb-1 ${
                                riskScore.delta_vs_previous > 0
                                  ? 'text-risk-high'
                                  : 'text-risk-low'
                              }`}
                            >
                              {riskScore.delta_vs_previous > 0 ? '+' : ''}
                              {riskScore.delta_vs_previous.toFixed(1)} vs previous period
                            </p>
                            <p className="text-sm text-text-tertiary">
                              {riskScore.delta_vs_previous > 0
                                ? 'Exposure increased'
                                : 'Exposure decreased'}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="p-4 rounded-lg bg-surface">
                          <p className="text-xs text-text-secondary mb-1">Credentials (30d)</p>
                          <p className="text-xl font-bold text-text-primary">
                            {riskScore.breakdown.credentials_last_30_days}
                          </p>
                        </div>
                        <div className="p-4 rounded-lg bg-surface">
                          <p className="text-xs text-text-secondary mb-1">High Severity</p>
                          <p className="text-xl font-bold text-text-primary">
                            {riskScore.breakdown.high_severity_sightings}
                          </p>
                        </div>
                        <div className="p-4 rounded-lg bg-surface">
                          <p className="text-xs text-text-secondary mb-1">Actor Reputation</p>
                          <p className="text-xl font-bold text-text-primary">
                            {riskScore.breakdown.actor_reputation_factor.toFixed(2)}
                          </p>
                        </div>
                        <div className="p-4 rounded-lg bg-surface">
                          <p className="text-xs text-text-secondary mb-1">Recency Factor</p>
                          <p className="text-xl font-bold text-text-primary">
                            {riskScore.breakdown.recency_factor.toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* History */}
                {history.length > 0 && (
                  <Card variant="elevated">
                    <CardHeader>
                      <CardTitle>Exposure History</CardTitle>
                      <CardDescription>Historical exposure scores over time</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {history.map((score) => (
                          <div
                            key={score.id}
                            className="flex items-center justify-between p-4 rounded-lg bg-surface border border-border"
                          >
                            <div className="flex-1">
                              <p className="text-sm text-text-secondary mb-1">
                                {score.period_type} period
                              </p>
                              <p className="text-xs text-text-tertiary">
                                {formatDate(score.period_start)} - {formatDate(score.period_end)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-xl font-bold text-text-primary mb-1">
                                {score.score.toFixed(1)}
                              </p>
                              {score.delta_vs_previous !== undefined && (
                                <p
                                  className={`text-sm ${
                                    score.delta_vs_previous > 0
                                      ? 'text-risk-high'
                                      : 'text-risk-low'
                                  }`}
                                >
                                  {score.delta_vs_previous > 0 ? '+' : ''}
                                  {score.delta_vs_previous.toFixed(1)}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Link href={`/organizations/${selectedOrg.id}`}>
                  <Button variant="secondary" className="w-full">
                    View Full Organization Details
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}

