'use client';

import { signOut, useSession } from 'next-auth/react';
import { Button } from '@/components/ui/Button';

export function Header() {
  const { data: session } = useSession();

  return (
    <header className="sticky top-0 z-30 glass-elevated border-b border-border">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-4">
          <h1 className="font-heading text-2xl font-semibold text-text-primary">
            Intelligence Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-4">
          {session?.user && (
            <>
              <div className="text-right">
                <p className="text-sm font-medium text-text-primary">
                  {session.user.email}
                </p>
                <p className="text-xs text-text-tertiary">
                  {(session.user as any).role || 'viewer'}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => signOut({ callbackUrl: '/auth/signin' })}
              >
                Sign Out
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

