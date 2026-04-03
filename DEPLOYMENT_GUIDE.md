# Enterprise Deployment Guide

## Pre-Deployment Verification

### Vercel Frontend + Render Backend (Required Environment Variables)

Frontend (Vercel):
- `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
- `VITE_SOCKET_URL=https://<your-render-service>.onrender.com`

Backend (Render):
- `NODE_ENV=production`
- `PORT=3001`
- `JWT_SECRET=<strong-random-secret>`
- `CORS_ORIGIN=https://<your-vercel-domain>`
- `STREAM_API_KEY=<stream-key>`
- `STREAM_API_SECRET=<stream-secret>` (required when voice calls are enabled)

### Production Security Gate (Run Before Every Deploy)

```bash
# Frontend dependency audit (prod deps)
npm audit --omit=dev --audit-level=high

# Backend dependency audit (prod deps)
cd server
npm audit --omit=dev --audit-level=high
cd ..

# Build both apps
npm run build
cd server && npm run build && cd ..
```

Deployment should be blocked if:
- Any `npm audit` command exits non-zero at high severity.
- Frontend or backend build fails.
- Backend startup fails env validation.

### 1. Build & Type Checking
```bash
# Navigate to project root
cd c:\Users\zando\OneDrive\Desktop\DevFiles\Reactjs\chatapp

# Clean build
rm -rf dist server/dist

# Frontend build
npm run build

# Backend build
cd server && npm run build && cd ..

# Check for any TypeScript errors
npm run type-check  # if available
```

### 2. Environment Configuration

```bash
# Copy example to actual .env file
cp .env.example .env

# Edit .env with your production values
# CRITICAL SETTINGS TO VERIFY:
# - NODE_ENV=production
# - JWT_SECRET changed from default
# - DATABASE_PATH or DATABASE_URL configured
# - CORS_ORIGIN set to your domain
# - External service keys (Cloudinary, GetStream)
```

### 3. Health Check Verification

Start the server:
```bash
cd server
npm run start:prod  # or node dist/main.js
```

Test health endpoints:
```bash
# Full health check
curl http://localhost:3001/api/health

# Readiness probe (Kubernetes)
curl http://localhost:3001/api/health/ready

# Liveness probe (Kubernetes)
curl http://localhost:3001/api/health/live
```

Expected response format:
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-15T10:30:00.000Z",
    "uptime": 120,
    "environment": "production",
    "checks": {
      "database": true,
      "memory": true,
      "diskSpace": true
    },
    "version": "1.0.0"
  },
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/health",
  "method": "GET",
  "meta": {
    "duration": 5
  }
}
```

## Error Response Testing

### Test 404 Error
```bash
curl http://localhost:3001/api/nonexistent
```

Expected response:
```json
{
  "statusCode": 404,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/nonexistent",
  "method": "GET",
  "message": "Not Found",
  "error": "Not Found"
}
```

### Test Validation Error
```bash
curl -X POST http://localhost:3001/api/channels \
  -H "Content-Type: application/json" \
  -d '{"name": ""}'  # Empty required field
```

Expected response (422 Unprocessable Entity):
```json
{
  "statusCode": 422,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/channels",
  "method": "POST",
  "message": ["name must be longer than 0 characters"],
  "error": "Unprocessable Entity"
}
```

## Rate Limiting Testing

### Test Rate Limit
```bash
# Make 11 requests in quick succession (limit is 10/sec)
for i in {1..15}; do
  curl http://localhost:3001/api/health
done
```

Expected: 11th+ request returns 429 (Too Many Requests)

## Security Headers Verification

```bash
curl -I http://localhost:3001/api/health
```

Verify these headers are present:
```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
```

## Performance Verification

### Frontend Bundle Analysis
```bash
# Check bundle size
ls -lh dist/*.js
ls -lh dist/chunks/*.js
```

Target metrics:
- Main bundle: < 500KB (gzipped)
- Total chunks: < 100KB each (gzipped)
- Image assets: Optimized for web

### Response Time Monitoring

Check logs for slow endpoint warnings:
```bash
# Look for "Slow API response" entries in logs
grep "Slow API response" logs.txt
```

Any response > 1000ms will be logged as warning.

## Database Verification

### SQLite
```bash
# Verify database file exists and has permissions
ls -la data/chat.db
file data/chat.db
```

### Backup Strategy
```bash
# Create daily backup
cp data/chat.db data/chat.db.backup.$(date +%Y%m%d)
```

## Deployment Checklist

- [ ] Environment file configured with production values
- [ ] JWT_SECRET changed from default
- [ ] Database configured and accessible
- [ ] External services (Stream, Cloudinary) configured
- [ ] CORS origin set to production domain
- [ ] SSL/TLS certificate configured (via reverse proxy)
- [ ] Health endpoints responding correctly
- [ ] Error filters returning standard format
- [ ] Rate limiting active and tested
- [ ] Security headers verified
- [ ] Performance acceptable (response times < 500ms avg)
- [ ] Logging configured for monitoring stack
- [ ] Backup strategy implemented
- [ ] Monitoring alerts configured
- [ ] Graceful shutdown configured

## Docker Deployment

### Dockerfile Example
```dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY server/package*.json ./server/

# Install dependencies
RUN npm ci
RUN cd server && npm ci && cd ..

# Build both frontend and backend
COPY . .
RUN npm run build
RUN cd server && npm run build && cd ..

# Production dependencies only
RUN npm ci --production
RUN cd server && npm ci --production && cd ..

# Expose ports
EXPOSE 3000 3001

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/api/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Start server
CMD ["node", "server/dist/main.js"]
```

### Docker Compose Example
```yaml
version: '3.8'

services:
  server:
    build: .
    ports:
      - "3001:3001"
    environment:
      NODE_ENV: production
      JWT_SECRET: ${JWT_SECRET}
      DATABASE_PATH: /data/chat.db
      CORS_ORIGIN: https://yourdomain.com
    volumes:
      - chat-data:/data
      - chat-uploads:/app/uploads
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3001/api/health"]
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 40s
    restart: unless-stopped

volumes:
  chat-data:
  chat-uploads:
```

## Kubernetes Deployment

### Deployment Manifest Example
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rabit-chat
spec:
  replicas: 2
  selector:
    matchLabels:
      app: rabit-chat
  template:
    metadata:
      labels:
        app: rabit-chat
    spec:
      containers:
      - name: server
        image: your-registry/rabit-chat:latest
        ports:
        - containerPort: 3001
        env:
        - name: NODE_ENV
          value: "production"
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: rabit-secrets
              key: jwt-secret
        - name: CORS_ORIGIN
          value: "https://yourdomain.com"
        livenessProbe:
          httpGet:
            path: /api/health/live
            port: 3001
          initialDelaySeconds: 40
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /api/health/ready
            port: 3001
          initialDelaySeconds: 20
          periodSeconds: 5
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        volumeMounts:
        - name: data
          mountPath: /app/data
      volumes:
      - name: data
        persistentVolumeClaim:
          claimName: rabit-chat-data
```

## Monitoring Setup

### Prometheus Metrics
Add prometheus metrics endpoint:
```bash
npm install @nestjs/terminus
```

### Log Aggregation
Configure logs to send to:
- ELK Stack
- Datadog
- Splunk
- CloudWatch

Ensure JSON format is used for structured logging.

### Alert Rules
Set up alerts for:
- 5xx errors (immediate)
- 429 rate limit errors (sustained)
- Slow responses (>1000ms)
- Memory usage >85%
- Database connection failures
- WebSocket disconnections

## Troubleshooting

### Health Check Fails
```bash
# Check logs
tail -f logs/app.log

# Verify dependencies
npm ls
cd server && npm ls && cd ..

# Test database connection
node -e "require('better-sqlite3')('./data/chat.db').prepare('SELECT 1').get()"
```

### Rate Limiting Issues
```bash
# Verify rate limiter is enabled
echo $FEATURE_RATE_LIMITING

# Check current request count
# (Would require adding real-time metrics endpoint)
```

### Memory Issues
```bash
# Monitor memory usage
while true; do ps aux | grep node | grep -v grep; sleep 2; done

# Check for memory leaks
node --inspect=0.0.0.0:9229 server/dist/main.js
```

## Security Audit Checklist

- [ ] All environment variables from .env, not hardcoded
- [ ] HTTPS enabled on reverse proxy
- [ ] JWT_SECRET is 32+ characters
- [ ] Database file has restrictive permissions (600)
- [ ] Uploads directory outside public root
- [ ] File upload restrictions enforced
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention (using ORM)
- [ ] XSS prevention (HTML escaping)
- [ ] CSRF protection enabled
- [ ] Rate limiting active
- [ ] Security headers configured
- [ ] Secrets not in logs
- [ ] Regular security updates scheduled

## Support Resources

- [Enterprise Improvements Documentation](./ENTERPRISE_IMPROVEMENTS.md)
- [Environment Configuration Guide](./.env.example)
- [NestJS Security Best Practices](https://docs.nestjs.com/security/overview)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [SemVer Versioning](https://semver.org/)

## Performance Targets

| Metric | Target | Alert |
|--------|--------|-------|
| API Response Time | < 200ms | > 1000ms |
| Health Check Response | < 50ms | > 500ms |
| P99 Latency | < 500ms | > 2000ms |
| Error Rate | < 0.1% | > 1% |
| Memory Usage | < 200MB | > 400MB |
| CPU Usage | < 30% | > 80% |
| Availability | 99.9% | <99.5% |

## Maintenance

### Weekly
- [ ] Review error logs for patterns
- [ ] Check resource utilization
- [ ] Verify backups

### Monthly
- [ ] Security updates
- [ ] Performance analysis
- [ ] Dependency updates

### Quarterly
- [ ] Security audit
- [ ] Load testing
- [ ] Disaster recovery drill
