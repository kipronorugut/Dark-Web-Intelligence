import NextAuth, { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        apiKey: { label: 'API Key', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials) return null;

        try {
          const response = await fetch(`${API_URL}/api/v1/auth/login`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
              api_key: credentials.apiKey,
            }),
          });

          const responseData = await response.json();

          // Handle new response format: { success: true, data: { token, user, ... } }
          // or old format: { token, user, ... } for backward compatibility
          if (!response.ok) {
            // Handle error response format
            const errorMessage = responseData.error?.message || 
                                responseData.message || 
                                response.statusText || 
                                'Authentication failed';
            
            if (process.env.NODE_ENV === 'development') {
              console.error('[Auth] Login failed:', {
                status: response.status,
                statusText: response.statusText,
                error: responseData,
              });
            }
            
            throw new Error(errorMessage);
          }

          const data = responseData.success ? responseData.data : responseData;

          if (data && data.token && data.user) {
            return {
              id: data.user.email,
              email: data.user.email,
              role: data.user.role || 'viewer',
              token: data.token,
            };
          }

          // Log error details for debugging
          if (process.env.NODE_ENV === 'development') {
            console.error('[Auth] Invalid response format:', responseData);
          }

          throw new Error('Invalid response from authentication server');
        } catch (error) {
          if (error instanceof Error) {
            console.error('[Auth] Authorization error:', error.message);
            throw error;
          }
          console.error('[Auth] Authorization error:', error);
          throw new Error('Authentication failed');
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.accessToken = (user as any).token;
        token.role = (user as any).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).role = token.role;
        (session as any).accessToken = token.accessToken;
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/signin',
  },
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  secret: process.env.NEXTAUTH_SECRET || 'change-me-in-production',
};

export default NextAuth(authOptions);

