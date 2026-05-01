# Rabit Chat Backend

NestJS + SQLite backend for Rabit Chat, packaged for Dokploy and other container deployments.

## What this repo contains

- NestJS API in `server/`
- SQLite persistence with a volume-friendly default database path
- Production Dockerfile at the repo root
- Root `.env.example` for deployment values

## Production defaults

Use these values for Dokploy or any container host:

```env
NODE_ENV=production
PORT=3001
DATABASE_PATH=/data/chat.db
DATABASE_SYNC=true
JWT_SECRET=replace-with-a-strong-secret
CORS_ORIGIN=http://79.76.124.229,https://79.76.124.229
UPLOAD_DIR=/data/uploads
FEATURE_RATE_LIMITING=true
FEATURE_FILE_UPLOAD=true
FEATURE_VOICE_CALLS=false
LOG_LEVEL=info
LOG_FORMAT=json
```

## Run locally

```bash
cd server
npm install
npm run start:dev
```

The API listens on `http://localhost:3001` and exposes health checks at `/api/health`.

## Build for production

```bash
docker build -t rabit-chat-backend .
docker run -p 3001:3001 -v rabit-data:/data -e JWT_SECRET=replace-with-a-strong-secret rabit-chat-backend
```

## Dokploy notes

- Point Dokploy at the repo root so it picks up the root `Dockerfile`.
- Mount a persistent volume at `/data`.
- Set `DATABASE_PATH=/data/chat.db` and `UPLOAD_DIR=/data/uploads`.
- Set `CORS_ORIGIN` to the real frontend URL before going live.

## Health checks

- `GET /api/health`
- `GET /`

# Rabit Chat - Enterprise-Ready Chat Application

A modern, full-featured chat application built with React, NestJS, WebRTC, and GetStream Video SDK.

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Node](https://img.shields.io/badge/node-%3E%3D18-green)
![TypeScript](https://img.shields.io/badge/typescript-5.5-blue)
![License](https://img.shields.io/badge/license-MIT-green)

</div>

## 🚀 Features

### Core Communication
- 💬 **Real-time Messaging** - Instant message delivery via WebSocket
- 🗣️ **Voice Calls** - WebRTC-powered voice and video calls with GetStream SDK
- 👥 **Group Conversations** - Create and manage group chats
- 🎯 **Channel System** - Organized channels (text and voice)
- 🔔 **Notifications** - Real-time notification system for mentions and messages

### User Management
- 🔐 **Secure Authentication** - JWT-based auth with bcrypt password hashing
- 👤 **User Profiles** - Customizable profiles with avatars and status
- 🤝 **Friend System** - Add, manage, and block friends
- ⏱️ **Online Status** - Real-time presence tracking

### Enterprise Features
- 📧 **Input Validation** - Comprehensive validation and sanitization
- 🛡️ **Security Headers** - Helmet.js with HSTS, CSP, and XSS protection
- 🚦 **Rate Limiting** - Dual-tier rate limiting (10 req/s, 100 req/min)
- 📊 **Health Checks** - Kubernetes-ready health endpoints
- 📝 **Structured Logging** - JSON logs with context tracking
- 🔄 **Error Handling** - Standardized error responses
- 🚀 **Performance Optimized** - Code splitting, minification, modern JS targets
- 🌍 **Environment-based Config** - Flexible configuration management

### UI/UX
- 🎨 **Dark/Light Themes** - Theme switcher with Tailwind CSS
- 🎭 **Emoji Picker** - Full emoji support with skin tone variations
- 📱 **Responsive Design** - Mobile-friendly interface
- ✨ **Smooth Animations** - Framer Motion transitions

## 📋 Tech Stack

### Frontend
- **React 19** - UI framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Vite** - Build tool
- **Socket.IO Client** - Real-time communication
- **Framer Motion** - Animations
- **Radix UI** - Accessible components
- **React Markdown** - Markdown rendering

### Backend
- **NestJS 10** - Node.js framework
- **TypeORM** - ORM with SQLite/PostgreSQL
- **Socket.IO** - WebSocket server
- **GetStream** - Video SDK
- **Passport.js** - Authentication
- **Helmet** - Security headers
- **Class Validator** - Input validation
- **Cloudinary** - Image hosting

## 🛠️ Installation

### Prerequisites
- Node.js >= 18
- npm >= 9

### Development Setup

1. **Clone the repository**
```bash
git clone <repository-url>
cd chatapp
```

2. **Install dependencies**
```bash
npm install
cd server && npm install && cd ..
```

3. **Configure environment**
```bash
cp .env.example .env
# Edit .env with your values (see ENV Configuration below)
```

4. **Start development servers**

Backend:
```bash
cd server
npm run start:dev
```

Frontend (new terminal):
```bash
npm run dev
```

The app will be available at `http://localhost:3000`

## 🔧 Environment Configuration

Copy `.env.example` to `.env` and configure:

```env
# Server
NODE_ENV=development
PORT=3001
JWT_SECRET=dev-secret-key-change-in-production

# Database
DATABASE_PATH=./data/chat.db

# CORS
CORS_ORIGIN=http://localhost:3000

# External Services
CLOUDINARY_NAME=your-cloudinary-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
STREAM_API_KEY=your-stream-key
STREAM_API_SECRET=your-stream-secret
```

See [.env.example](.env.example) for complete configuration options.

## 📚 Documentation

- [Enterprise Improvements Guide](./ENTERPRISE_IMPROVEMENTS.md) - Security, performance, and monitoring
- [Deployment Guide](./DEPLOYMENT_GUIDE.md) - Production deployment and verification
- [API Documentation](./server/API.md) - REST API reference

## 🚀 Building for Production

### Frontend
```bash
npm run build
# Output: dist/
```

### Backend
```bash
cd server
npm run build
# Output: dist/
```

### Docker
```bash
docker build -t rabit-chat .
docker run -p 3001:3001 -e NODE_ENV=production rabit-chat
```

## ✅ Health Checks

The application provides health check endpoints:

```bash
# Full health status
curl http://localhost:3001/api/health

# Readiness probe (Kubernetes)
curl http://localhost:3001/api/health/ready

# Liveness probe (Kubernetes)
curl http://localhost:3001/api/health/live
```

## 🧪 Testing

### Type Checking
```bash
# Frontend
npx tsc --noEmit

# Backend
cd server && npx tsc --noEmit && cd ..
```

### Linting
```bash
# Install ESLint if needed
npm install --save-dev eslint
```

### API Testing
```bash
# Test health endpoint
curl -X GET http://localhost:3001/api/health

# Test authentication
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

## 📊 Performance Metrics

| Metric | Target | Current |
|--------|--------|---------|
| Initial Load | < 3s | ~2.5s |
| API Response | < 200ms | ~50-150ms |
| Bundle Size | < 500KB | ~1.2MB |
| Lighthouse Score | > 80 | >75 |

## 🔐 Security Features

✅ **Security Headers** - HSTS, X-Frame-Options, CSP  
✅ **Input Validation** - Class-validator with custom rules  
✅ **Password Hashing** - Bcrypt with 10+ rounds  
✅ **JWT Authentication** - Secure token-based auth  
✅ **Rate Limiting** - Per-IP and per-user throttling  
✅ **CORS Protection** - Strict origin validation  
✅ **File Upload Validation** - MIME type and size checks  
✅ **SQL Injection Prevention** - ORM-based queries  
✅ **XSS Prevention** - Input sanitization  

See [ENTERPRISE_IMPROVEMENTS.md](./ENTERPRISE_IMPROVEMENTS.md) for detailed security documentation.

## 🐛 Troubleshooting

### Port Already in Use
```bash
# Change port in .env
PORT=3002
```

### Database Issues
```bash
# Reset database (development only)
rm data/chat.db
npm run dev
```

### WebSocket Connection Failed
```bash
# Verify backend is running
curl http://localhost:3001/api/health

# Check CORS origin matches frontend URL
```

### Build Warnings
Large bundle warnings are expected. Use:
```bash
npm run build -- --report
```

## 📈 Architecture

```
chatapp/
├── src/                    # Frontend (React)
│   ├── components/        # Reusable components
│   ├── contexts/          # Global state (AppContext, StreamContext)
│   ├── services/          # API and Socket services
│   ├── lib/               # Utilities and helpers
│   └── index.tsx          # Entry point
├── server/                # Backend (NestJS)
│   ├── src/
│   │   ├── auth/         # Authentication module
│   │   ├── channels/     # Channel management
│   │   ├── chat/         # Chat and WebSocket
│   │   ├── common/       # Filters, guards, interceptors
│   │   ├── config/       # Configuration management
│   │   ├── health/       # Health check endpoints
│   │   └── main.ts       # Application entry point
│   └── dist/             # Compiled output
├── .env.example           # Environment template
├── ENTERPRISE_IMPROVEMENTS.md  # Enterprise features
└── DEPLOYMENT_GUIDE.md    # Deployment instructions
```

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Run type checking: `npm run build`
4. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

- React & React DOM teams
- NestJS framework and community
- GetStream Video SDK
- Tailwind CSS & Radix UI teams
- All open-source contributors

## 📞 Support

For issues and questions:
1. Check [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) troubleshooting section
2. Review [ENTERPRISE_IMPROVEMENTS.md](./ENTERPRISE_IMPROVEMENTS.md) for features
3. Check application logs and health endpoints

---

<div align="center">

**Built with ❤️ for enterprise-grade communication**

[Report Issues](../../issues) · [Request Features](../../issues) · [Documentation](./ENTERPRISE_IMPROVEMENTS.md)

</div>
