'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [useApiKey, setUseApiKey] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const result = await signIn('credentials', {
        email,
        password: useApiKey ? undefined : password,
        apiKey: useApiKey ? apiKey : undefined,
        redirect: false,
      });

      if (result?.error) {
        // Provide more specific error messages
        let errorMessage = 'Invalid credentials. Please try again.';
        
        if (result.error === 'CredentialsSignin') {
          errorMessage = 'Invalid email or password. Please check your credentials.';
        } else if (result.error.includes('API')) {
          errorMessage = 'Invalid API key. Please check your API key.';
        } else if (result.error.includes('network') || result.error.includes('fetch')) {
          errorMessage = 'Unable to connect to server. Please ensure the backend is running.';
        }
        
        setError(errorMessage);
        
        if (process.env.NODE_ENV === 'development') {
          console.error('[SignIn] Error:', result.error);
        }
      } else if (result?.ok) {
        router.push('/dashboard');
        router.refresh();
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      if (process.env.NODE_ENV === 'development') {
        console.error('[SignIn] Exception:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-bg-primary via-bg-secondary to-bg-primary">
      <div className="w-full max-w-md animate-fade-in">
        <Card variant="elevated" className="border-border">
          <CardHeader className="text-center">
            <h1 className="font-heading text-3xl font-bold text-text-primary mb-2">
              DarkWave Intelligence
            </h1>
            <CardDescription>
              Sign in to access the intelligence platform
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-risk-critical/20 border border-risk-critical/50 text-risk-critical text-sm">
                  {error}
                </div>
              )}

              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                disabled={isLoading}
              />

              {!useApiKey ? (
                <Input
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Enter your password"
                  disabled={isLoading}
                />
              ) : (
                <Input
                  label="API Key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  required
                  placeholder="Enter your API key"
                  disabled={isLoading}
                />
              )}

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="use-api-key"
                  checked={useApiKey}
                  onChange={(e) => setUseApiKey(e.target.checked)}
                  className="w-4 h-4 rounded border-border bg-surface text-accent focus:ring-accent focus:ring-offset-0"
                  disabled={isLoading}
                />
                <label
                  htmlFor="use-api-key"
                  className="ml-2 text-sm text-text-secondary cursor-pointer"
                >
                  Use API Key instead
                </label>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={isLoading}
                disabled={isLoading}
              >
                Sign In
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-border">
              <p className="text-xs text-text-tertiary text-center">
                In development mode, any email/password combination is accepted.
                <br />
                For production, configure proper authentication.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

