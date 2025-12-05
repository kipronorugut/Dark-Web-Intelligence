'use client';

import { useEffect, useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { apiClient } from '@/lib/api-client';
import { HealthStatus, Organization, RiskScoreResponse } from '@/lib/types';
import { formatNumber, formatRelativeTime } from '@/lib/utils';

export default function DashboardPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [topExposed, setTopExposed] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true);
        const [healthData, orgsData, topExposedData] = await Promise.all([
          apiClient.get<HealthStatus>('/health', {}, false).catch(() => null),
          apiClient.get<{ organizations: Organization[] }>('/api/v1/orgs').catch(() => ({ organizations: [] })),
          apiClient.get<{ organizations: any[] }>('/api/v1/exposure/top', { limit: 5 }).catch(() => ({ organizations: [] })),
        ]);

        if (healthData) setHealth(healthData);
        if (orgsData) setOrgs(orgsData.organizations);
        if (topExposedData) setTopExposed(topExposedData.organizations);
      } catch (error) {
        console.error('[Dashboard] Error loading data:', error);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, []);

  const stats = {
    totalOrgs: orgs.length,
    activeOrgs: orgs.filter((o) => o.is_active).length,
    topExposedCount: topExposed.length,
    systemHealth: health?.status === 'healthy' ? 'healthy' : 'degraded',
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="font-heading text-3xl font-bold text-text-primary mb-2">
            Dashboard
          </h1>
          <p className="text-text-secondary">
            Overview of your intelligence platform
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card variant="elevated" hover>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">Total Organizations</p>
                  <p className="text-3xl font-bold text-text-primary">
                    {isLoading ? '...' : formatNumber(stats.totalOrgs)}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-full bg-accent-light flex items-center justify-center">
                  <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card variant="elevated" hover>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">Active Organizations</p>
                  <p className="text-3xl font-bold text-text-primary">
                    {isLoading ? '...' : formatNumber(stats.activeOrgs)}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-full bg-risk-low/20 flex items-center justify-center">
                  <svg className="w-6 h-6 text-risk-low" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card variant="elevated" hover>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">Top Exposed</p>
                  <p className="text-3xl font-bold text-text-primary">
                    {isLoading ? '...' : formatNumber(stats.topExposedCount)}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-full bg-risk-high/20 flex items-center justify-center">
                  <svg className="w-6 h-6 text-risk-high" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card variant="elevated" hover>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">System Health</p>
                  <p className="text-3xl font-bold text-text-primary capitalize">
                    {isLoading ? '...' : stats.systemHealth}
                  </p>
                </div>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  stats.systemHealth === 'healthy' ? 'bg-risk-low/20' : 'bg-risk-critical/20'
                }`}>
                  <svg className={`w-6 h-6 ${
                    stats.systemHealth === 'healthy' ? 'text-risk-low' : 'text-risk-critical'
                  }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* System Health */}
        {health && (
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>System Health</CardTitle>
              <CardDescription>Current status of platform services</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center justify-between p-4 rounded-lg bg-surface">
                  <span className="text-text-secondary">Database</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    health.services.database === 'up'
                      ? 'bg-risk-low/20 text-risk-low'
                      : 'bg-risk-critical/20 text-risk-critical'
                  }`}>
                    {health.services.database}
                  </span>
                </div>
                <div className="flex items-center justify-between p-4 rounded-lg bg-surface">
                  <span className="text-text-secondary">Data Lake</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    health.services.dataLake === 'up'
                      ? 'bg-risk-low/20 text-risk-low'
                      : 'bg-risk-critical/20 text-risk-critical'
                  }`}>
                    {health.services.dataLake}
                  </span>
                </div>
                <div className="flex items-center justify-between p-4 rounded-lg bg-surface">
                  <span className="text-text-secondary">Last Check</span>
                  <span className="text-text-tertiary text-sm">
                    {formatRelativeTime(health.timestamp)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Top Exposed Organizations */}
        {topExposed.length > 0 && (
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Top Exposed Organizations</CardTitle>
              <CardDescription>Organizations with highest exposure scores</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {topExposed.map((org: any) => (
                  <div
                    key={org.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-surface hover:bg-surface-hover transition-all duration-base"
                  >
                    <div className="flex-1">
                      <h4 className="font-medium text-text-primary">{org.name}</h4>
                      <p className="text-sm text-text-tertiary">
                        {org.primary_domain || 'No domain'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-text-primary">
                        {org.current_score?.toFixed(1) || 'N/A'}
                      </p>
                      {org.delta !== null && (
                        <p className={`text-sm ${
                          org.delta > 0 ? 'text-risk-high' : 'text-risk-low'
                        }`}>
                          {org.delta > 0 ? '+' : ''}{org.delta.toFixed(1)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}

