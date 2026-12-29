import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { usePreferences } from '@/data/preferences';
import { directionOf, i18n } from '@/i18n';
import { DirectionProvider } from '@/ui/direction';
import { Toaster, toast } from '@/ui/toast';
import { TooltipProvider } from '@/ui/tooltip';
import { routes } from './routes';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Reads come from IndexedDB: a retry with a delay would only postpone the error message.
      queries: { retry: false, staleTime: 5_000 },
    },
    mutationCache: new MutationCache({
      onError: (_error, _variables, _context, mutation) => {
        if (!mutation.meta?.handlesErrors) toast(i18n.t('errors.actionFailed'), { tone: 'error' });
      },
    }),
  });
}

export function App() {
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(() =>
    createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' }),
  );
  const language = usePreferences((state) => state.language);
  return (
    <QueryClientProvider client={queryClient}>
      <DirectionProvider dir={directionOf(language)}>
        <TooltipProvider delayDuration={400} skipDelayDuration={200}>
          <RouterProvider router={router} />
          <Toaster />
        </TooltipProvider>
      </DirectionProvider>
    </QueryClientProvider>
  );
}
