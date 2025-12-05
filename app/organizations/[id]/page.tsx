'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { apiClient } from '@/lib/api-client';
import { Organization, RiskScoreResponse } from '@/lib/types';
import { formatDate, getRiskColor } from '@/lib/utils';
import Link from 'next/link';

export default function OrganizationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orgId = params.id as string;

  const [org, setOrg] = useState<Organization | null>(null);
  const [riskScore, setRiskScore] = useState<RiskScoreResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (orgId) {
      loadData();
    }
  }, [orgId]);

  async function loadData() {
    try {
      setIsLoading(true);
      const [orgData, riskData] = await Promise.all([
        apiClient.get<Organization>(`/api/v1/orgs/${orgId}`),
        apiClient.get<RiskScoreResponse>(`/api/v1/exposure/orgs/${orgId}`).catch(() => null),
      ]);

      setOrg(orgData);
      if (riskData) setRiskScore(riskData);
    } catch (error) {
      console.error('[OrganizationDetail] Error loading:', error);
    } finally {
      setIsLoading(false);
    }
  }

  if (isLoading) {
    return (
      <MainLayout>
        <div className="text-center py-12 text-text-secondary">Loading...</div>
      </MainLayout>
    );
  }

  if (!org) {
    return (
      <MainLayout>
        <div className="text-center py-12">
          <p className="text-text-secondary mb-4">Organization not found</p>
          <Link href="/organizations">
            <Button variant="secondary">Back to Organizations</Button>
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/organizations" className="text-text-secondary hover:text-text-primary mb-2 inline-block">
              ← Back to Organizations
            </Link>
            <h1 className="font-heading text-3xl font-bold text-text-primary mb-2">
              {org.name}
            </h1>
            <p className="text-text-secondary">
              {org.legal_name || org.primary_domain || 'Organization details'}
            </p>
          </div>
        </div>

        {/* Risk Score */}
        {riskScore && (
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Exposure Risk Score</CardTitle>
              <CardDescription>Current risk assessment for this organization</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <p className="text-5xl font-bold text-text-primary mb-2">
                    {riskScore.score.toFixed(1)}
                  </p>
                  <p className="text-sm text-text-secondary">Risk Score</p>
                </div>
                {riskScore.delta_vs_previous !== undefined && (
                  <div className="flex-1">
                    <p className={`text-lg font-semibold mb-1 ${
                      riskScore.delta_vs_previous > 0 ? 'text-risk-high' : 'text-risk-low'
                    }`}>
                      {riskScore.delta_vs_previous > 0 ? '+' : ''}
                      {riskScore.delta_vs_previous.toFixed(1)} vs previous period
                    </p>
                    <p className="text-sm text-text-tertiary">
                      Period: {formatDate(riskScore.period.start)} - {formatDate(riskScore.period.end)}
                    </p>
                  </div>
                )}
              </div>
              <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-surface">
                  <p className="text-sm text-text-secondary mb-1">Credentials (30d)</p>
                  <p className="text-xl font-bold text-text-primary">
                    {riskScore.breakdown.credentials_last_30_days}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-surface">
                  <p className="text-sm text-text-secondary mb-1">High Severity</p>
                  <p className="text-xl font-bold text-text-primary">
                    {riskScore.breakdown.high_severity_sightings}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-surface">
                  <p className="text-sm text-text-secondary mb-1">Actor Reputation</p>
                  <p className="text-xl font-bold text-text-primary">
                    {riskScore.breakdown.actor_reputation_factor.toFixed(2)}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-surface">
                  <p className="text-sm text-text-secondary mb-1">Recency Factor</p>
                  <p className="text-xl font-bold text-text-primary">
                    {riskScore.breakdown.recency_factor.toFixed(2)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Organization Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-text-secondary mb-1">Name</p>
                <p className="text-text-primary">{org.name}</p>
              </div>
              {org.legal_name && (
                <div>
                  <p className="text-sm text-text-secondary mb-1">Legal Name</p>
                  <p className="text-text-primary">{org.legal_name}</p>
                </div>
              )}
              {org.primary_domain && (
                <div>
                  <p className="text-sm text-text-secondary mb-1">Primary Domain</p>
                  <p className="text-text-primary">{org.primary_domain}</p>
                </div>
              )}
              {org.sector && (
                <div>
                  <p className="text-sm text-text-secondary mb-1">Sector</p>
                  <p className="text-text-primary">{org.sector}</p>
                </div>
              )}
              {org.country_code && (
                <div>
                  <p className="text-sm text-text-secondary mb-1">Country</p>
                  <p className="text-text-primary">{org.country_code}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Domains</CardTitle>
            </CardHeader>
            <CardContent>
              {org.domains.length > 0 ? (
                <div className="space-y-2">
                  {org.domains.map((domain, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-surface text-text-primary"
                    >
                      {domain}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-text-tertiary">No domains configured</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Actions */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-3">
              <Link href={`/indicators?orgId=${orgId}`}>
                <Button variant="secondary">View Indicators</Button>
              </Link>
              <Link href={`/exposure?orgId=${orgId}`}>
                <Button variant="secondary">View Exposure History</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}

