import type { RouteObject } from 'react-router';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ExecutionsPage } from '@/features/executions/ExecutionsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { TemplatesPage } from '@/features/templates/TemplatesPage';
import { NotFoundPage, RouteError } from './RouteError';
import { PageFallback, Shell } from './Shell';

export const routes: RouteObject[] = [
  {
    element: <Shell />,
    HydrateFallback: PageFallback,
    errorElement: <RouteError />,
    children: [
      {
        // A page that crashes is replaced on its own; the navigation around it keeps working.
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'templates', element: <TemplatesPage /> },
          { path: 'executions', element: <ExecutionsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          // The canvas library is only downloaded by the pages that draw a canvas.
          {
            path: 'executions/:executionId',
            lazy: async () => ({
              Component: (await import('@/features/executions/ExecutionPage')).ExecutionPage,
            }),
          },
          {
            path: 'workflows/:workflowId',
            lazy: async () => ({
              Component: (await import('@/features/editor/EditorPage')).EditorPage,
            }),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
