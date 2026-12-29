import { Compass, TriangleAlert } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useRouteError } from 'react-router';
import { Button, buttonClass } from '@/ui/button';
import { EmptyState } from '@/ui/display';

export function RouteError() {
  const { t } = useTranslation();
  const error = useRouteError();
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert">
      <EmptyState icon={TriangleAlert} title={t('errors.title')} body={t('errors.body')}>
        <Button variant="primary" onClick={() => window.location.reload()}>
          {t('errors.reload')}
        </Button>
      </EmptyState>
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <EmptyState icon={Compass} title={t('errors.pageNotFound')} body={t('errors.pageNotFoundBody')}>
      <Link to="/" className={buttonClass({ variant: 'primary' })}>
        {t('errors.goHome')}
      </Link>
    </EmptyState>
  );
}
