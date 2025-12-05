/**
 * MCP Server for DarkWave Intelligence
 * Exposes intelligence tools for AI agents
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { logger } from '@utils/logger';
import { query } from '@db/client';
import { calculateOrgExposureScore } from '@services/risk-scoring/service';
import { validateAsync } from '@utils/validation';
import {
  MCPRiskScoreRequestSchema,
  MCPGraphNeighborsRequestSchema,
  MCPExposureBriefRequestSchema,
  SearchIndicatorsRequestSchema,
} from '@utils/validation-schemas';
import type {
  SearchIndicatorsRequest,
  IndicatorExposure,
  RiskScoreResponse,
  GraphNeighborsRequest,
  ExposureBriefRequest,
} from '@types';

class DarkWaveMCPServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: 'darkwave-intelligence',
        version: '0.1.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupHandlers();
  }

  private setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'intel.searchIndicators',
            description:
              'Search for exposed indicators (emails, domains, IPs) and their sightings across dark web sources',
            inputSchema: {
              type: 'object',
              properties: {
                domains: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'List of domains to search for',
                },
                emails: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'List of email addresses to search for',
                },
                ips: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'List of IP addresses to search for',
                },
                orgName: {
                  type: 'string',
                  description: 'Organization name to filter by',
                },
                timeRange: {
                  type: 'object',
                  properties: {
                    start: { type: 'string', format: 'date-time' },
                    end: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
          {
            name: 'intel.riskScore',
            description:
              'Get exposure risk score for an organization based on dark web intelligence',
            inputSchema: {
              type: 'object',
              properties: {
                orgName: {
                  type: 'string',
                  description: 'Organization name',
                },
                orgId: {
                  type: 'string',
                  description: 'Organization UUID',
                },
              },
              required: ['orgName'],
            },
          },
          {
            name: 'intel.graphNeighbors',
            description:
              'Get related nodes in the intelligence graph (organizations, indicators, actors, campaigns)',
            inputSchema: {
              type: 'object',
              properties: {
                nodeType: {
                  type: 'string',
                  enum: ['organization', 'indicator', 'actor', 'campaign'],
                },
                nodeId: { type: 'string' },
                depth: { type: 'number', default: 1, minimum: 1, maximum: 3 },
              },
              required: ['nodeType', 'nodeId'],
            },
          },
          {
            name: 'intel.generateExposureBrief',
            description:
              'Generate a comprehensive exposure report for an organization',
            inputSchema: {
              type: 'object',
              properties: {
                orgId: { type: 'string' },
                timeRange: {
                  type: 'object',
                  properties: {
                    start: { type: 'string', format: 'date-time' },
                    end: { type: 'string', format: 'date-time' },
                  },
                },
                format: {
                  type: 'string',
                  enum: ['json', 'html', 'markdown'],
                  default: 'json',
                },
              },
              required: ['orgId'],
            },
          },
        ],
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'intel.searchIndicators':
            return await this.searchIndicators(args as SearchIndicatorsRequest);

          case 'intel.riskScore':
            return await this.getRiskScore(args as { orgName?: string; orgId?: string });

          case 'intel.graphNeighbors':
            return await this.getGraphNeighbors(args as GraphNeighborsRequest);

          case 'intel.generateExposureBrief':
            return await this.generateExposureBrief(args as ExposureBriefRequest);

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error: any) {
        logger.error({ err: error, tool: name }, 'MCP tool execution failed');
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  private async searchIndicators(
    request: SearchIndicatorsRequest
  ): Promise<{ content: Array<{ type: string; text: string }> }> {
    // Validate input
    const validated = await validateAsync(SearchIndicatorsRequestSchema, request);

    const startTime = Date.now();
    const { domains, emails, ips, orgName, timeRange } = validated;

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (domains && domains.length > 0) {
      conditions.push(
        `(i.indicator_type = 'DOMAIN' AND i.value = ANY($${paramIndex}::text[]))`
      );
      params.push(domains.map((d) => d.toLowerCase()));
      paramIndex++;
    }

    if (emails && emails.length > 0) {
      conditions.push(
        `(i.indicator_type = 'EMAIL' AND i.value = ANY($${paramIndex}::text[]))`
      );
      params.push(emails.map((e) => e.toLowerCase()));
      paramIndex++;
    }

    if (ips && ips.length > 0) {
      conditions.push(
        `(i.indicator_type = 'IP_ADDRESS' AND i.value = ANY($${paramIndex}::text[]))`
      );
      params.push(ips);
      paramIndex++;
    }

    if (orgName) {
      conditions.push(`(o.name ILIKE $${paramIndex})`);
      params.push(`%${orgName}%`);
      paramIndex++;
    }

    if (timeRange?.start) {
      conditions.push(`s.first_seen_at >= $${paramIndex}::timestamptz`);
      params.push(timeRange.start);
      paramIndex++;
    }

    if (timeRange?.end) {
      conditions.push(`s.first_seen_at <= $${paramIndex}::timestamptz`);
      params.push(timeRange.end);
      paramIndex++;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await query(
      `SELECT DISTINCT
        i.*,
        s.severity,
        s.first_seen_at,
        o.name as org_name
       FROM indicators i
       JOIN sightings s ON s.indicator_id = i.id
       LEFT JOIN organizations o ON o.id = s.org_id
       ${whereClause}
       ORDER BY i.global_risk_score DESC, s.first_seen_at DESC
       LIMIT 100`,
      params
    );

    const queryTime = Date.now() - startTime;
    const exposures = result.rows.map((row: any) => ({
      indicator: {
        type: row.indicator_type,
        value: row.value,
        risk_score: row.global_risk_score,
        first_seen: row.first_seen_at,
        last_seen: row.last_seen_at,
      },
      severity: row.severity,
      first_seen_at: row.first_seen_at,
      organization: row.org_name,
    }));

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              exposures,
              total: exposures.length,
              query_time_ms: queryTime,
            },
            null,
            2
          ),
        },
      ],
    };
  }

  private async getRiskScore(args: {
    orgName?: string;
    orgId?: string;
  }): Promise<{ content: Array<{ type: string; text: string }> }> {
    // Validate input
    const validated = await validateAsync(MCPRiskScoreRequestSchema, args);
    const { orgName, orgId } = validated;

    let orgResult;
    if (orgId) {
      orgResult = await query(
        `SELECT * FROM organizations WHERE id = $1 AND is_active = TRUE`,
        [orgId]
      );
    } else {
      orgResult = await query(
        `SELECT * FROM organizations WHERE name ILIKE $1 AND is_active = TRUE LIMIT 1`,
        [`%${orgName}%`]
      );
    }

    if (orgResult.rows.length === 0) {
      throw new Error(`Organization not found: ${orgName || orgId}`);
    }

    const org = orgResult.rows[0];
    const score = await calculateOrgExposureScore(org.id, 'MONTH');

    const scoreResult = await query(
      `SELECT * FROM org_exposure_scores
       WHERE org_id = $1 AND period_type = 'MONTH'
       ORDER BY computed_at DESC LIMIT 1`,
      [org.id]
    );

    const scoreDetails = scoreResult.rows[0];

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              org_id: org.id,
              org_name: org.name,
              score,
              delta_vs_previous: scoreDetails?.delta_vs_previous,
              breakdown: scoreDetails?.breakdown || {},
              trend:
                scoreDetails?.delta_vs_previous && scoreDetails.delta_vs_previous > 0
                  ? 'deteriorating'
                  : scoreDetails?.delta_vs_previous && scoreDetails.delta_vs_previous < 0
                  ? 'improving'
                  : 'stable',
            },
            null,
            2
          ),
        },
      ],
    };
  }

  private async getGraphNeighbors(
    args: GraphNeighborsRequest
  ): Promise<{ content: Array<{ type: string; text: string }> }> {
    // Validate input
    const validated = await validateAsync(MCPGraphNeighborsRequestSchema, args);
    const { nodeType, nodeId, depth = 1 } = validated;

    // For MVP, we'll do SQL-based graph queries
    // In production, this would use Neo4j
    let queryText = '';
    let params: any[] = [nodeId];

    if (nodeType === 'organization') {
      // Get indicators linked to this org
      queryText = `
        SELECT
          'indicator' as node_type,
          i.id,
          i.indicator_type as label,
          i.value as properties
        FROM indicators i
        JOIN sightings s ON s.indicator_id = i.id
        WHERE s.org_id = $1
        LIMIT 50
      `;
    } else if (nodeType === 'indicator') {
      // Get organizations and other indicators linked to this indicator
      queryText = `
        SELECT
          CASE WHEN o.id IS NOT NULL THEN 'organization' ELSE 'indicator' END as node_type,
          COALESCE(o.id, i2.id) as id,
          COALESCE(o.name, i2.value) as label,
          COALESCE(o.name, i2.value) as properties
        FROM sightings s1
        JOIN indicators i1 ON i1.id = s1.indicator_id
        LEFT JOIN organizations o ON o.id = s1.org_id
        LEFT JOIN sightings s2 ON s2.artefact_id = s1.artefact_id AND s2.indicator_id != s1.indicator_id
        LEFT JOIN indicators i2 ON i2.id = s2.indicator_id
        WHERE s1.indicator_id = $1
        LIMIT 50
      `;
    } else {
      throw new Error(`Unsupported node type: ${nodeType}`);
    }

    const result = await query(queryText, params);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              nodes: result.rows.map((row: any) => ({
                id: row.id,
                type: row.node_type,
                label: row.label,
                properties: { value: row.properties },
              })),
              depth,
            },
            null,
            2
          ),
        },
      ],
    };
  }

  private async generateExposureBrief(
    args: ExposureBriefRequest
  ): Promise<{ content: Array<{ type: string; text: string }> }> {
    // Validate input
    const validated = await validateAsync(MCPExposureBriefRequestSchema, args);
    const { orgId, timeRange, format = 'json' } = validated;

    const orgResult = await query(
      `SELECT * FROM organizations WHERE id = $1`,
      [orgId]
    );

    if (orgResult.rows.length === 0) {
      throw new Error(`Organization not found: ${orgId}`);
    }

    const org = orgResult.rows[0];

    const start = timeRange?.start ? new Date(timeRange.start) : undefined;
    const end = timeRange?.end ? new Date(timeRange.end) : undefined;

    const score = await calculateOrgExposureScore(orgId, 'MONTH', start, end);

    // Get top indicators
    const indicatorsResult = await query(
      `SELECT
        i.*,
        COUNT(*) as sighting_count,
        MAX(s.severity) as max_severity
       FROM indicators i
       JOIN sightings s ON s.indicator_id = i.id
       WHERE s.org_id = $1
       ${start ? 'AND s.first_seen_at >= $2' : ''}
       ${end ? `AND s.first_seen_at <= $${start ? '$3' : '$2'}` : ''}
       GROUP BY i.id
       ORDER BY sighting_count DESC, i.global_risk_score DESC
       LIMIT 10`,
      [orgId, ...(start ? [start] : []), ...(end ? [end] : [])]
    );

    const brief = {
      org: {
        id: org.id,
        name: org.name,
        domain: org.primary_domain,
      },
      period: {
        start: start || new Date(),
        end: end || new Date(),
      },
      summary: {
        risk_score: score,
        total_indicators: indicatorsResult.rows.length,
        top_indicators: indicatorsResult.rows.map((row: any) => ({
          type: row.indicator_type,
          value: row.value,
          sighting_count: row.sighting_count,
          max_severity: row.max_severity,
          risk_score: row.global_risk_score,
        })),
      },
      recommendations: [
        'Review and reset all exposed credentials immediately',
        'Enable multi-factor authentication for all accounts',
        'Monitor for suspicious activity on exposed accounts',
        'Conduct security awareness training',
        'Review and update access controls',
      ],
      generated_at: new Date().toISOString(),
    };

    let output: string;
    if (format === 'markdown') {
      output = this.formatMarkdownBrief(brief);
    } else if (format === 'html') {
      output = this.formatHTMLBrief(brief);
    } else {
      output = JSON.stringify(brief, null, 2);
    }

    return {
      content: [
        {
          type: 'text',
          text: output,
        },
      ],
    };
  }

  private formatMarkdownBrief(brief: any): string {
    return `# Exposure Brief: ${brief.org.name}

**Period:** ${brief.period.start.toISOString()} to ${brief.period.end.toISOString()}
**Generated:** ${brief.generated_at}

## Risk Score: ${brief.summary.risk_score}/100

## Summary

- Total Indicators: ${brief.summary.total_indicators}
- Top Exposed Indicators: ${brief.summary.top_indicators.length}

## Top Indicators

${brief.summary.top_indicators
  .map(
    (ind: any) => `- **${ind.type}**: ${ind.value}
  - Sightings: ${ind.sighting_count}
  - Severity: ${ind.max_severity}
  - Risk Score: ${ind.risk_score}`
  )
  .join('\n\n')}

## Recommendations

${brief.recommendations.map((rec: string) => `- ${rec}`).join('\n')}
`;
  }

  private formatHTMLBrief(brief: any): string {
    return `<!DOCTYPE html>
<html>
<head>
  <title>Exposure Brief: ${brief.org.name}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    h1 { color: #333; }
    .score { font-size: 2em; font-weight: bold; color: ${brief.summary.risk_score > 70 ? 'red' : brief.summary.risk_score > 40 ? 'orange' : 'green'}; }
    .indicator { margin: 10px 0; padding: 10px; background: #f5f5f5; }
  </style>
</head>
<body>
  <h1>Exposure Brief: ${brief.org.name}</h1>
  <p><strong>Period:</strong> ${brief.period.start.toISOString()} to ${brief.period.end.toISOString()}</p>
  <p><strong>Generated:</strong> ${brief.generated_at}</p>
  
  <h2>Risk Score</h2>
  <div class="score">${brief.summary.risk_score}/100</div>
  
  <h2>Top Indicators</h2>
  ${brief.summary.top_indicators
    .map(
      (ind: any) => `<div class="indicator">
    <strong>${ind.type}:</strong> ${ind.value}<br>
    Sightings: ${ind.sighting_count} | Severity: ${ind.max_severity} | Risk: ${ind.risk_score}
  </div>`
    )
    .join('')}
  
  <h2>Recommendations</h2>
  <ul>
    ${brief.recommendations.map((rec: string) => `<li>${rec}</li>`).join('')}
  </ul>
</body>
</html>`;
  }

  async start() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    logger.info('MCP server started');
  }
}

export async function startMCPServer() {
  const server = new DarkWaveMCPServer();
  await server.start();
}

