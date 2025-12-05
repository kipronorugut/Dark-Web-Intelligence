<div align="center">

# 🌐 DarkWave Intelligence Fabric

> **AI-Powered Dark Web Intelligence Platform**  
> *Continuously detect, correlate, and score exposed credentials, infrastructure, and supply chain risks*

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14.1-black.svg)](https://nextjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green.svg)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-blue.svg)](https://www.postgresql.org/)
[![MCP](https://img.shields.io/badge/MCP-Enabled-purple.svg)](https://modelcontextprotocol.io/)

[Features](#-features) • [Quick Start](#-quick-start) • [Architecture](#-architecture) • [API](#-api-documentation) • [MCP Tools](#-mcp-tools) • [Contributing](#-contributing)

</div>

---

## 🎯 Overview

**DarkWave Intelligence Fabric** is an enterprise-grade platform that transforms raw dark web data into actionable security intelligence. Built for cybersecurity professionals, threat intelligence teams, and security operations centers, DarkWave automates the entire intelligence lifecycle—from ingestion to risk scoring.

### Why DarkWave?

- 🔍 **Comprehensive Coverage**: Ingests data from stealer logs, Telegram channels, breach feeds, and more
- 🤖 **AI-Powered**: MCP integration enables AI agents to query intelligence seamlessly
- 📊 **Risk Scoring**: Automated exposure scoring with trend analysis
- 🔗 **Supply Chain Intelligence**: Correlates exposures across organizations and vendors
- ⚡ **Real-Time Processing**: Event-driven architecture with queue-based workers
- 🛡️ **Enterprise Security**: Encryption at rest, RBAC, audit logging, and tenant isolation

---

## ✨ Features

### Core Capabilities

| Feature | Description |
|---------|-------------|
| **📥 Multi-Source Ingestion** | Stealer logs, Telegram channels, breach feeds, custom connectors |
| **🔎 Intelligent Parsing** | Extracts emails, domains, IPs, credentials, and structured indicators |
| **🏢 Organization Mapping** | Automatic domain-to-organization correlation |
| **📈 Risk Scoring Engine** | Multi-factor exposure scoring with historical trends |
| **🔗 Graph Intelligence** | Relationship mapping between indicators, organizations, and actors |
| **🌐 REST API** | Full-featured RESTful API with JWT authentication |
| **🤖 MCP Server** | Model Context Protocol integration for AI agents |
| **💾 Data Lake Architecture** | Raw data preservation in S3-compatible storage |
| **📊 Analytics Dashboard** | Modern Next.js frontend with real-time monitoring |

### Security & Compliance

- ✅ **Encryption at Rest**: All PII encrypted before storage
- ✅ **Role-Based Access Control**: Granular permissions (admin, analyst, viewer)
- ✅ **Audit Logging**: Complete query and access audit trail
- ✅ **Rate Limiting**: API protection against abuse
- ✅ **Tenant Isolation**: Multi-tenant security boundaries
- ✅ **Data Retention Policies**: Configurable retention and deletion

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 20+ 
- **PostgreSQL** 15+
- **Redis** 7+
- **MinIO** (or S3-compatible storage)
- **Docker** & **Docker Compose** (recommended)

### Installation

```bash
# Clone the repository
git clone https://github.com/kipronorugut/Dark-Web-Intelligence.git
cd Dark-Web-Intelligence

# Install dependencies
npm install

# Start infrastructure (PostgreSQL, Redis, MinIO)
docker-compose up -d postgres redis minio

# Run database migrations
npm run migrate

# Seed initial data (optional)
npm run seed

# Start the platform
npm run dev
```

The API will be available at `http://localhost:3001` and the frontend at `http://localhost:3000`.

### Docker Deployment

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f api

# Stop services
docker-compose down
```

---

## 🏗️ Architecture

DarkWave follows a modular, event-driven architecture with clear separation of concerns:

```
┌─────────────────────────────────────────────────────────────┐
│                    Ingestion Layer                          │
│  Stealer Logs • Telegram • Breach Feeds • Custom Sources   │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────┐
│                    Parsing Service                          │
│  Extract: Emails • Domains • IPs • Credentials • IOCs       │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────┐
│                  Enrichment Service                         │
│  Entity Resolution • Org Mapping • Metadata Enrichment      │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────┐
│                  Risk Scoring Engine                        │
│  Multi-Factor Scoring • Trend Analysis • Alert Generation  │
└────────────────────┬────────────────────────────────────────┘
                     │
          ┌──────────┴──────────┐
          │                     │
┌─────────▼──────────┐ ┌────────▼──────────┐
│   REST API         │ │   MCP Server      │
│   (Fastify)        │ │   (AI Agents)     │
└────────────────────┘ └───────────────────┘
```

### Data Flow

1. **Ingestion**: Raw data arrives → stored in data lake → parsing job queued
2. **Parsing**: Artefacts parsed → indicators extracted → sightings created
3. **Enrichment**: Indicators enriched → organizations mapped → risk scores calculated
4. **Query**: API/MCP requests → database queries → results returned

### Technology Stack

- **Runtime**: Node.js 20+ with TypeScript
- **Database**: PostgreSQL 15+ (data warehouse)
- **Data Lake**: MinIO/S3-compatible (raw storage)
- **Queue**: Redis + BullMQ (job processing)
- **API**: Fastify (high-performance REST API)
- **Frontend**: Next.js 14+ (React dashboard)
- **MCP**: Model Context Protocol SDK
- **Logging**: Pino (structured logging)
- **Testing**: Vitest (unit & integration tests)

---

## 📚 API Documentation

### Organizations

```bash
# List all organizations
GET /api/v1/orgs

# Get organization details
GET /api/v1/orgs/:id

# Create organization
POST /api/v1/orgs
Content-Type: application/json

{
  "name": "Example Corp",
  "domains": ["example.com", "example.io"],
  "sector": "Technology"
}

# Update organization
PUT /api/v1/orgs/:id
```

### Indicators

```bash
# Search indicators
GET /api/v1/indicators/search?emails=user@example.com&domains=example.com

# Get indicator details
GET /api/v1/indicators/:id
```

### Exposure & Risk Scoring

```bash
# Get organization exposure score
GET /api/v1/exposure/orgs/:id

# Get exposure history
GET /api/v1/exposure/orgs/:id/history?start=2025-01-01&end=2025-12-31

# Get top exposed organizations
GET /api/v1/exposure/top?limit=10
```

### Authentication

All API endpoints require JWT authentication. Include the token in the `Authorization` header:

```bash
Authorization: Bearer <your-jwt-token>
```

---

## 🤖 MCP Tools

DarkWave includes a **Model Context Protocol (MCP) server** that enables AI agents (Claude, Cursor, etc.) to query intelligence directly.

### Quick Setup

```bash
# Build MCP server image
npm run docker:build:mcp

# Start MCP server
docker-compose up mcp
```

### Available Tools

#### `intel.searchIndicators`

Search for exposed indicators across dark web sources.

```json
{
  "domains": ["example.com"],
  "emails": ["user@example.com"],
  "ips": ["1.2.3.4"],
  "orgName": "Example Corp",
  "timeRange": {
    "start": "2025-01-01T00:00:00Z",
    "end": "2025-12-31T23:59:59Z"
  }
}
```

#### `intel.riskScore`

Get exposure risk score for an organization.

```json
{
  "orgName": "Example Corp",
  "orgId": "uuid-here"
}
```

#### `intel.graphNeighbors`

Get related nodes in the intelligence graph.

```json
{
  "nodeType": "organization",
  "nodeId": "uuid-here",
  "depth": 2
}
```

#### `intel.generateExposureBrief`

Generate comprehensive exposure report.

```json
{
  "orgId": "uuid-here",
  "timeRange": {
    "start": "2025-01-01T00:00:00Z",
    "end": "2025-12-31T23:59:59Z"
  },
  "format": "json"
}
```

📖 **For detailed MCP setup instructions, see [DOCKER_MCP_SETUP.md](./DOCKER_MCP_SETUP.md)**

---

## 💻 Development

### Project Structure

```
Dark-Web-Intelligence/
├── src/
│   ├── api/              # REST API routes & middleware
│   ├── db/               # Database client, migrations, schema
│   ├── mcp/              # MCP server implementation
│   ├── services/         # Core business logic
│   │   ├── ingestion/    # Data ingestion orchestrator
│   │   ├── parsing/      # Indicator extraction
│   │   ├── enrichment/   # Entity resolution & org mapping
│   │   ├── risk-scoring/ # Exposure scoring engine
│   │   └── alerts/       # Alert generation
│   ├── types/            # TypeScript type definitions
│   └── utils/            # Utilities (logger, data lake, encryption)
├── app/                  # Next.js frontend application
│   ├── dashboard/        # Main dashboard
│   ├── organizations/    # Organization management
│   ├── indicators/       # Indicator search & details
│   └── exposure/         # Exposure scores & reports
├── components/           # React components
│   ├── layout/           # Layout components
│   └── ui/               # UI components
└── docker-compose.yml    # Infrastructure orchestration
```

### Running Tests

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

### Code Quality

```bash
# Lint backend code
npm run lint

# Lint frontend code
npm run lint:frontend
```

---

## 🔧 Configuration

Key environment variables (see `src/config.ts` for complete list):

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=darkwave
DB_USER=postgres
DB_PASSWORD=postgres

# Data Lake (MinIO/S3)
DATA_LAKE_ENDPOINT=localhost:9000
DATA_LAKE_ACCESS_KEY=minioadmin
DATA_LAKE_SECRET_KEY=minioadmin
DATA_LAKE_BUCKET=darkwave-raw

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# API
API_PORT=3001
JWT_SECRET=your-secret-key-here
LOG_LEVEL=info
```

---

## 🛡️ Security Considerations

⚠️ **Important**: This platform handles highly sensitive data including:

- Exposed credentials
- Personally Identifiable Information (PII)
- Protected Health Information (PHI)
- Corporate intellectual property

### Security Measures

- ✅ **Encryption at Rest**: All PII encrypted before storage
- ✅ **Access Controls**: Role-based access control (RBAC)
- ✅ **Audit Logging**: Complete query and access audit trail
- ✅ **Rate Limiting**: API protection against abuse
- ✅ **JWT Authentication**: Secure token-based authentication
- ✅ **Tenant Isolation**: Multi-tenant security boundaries

### Legal & Ethical

- ⚖️ Only ingest data from legal/compliant sources
- 📋 Respect Terms of Service and robots.txt
- 🗑️ Implement proper data retention policies
- 📧 Clear client notification policies

---

## 🗺️ Roadmap

### ✅ MVP (Current)

- [x] Stealer log ingestion
- [x] Basic indicator parsing
- [x] Organization mapping
- [x] Risk scoring engine
- [x] REST API
- [x] MCP server
- [x] Next.js dashboard

### 🚧 Phase 2 (In Progress)

- [ ] Telegram channel integration
- [ ] Graph database (Neo4j) for relationships
- [ ] Advanced entity resolution
- [ ] SIEM/SOAR integrations
- [ ] Webhook notifications
- [ ] Real-time alerting

### 🔮 Phase 3 (Planned)

- [ ] Vector database for semantic search
- [ ] LLM-powered enrichment
- [ ] Campaign detection
- [ ] Actor profiling
- [ ] Automated reporting
- [ ] Machine learning models

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Follow TypeScript best practices
- Write tests for new features
- Update documentation as needed
- Follow the existing code style
- Add helpful console logging in dev mode

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- Built with ❤️ for cybersecurity professionals
- Inspired by the need for automated threat intelligence
- Powered by the open-source community

---

<div align="center">

**⭐ Star this repo if you find it useful!**

[Report Bug](https://github.com/kipronorugut/Dark-Web-Intelligence/issues) • [Request Feature](https://github.com/kipronorugut/Dark-Web-Intelligence/issues) • [Documentation](./ARCHITECTURE.md)

Made with precision and care for the security community.

</div>
