'use client';

import { useEffect, useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { apiClient } from '@/lib/api-client';
import { SearchIndicatorsResponse, IndicatorExposure } from '@/lib/types';
import { formatDate, getRiskColor, getRiskBgColor } from '@/lib/utils';

export default function IndicatorsPage() {
  const [searchResults, setSearchResults] = useState<SearchIndicatorsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchParams, setSearchParams] = useState({
    domains: '',
    emails: '',
    ips: '',
    orgName: '',
  });

  async function handleSearch() {
    setIsLoading(true);
    try {
      const params: Record<string, string> = {};
      if (searchParams.domains) params.domains = searchParams.domains;
      if (searchParams.emails) params.emails = searchParams.emails;
      if (searchParams.ips) params.ips = searchParams.ips;
      if (searchParams.orgName) params.orgName = searchParams.orgName;

      const data = await apiClient.get<SearchIndicatorsResponse>('/api/v1/indicators/search', params);
      setSearchResults(data);
    } catch (error) {
      console.error('[Indicators] Search error:', error);
      alert('Search failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="font-heading text-3xl font-bold text-text-primary mb-2">
            Indicator Search
          </h1>
          <p className="text-text-secondary">
            Search for exposed indicators across dark web sources
          </p>
        </div>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Search Parameters</CardTitle>
            <CardDescription>Enter one or more search criteria</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <Input
                label="Domains (comma-separated)"
                value={searchParams.domains}
                onChange={(e) => setSearchParams({ ...searchParams, domains: e.target.value })}
                placeholder="example.com, subdomain.example.com"
              />
              <Input
                label="Emails (comma-separated)"
                value={searchParams.emails}
                onChange={(e) => setSearchParams({ ...searchParams, emails: e.target.value })}
                placeholder="user@example.com"
              />
              <Input
                label="IP Addresses (comma-separated)"
                value={searchParams.ips}
                onChange={(e) => setSearchParams({ ...searchParams, ips: e.target.value })}
                placeholder="1.2.3.4, 5.6.7.8"
              />
              <Input
                label="Organization Name"
                value={searchParams.orgName}
                onChange={(e) => setSearchParams({ ...searchParams, orgName: e.target.value })}
                placeholder="Organization name"
              />
            </div>
            <Button onClick={handleSearch} isLoading={isLoading} className="w-full md:w-auto">
              Search Indicators
            </Button>
          </CardContent>
        </Card>

        {searchResults && (
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Search Results</CardTitle>
              <CardDescription>
                Found {searchResults.total} exposure{searchResults.total !== 1 ? 's' : ''} in{' '}
                {searchResults.query_time_ms}ms
              </CardDescription>
            </CardHeader>
            <CardContent>
              {searchResults.exposures.length === 0 ? (
                <div className="text-center py-12 text-text-secondary">
                  No indicators found matching your search criteria
                </div>
              ) : (
                <div className="space-y-4">
                  {searchResults.exposures.map((exposure: IndicatorExposure) => (
                    <div
                      key={exposure.indicator.id}
                      className="p-4 rounded-lg bg-surface border border-border hover:border-border-hover transition-all duration-base"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <span className="px-2 py-1 rounded text-xs font-medium bg-accent-light text-accent">
                              {exposure.indicator.indicator_type}
                            </span>
                            <span className="font-mono text-text-primary font-medium">
                              {exposure.indicator.value}
                            </span>
                          </div>
                          {exposure.org && (
                            <p className="text-sm text-text-secondary">
                              Organization: {exposure.org.name}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-text-primary mb-1">
                            {exposure.risk_score.toFixed(1)}
                          </p>
                          <p className="text-xs text-text-tertiary">Risk Score</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                        <div>
                          <p className="text-xs text-text-secondary mb-1">First Seen</p>
                          <p className="text-sm text-text-primary">
                            {exposure.indicator.first_seen_at
                              ? formatDate(exposure.indicator.first_seen_at)
                              : 'Unknown'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-text-secondary mb-1">Last Seen</p>
                          <p className="text-sm text-text-primary">
                            {exposure.indicator.last_seen_at
                              ? formatDate(exposure.indicator.last_seen_at)
                              : 'Unknown'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-text-secondary mb-1">Sightings</p>
                          <p className="text-sm text-text-primary">
                            {exposure.sightings.length} occurrence{exposure.sightings.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>

                      {exposure.sightings.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-border">
                          <p className="text-xs text-text-secondary mb-2">Sighting Details</p>
                          <div className="space-y-2">
                            {exposure.sightings.slice(0, 3).map((sighting) => (
                              <div
                                key={sighting.id}
                                className={`p-2 rounded border ${getRiskBgColor(sighting.severity)}`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className={`text-xs font-medium ${getRiskColor(sighting.severity)}`}>
                                    {sighting.severity}
                                  </span>
                                  <span className="text-xs text-text-secondary">
                                    Confidence: {(sighting.confidence * 100).toFixed(0)}%
                                  </span>
                                </div>
                                {sighting.first_seen_at && (
                                  <p className="text-xs text-text-tertiary mt-1">
                                    {formatDate(sighting.first_seen_at)}
                                  </p>
                                )}
                              </div>
                            ))}
                            {exposure.sightings.length > 3 && (
                              <p className="text-xs text-text-tertiary text-center">
                                +{exposure.sightings.length - 3} more sighting{exposure.sightings.length - 3 !== 1 ? 's' : ''}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}

