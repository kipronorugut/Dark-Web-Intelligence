'use client';

import { useEffect, useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { apiClient } from '@/lib/api-client';
import { Organization } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    legal_name: '',
    primary_domain: '',
    domains: '',
    sector: '',
    country_code: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadOrganizations();
  }, []);

  async function loadOrganizations() {
    try {
      setIsLoading(true);
      const data = await apiClient.get<{ organizations: Organization[] }>('/api/v1/orgs');
      setOrgs(data.organizations);
    } catch (error) {
      console.error('[Organizations] Error loading:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const domains = formData.domains
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);

      await apiClient.post('/api/v1/orgs', {
        name: formData.name,
        legal_name: formData.legal_name || undefined,
        primary_domain: formData.primary_domain || undefined,
        domains,
        sector: formData.sector || undefined,
        country_code: formData.country_code || undefined,
      });

      setShowCreateForm(false);
      setFormData({
        name: '',
        legal_name: '',
        primary_domain: '',
        domains: '',
        sector: '',
        country_code: '',
      });
      loadOrganizations();
    } catch (error) {
      console.error('[Organizations] Error creating:', error);
      alert('Failed to create organization. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const filteredOrgs = orgs.filter((org) =>
    org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    org.primary_domain?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-text-primary mb-2">
              Organizations
            </h1>
            <p className="text-text-secondary">
              Manage and monitor organizations in the platform
            </p>
          </div>
          <Button onClick={() => setShowCreateForm(!showCreateForm)}>
            {showCreateForm ? 'Cancel' : '+ New Organization'}
          </Button>
        </div>

        {showCreateForm && (
          <Card variant="elevated" className="animate-slide-in">
            <CardHeader>
              <CardTitle>Create Organization</CardTitle>
              <CardDescription>Add a new organization to monitor</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Name *"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="Organization name"
                  />
                  <Input
                    label="Legal Name"
                    value={formData.legal_name}
                    onChange={(e) => setFormData({ ...formData, legal_name: e.target.value })}
                    placeholder="Legal entity name"
                  />
                  <Input
                    label="Primary Domain"
                    value={formData.primary_domain}
                    onChange={(e) => setFormData({ ...formData, primary_domain: e.target.value })}
                    placeholder="example.com"
                  />
                  <Input
                    label="Domains (comma-separated)"
                    value={formData.domains}
                    onChange={(e) => setFormData({ ...formData, domains: e.target.value })}
                    placeholder="example.com, subdomain.example.com"
                  />
                  <Input
                    label="Sector"
                    value={formData.sector}
                    onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                    placeholder="Technology, Finance, etc."
                  />
                  <Input
                    label="Country Code"
                    value={formData.country_code}
                    onChange={(e) => setFormData({ ...formData, country_code: e.target.value })}
                    placeholder="US, GB, etc."
                  />
                </div>
                <div className="flex gap-3">
                  <Button type="submit" isLoading={isSubmitting}>
                    Create Organization
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowCreateForm(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card variant="elevated">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>All Organizations</CardTitle>
                <CardDescription>
                  {filteredOrgs.length} organization{filteredOrgs.length !== 1 ? 's' : ''}
                </CardDescription>
              </div>
              <Input
                placeholder="Search organizations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64"
              />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-12 text-text-secondary">Loading...</div>
            ) : filteredOrgs.length === 0 ? (
              <div className="text-center py-12 text-text-secondary">
                No organizations found
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrgs.map((org) => (
                  <Link
                    key={org.id}
                    href={`/organizations/${org.id}`}
                    className="block p-4 rounded-lg bg-surface hover:bg-surface-hover border border-border hover:border-border-hover transition-all duration-base"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="font-medium text-text-primary mb-1">{org.name}</h3>
                        <div className="flex items-center gap-4 text-sm text-text-secondary">
                          {org.primary_domain && (
                            <span>{org.primary_domain}</span>
                          )}
                          {org.sector && <span>{org.sector}</span>}
                          {org.country_code && <span>{org.country_code}</span>}
                        </div>
                        {org.domains.length > 0 && (
                          <p className="text-xs text-text-tertiary mt-2">
                            {org.domains.length} domain{org.domains.length !== 1 ? 's' : ''}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-medium ${
                            org.is_active
                              ? 'bg-risk-low/20 text-risk-low'
                              : 'bg-text-tertiary/20 text-text-tertiary'
                          }`}
                        >
                          {org.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <p className="text-xs text-text-tertiary mt-2">
                          Created {formatDate(org.created_at)}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}

