'use client';

import { useEffect, useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { apiClient } from '@/lib/api-client';
import { HealthStatus } from '@/lib/types';
import { formatRelativeTime } from '@/lib/utils';

export default function MonitoringPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  useEffect(() => {
    loadHealth();
    const interval = setInterval(() => {
      loadHealth();
    }, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, []);

  async function loadHealth() {
    try {
      const data = await apiClient.get<HealthStatus>('/health', {}, false);
      setHealth(data);
      setLastUpdate(new Date());
    } catch (error) {
      console.error('[Monitoring] Error loading health:', error);
      setHealth({
        status: 'unhealthy',
        services: {
          database: 'down',
          dataLake: 'down',
        },
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsLoading(false);
    }
  }

  const isHealthy = health?.status === 'healthy';

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="font-heading text-3xl font-bold text-text-primary mb-2">
            Platform Monitoring
          </h1>
          <p className="text-text-secondary">
            Real-time monitoring of platform services and health
          </p>
        </div>

        {/* Overall Status */}
        <Card variant="elevated">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>System Status</CardTitle>
                <CardDescription>
                  Last updated: {formatRelativeTime(lastUpdate)}
                </CardDescription>
              </div>
              <div className="flex items-center gap-3">
                <div
                  className={`w-4 h-4 rounded-full ${
                    isHealthy ? 'bg-risk-low animate-glow' : 'bg-risk-critical'
                  }`}
                />
                <span className="text-lg font-semibold text-text-primary capitalize">
                  {health?.status || 'Unknown'}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-text-secondary">Loading...</div>
            ) : health ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  className={`p-6 rounded-lg border-2 ${
                    health.services.database === 'up'
                      ? 'bg-risk-low/10 border-risk-low/50'
                      : 'bg-risk-critical/10 border-risk-critical/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-medium text-text-primary">Database</h3>
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-3 h-3 rounded-full ${
                          health.services.database === 'up' ? 'bg-risk-low' : 'bg-risk-critical'
                        }`}
                      />
                      <span className="text-sm font-medium text-text-primary capitalize">
                        {health.services.database}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-text-secondary">
                    PostgreSQL connection status
                  </p>
                </div>

                <div
                  className={`p-6 rounded-lg border-2 ${
                    health.services.dataLake === 'up'
                      ? 'bg-risk-low/10 border-risk-low/50'
                      : 'bg-risk-critical/10 border-risk-critical/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-medium text-text-primary">Data Lake</h3>
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-3 h-3 rounded-full ${
                          health.services.dataLake === 'up' ? 'bg-risk-low' : 'bg-risk-critical'
                        }`}
                      />
                      <span className="text-sm font-medium text-text-primary capitalize">
                        {health.services.dataLake}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-text-secondary">
                    MinIO/S3 storage status
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-text-secondary">
                Unable to fetch health status
              </div>
            )}
          </CardContent>
        </Card>

        {/* System Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>API Endpoints</CardTitle>
              <CardDescription>Available API endpoints</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-surface">
                  <p className="text-sm font-medium text-text-primary mb-1">Health Check</p>
                  <p className="text-xs text-text-tertiary font-mono">
                    GET /health
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-surface">
                  <p className="text-sm font-medium text-text-primary mb-1">Organizations</p>
                  <p className="text-xs text-text-tertiary font-mono">
                    GET /api/v1/orgs
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-surface">
                  <p className="text-sm font-medium text-text-primary mb-1">Indicators</p>
                  <p className="text-xs text-text-tertiary font-mono">
                    GET /api/v1/indicators/search
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-surface">
                  <p className="text-sm font-medium text-text-primary mb-1">Exposure</p>
                  <p className="text-xs text-text-tertiary font-mono">
                    GET /api/v1/exposure/orgs/:id
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Platform Information</CardTitle>
              <CardDescription>System configuration and details</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 rounded-lg bg-surface">
                  <span className="text-sm text-text-secondary">Environment</span>
                  <span className="text-sm font-medium text-text-primary">
                    {process.env.NODE_ENV || 'development'}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-lg bg-surface">
                  <span className="text-sm text-text-secondary">API URL</span>
                  <span className="text-xs font-mono text-text-tertiary">
                    {process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-lg bg-surface">
                  <span className="text-sm text-text-secondary">Auto-refresh</span>
                  <span className="text-sm font-medium text-text-primary">30s</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}

