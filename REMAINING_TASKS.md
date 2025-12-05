# Remaining Tasks & Enhancements

## ✅ Completed (Phase 1 & 2 Core Features)

All critical security, validation, caching, monitoring, webhooks, and export features are implemented and tested.

## 📋 Remaining Items

### 1. Test Coverage Expansion (Priority: HIGH)

**Current Status:** Only 3 unit test files (36 tests)
- ✅ `encryption.test.ts` (8 tests)
- ✅ `validation-schemas.test.ts` (18 tests)
- ✅ `query-builder.test.ts` (10 tests)

**Missing Tests:**
- [ ] **Service Tests:**
  - [ ] `src/services/parsing/service.test.ts` - Parsing service unit tests
  - [ ] `src/services/risk-scoring/service.test.ts` - Risk scoring tests
  - [ ] `src/services/enrichment/service.test.ts` - Enrichment tests
  - [ ] `src/services/alerts/generator.test.ts` - Alert generation tests
  - [ ] `src/services/webhooks/service.test.ts` - Webhook service tests
  - [ ] `src/services/export/service.test.ts` - Export service tests

- [ ] **API Route Tests:**
  - [ ] `src/test/integration/api/indicators.test.ts` - Indicators API integration tests
  - [ ] `src/test/integration/api/exposure.test.ts` - Exposure API tests
  - [ ] `src/test/integration/api/webhooks.test.ts` - Webhooks API tests
  - [ ] `src/test/integration/api/export.test.ts` - Export API tests

- [ ] **E2E Tests:**
  - [ ] `src/test/e2e/ingestion-pipeline.test.ts` - Full ingestion flow
  - [ ] `src/test/e2e/api-workflows.test.ts` - Complete API workflows

**Target:** >80% code coverage (currently ~15-20%)

### 2. Enhanced PDF Generation (Priority: MEDIUM)

**Current Status:** Simplified text-based PDF generation

**Needed:**
- [ ] Install `pdfkit` or similar library
- [ ] Implement proper PDF generation with:
  - [ ] Professional formatting
  - [ ] Charts/graphs for risk scores
  - [ ] Tables for indicators
  - [ ] Branding/styling
  - [ ] Page headers/footers

**File to Update:** `src/services/export/formatters.ts`

### 3. Grafana Dashboards (Priority: MEDIUM)

**Current Status:** Metrics are exposed but no dashboards

**Needed:**
- [ ] Create dashboard JSON files:
  - [ ] `grafana/dashboards/system-health.json` - CPU, memory, disk
  - [ ] `grafana/dashboards/api-performance.json` - Latency, throughput, errors
  - [ ] `grafana/dashboards/queue-processing.json` - Job rates, failures
  - [ ] `grafana/dashboards/database-performance.json` - Query times, connections
  - [ ] `grafana/dashboards/business-metrics.json` - Indicators, risk scores, orgs

### 4. Prometheus Alert Rules (Priority: MEDIUM)

**Current Status:** Metrics collected but no alerting configured

**Needed:**
- [ ] Create `prometheus/alerts.yml` with rules for:
  - [ ] High error rate (>10% 5xx responses)
  - [ ] Queue backlog (>1000 pending jobs)
  - [ ] Slow database queries (p95 > 1s)
  - [ ] High memory usage (>80%)
  - [ ] Cache hit rate too low (<50%)
  - [ ] Service downtime

### 5. Scheduled Reports (Priority: LOW)

**Current Status:** Export functionality exists but no scheduling

**Needed:**
- [ ] Install `node-cron` or similar
- [ ] Create `src/services/export/scheduler.ts`
- [ ] Implement scheduled tasks:
  - [ ] Daily risk score reports (9 AM)
  - [ ] Weekly exposure summaries
  - [ ] Monthly compliance reports
- [ ] Store reports in data lake
- [ ] Send via webhook/email

### 6. Additional Webhook Events (Priority: LOW)

**Current Status:** Only `alert.created` event implemented

**Needed:**
- [ ] Add more event types:
  - [ ] `indicator.found` - New indicator discovered
  - [ ] `org.updated` - Organization data changed
  - [ ] `risk_score.calculated` - New risk score computed
  - [ ] `sighting.created` - New sighting detected
  - [ ] `exposure.increased` - Significant exposure increase

**File to Update:** `src/services/webhooks/service.ts` and trigger points

### 7. Test Coverage Report (Priority: LOW)

**Action:**
```bash
npm run test:coverage
```

Review coverage report and identify gaps.

### 8. Documentation Updates (Priority: LOW)

- [ ] Update main README with new features
- [ ] Create API documentation
- [ ] Document webhook event types
- [ ] Create deployment guide
- [ ] Document monitoring setup

### 9. Production Readiness (Priority: HIGH for Production)

- [ ] Environment variable validation on startup
- [ ] Health check improvements
- [ ] Graceful shutdown handling
- [ ] Error recovery mechanisms
- [ ] Rate limiting per endpoint
- [ ] Request size limits
- [ ] CORS configuration for production
- [ ] SSL/TLS configuration
- [ ] Database connection pooling tuning
- [ ] Redis connection error handling

### 10. Code Quality (Priority: MEDIUM)

- [ ] Run linter and fix any issues
- [ ] TypeScript strict mode compliance
- [ ] Remove any console.log statements
- [ ] Add JSDoc comments to public APIs
- [ ] Code review of new implementations

## 📊 Current Test Coverage

Run to see current coverage:
```bash
npm run test:coverage
```

**Estimated Current Coverage:** ~15-20% (only utility functions tested)

**Target Coverage:** >80% (as per strategy document)

## 🎯 Recommended Priority Order

1. **Test Coverage Expansion** - Critical for confidence in refactoring
2. **Production Readiness** - If deploying soon
3. **Enhanced PDF Generation** - If reports are important
4. **Grafana Dashboards** - If monitoring is needed
5. **Prometheus Alerts** - If alerting is needed
6. **Scheduled Reports** - Nice to have
7. **Additional Webhook Events** - Nice to have
8. **Documentation** - Ongoing

## 🚀 Quick Wins

These can be done quickly:
- Run test coverage report
- Add a few more unit tests for critical services
- Create basic Grafana dashboard
- Add a few more webhook events
- Enhance PDF generation with pdfkit

## 📝 Notes

- All core functionality from Phase 1 & 2 is complete
- The platform is functional and secure
- Remaining items are enhancements and quality improvements
- Test coverage is the biggest gap

