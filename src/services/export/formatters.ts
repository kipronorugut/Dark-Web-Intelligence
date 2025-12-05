/**
 * Export Formatters
 * Format data for CSV, JSON, and PDF export
 */

import { logger } from '@utils/logger';

/**
 * Generate CSV from data rows
 */
export function generateCSV(data: any[]): Buffer {
  if (data.length === 0) {
    return Buffer.from('');
  }

  // Get headers from first row
  const headers = Object.keys(data[0]);
  const headerRow = headers.join(',');

  // Generate rows
  const rows = data.map((row) => {
    return headers
      .map((header) => {
        const value = row[header];
        // Escape commas and quotes in CSV
        if (value === null || value === undefined) {
          return '';
        }
        const stringValue = String(value);
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      })
      .join(',');
  });

  const csv = [headerRow, ...rows].join('\n');
  return Buffer.from(csv, 'utf-8');
}

/**
 * Generate JSON from data
 */
export function generateJSON(data: any): Buffer {
  const json = JSON.stringify(data, null, 2);
  return Buffer.from(json, 'utf-8');
}

/**
 * Generate PDF from data rows
 * Note: This is a simplified implementation
 * For production, consider using a proper PDF library like pdfkit
 */
export function generatePDF(
  data: any[],
  filters?: any,
  org?: any
): Buffer {
  // Simplified PDF generation
  // In production, use pdfkit or similar library
  logger.warn('PDF generation is simplified - consider using pdfkit for production');

  // For now, return a text representation
  // In production, implement proper PDF generation
  let content = '';

  if (org) {
    content += `Organization Exposure Report\n`;
    content += `Organization: ${org.name}\n`;
    content += `Generated: ${new Date().toISOString()}\n\n`;
  }

  content += `Indicator Export Report\n`;
  content += `Total Records: ${data.length}\n`;
  content += `Generated: ${new Date().toISOString()}\n\n`;

  content += 'Indicators:\n';
  content += '='.repeat(80) + '\n\n';

  data.slice(0, 100).forEach((row, index) => {
    content += `${index + 1}. ${row.value} (${row.indicator_type})\n`;
    content += `   Organization: ${row.org_name || 'N/A'}\n`;
    content += `   Severity: ${row.severity}\n`;
    content += `   Risk Score: ${row.global_risk_score || 'N/A'}\n`;
    content += `   First Seen: ${row.first_seen_at}\n`;
    content += '\n';
  });

  if (data.length > 100) {
    content += `\n... and ${data.length - 100} more records\n`;
  }

  // Return as text for now (in production, generate actual PDF)
  return Buffer.from(content, 'utf-8');
}

