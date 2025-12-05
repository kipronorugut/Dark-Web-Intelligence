# DarkWave Frontend

A comprehensive Next.js frontend application for the DarkWave Intelligence Platform, featuring NextAuth.js authentication and a beautiful, modern UI.

## Features

- **Authentication**: NextAuth.js integration with JWT-based backend authentication
- **Dashboard**: Overview of platform metrics, system health, and top exposed organizations
- **Organizations Management**: Create, view, and manage organizations
- **Indicator Search**: Search for exposed indicators across dark web sources
- **Exposure Tracking**: Monitor and analyze organization exposure scores over time
- **Platform Monitoring**: Real-time monitoring of platform services and health

## Design System

The frontend uses a sophisticated design system with:

- **Typography**: 
  - Playfair Display for main headings (h1-h3)
  - Cormorant Garamond for secondary headings (h4-h6)
  - Lora for body text
- **Glassmorphism**: Modern glassmorphic UI components with backdrop blur effects
- **Color Palette**: Dark theme with sophisticated color scheme
- **Animations**: Smooth transitions and micro-interactions

## Getting Started

### Prerequisites

- Node.js 18+ 
- Backend API running (see main README.md)

### Installation

1. Install dependencies:

```bash
npm install
```

2. Set up environment variables:

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key-here
NEXTAUTH_URL=http://localhost:3001
```

3. Start the development server:

```bash
npm run dev:frontend
```

The frontend will be available at `http://localhost:3001`

### Building for Production

```bash
npm run build:frontend
npm run start:frontend
```

## Project Structure

```
app/
├── api/
│   └── auth/
│       └── [...nextauth]/    # NextAuth API routes
├── auth/
│   └── signin/               # Sign in page
├── dashboard/                # Dashboard page
├── organizations/            # Organizations management
│   └── [id]/                # Organization detail page
├── indicators/               # Indicator search
├── exposure/                 # Exposure tracking
├── monitoring/               # Platform monitoring
├── layout.tsx               # Root layout
├── page.tsx                 # Home page (redirects to dashboard)
└── globals.css              # Global styles

components/
├── layout/
│   ├── Sidebar.tsx          # Navigation sidebar
│   ├── Header.tsx           # Top header
│   └── MainLayout.tsx       # Main layout wrapper
└── ui/
    ├── Button.tsx           # Button component
    ├── Card.tsx              # Card component
    └── Input.tsx             # Input component

lib/
├── api-client.ts            # API client utilities
├── auth.ts                  # NextAuth configuration
├── types.ts                 # TypeScript type definitions
└── utils.ts                 # Utility functions
```

## Authentication

The frontend uses NextAuth.js with a credentials provider that connects to the backend JWT authentication system.

### Development Mode

In development mode, any email/password combination is accepted by the backend. For production, configure proper authentication.

### API Key Authentication

Users can also authenticate using an API key instead of email/password.

## API Integration

The frontend communicates with the backend API using the `apiClient` utility in `lib/api-client.ts`. All API requests automatically include the JWT token from the NextAuth session.

## Styling

The frontend uses Tailwind CSS with a custom configuration. The design system is defined in:

- `tailwind.config.ts`: Tailwind configuration
- `app/globals.css`: Global styles and CSS variables
- Component-level styling using Tailwind utility classes

## Environment Variables

- `NEXT_PUBLIC_API_URL`: Backend API URL (default: http://localhost:3000)
- `NEXTAUTH_SECRET`: Secret key for NextAuth (required)
- `NEXTAUTH_URL`: Frontend URL (default: http://localhost:3001)

## Development

### Running Both Frontend and Backend

1. Start the backend:
```bash
npm run dev
```

2. In a separate terminal, start the frontend:
```bash
npm run dev:frontend
```

### Hot Reload

Both frontend and backend support hot reload during development.

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## License

MIT

