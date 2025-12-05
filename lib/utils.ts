import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(d);
}

export function getRiskColor(severity: string): string {
  const severityUpper = severity.toUpperCase();
  if (severityUpper === 'CRITICAL') return 'text-risk-critical';
  if (severityUpper === 'HIGH') return 'text-risk-high';
  if (severityUpper === 'MEDIUM') return 'text-risk-medium';
  return 'text-risk-low';
}

export function getRiskBgColor(severity: string): string {
  const severityUpper = severity.toUpperCase();
  if (severityUpper === 'CRITICAL') return 'bg-risk-critical/20 border-risk-critical/50';
  if (severityUpper === 'HIGH') return 'bg-risk-high/20 border-risk-high/50';
  if (severityUpper === 'MEDIUM') return 'bg-risk-medium/20 border-risk-medium/50';
  return 'bg-risk-low/20 border-risk-low/50';
}

export function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
}

