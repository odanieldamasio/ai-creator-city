'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Empty, ErrorState, Loading, Unavailable } from '@/components/states';
import { CityRenderer } from '@/features/city/CityRenderer';
import { toCityViewModel } from '@/features/city/view-model';
import { formatNumber } from '@/i18n/format';
import { messages } from '@/i18n/messages';
import { NETWORK_ERROR_TYPE, isApiError } from '@/lib/api/errors';
import { fetchCity, queryKeys } from '@/lib/api/queries';
import { ROUTES } from '@/lib/routes';
import styles from './city-page.module.css';

/** The owner's city (US1): buildings from stored data, plus overview counts (FR-031, FR-032). */
export default function CityPage() {
  return (
    <Suspense>
      <City />
    </Suspense>
  );
}

function City() {
  const router = useRouter();
  // `?focus=<companyId>` puts keyboard focus on that building, e.g. after creating the company.
  const focusCompanyId = useSearchParams().get('focus') ?? undefined;
  const query = useQuery({ queryKey: queryKeys.city, queryFn: ({ signal }) => fetchCity(signal) });
  const view = toCityViewModel(
    query.status === 'success' ? { status: 'success', data: query.data } : { status: query.status },
  );
  const retry = () => {
    void query.refetch();
  };

  return (
    <>
      <div className={styles.heading}>
        <h1>{messages.city.title}</h1>
        <Link className={styles.newCompany} href={ROUTES.newCompany}>
          {messages.companies.newCompany}
        </Link>
      </div>
      {query.data ? (
        <dl className={styles.overview} aria-label={messages.city.overview.title}>
          <div>
            <dt>{messages.city.overview.active}</dt>
            <dd>{formatNumber(query.data.overview.companies.active)}</dd>
          </div>
          <div>
            <dt>{messages.city.overview.paused}</dt>
            <dd>{formatNumber(query.data.overview.companies.paused)}</dd>
          </div>
          <div>
            <dt>{messages.city.overview.archived}</dt>
            <dd>{formatNumber(query.data.overview.companies.archived)}</dd>
          </div>
          <div>
            <dt>{messages.city.overview.production}</dt>
            <dd>{messages.states.notAvailableYet.title}</dd>
          </div>
        </dl>
      ) : null}

      {view.state === 'loading' ? <Loading label={messages.city.loading} /> : null}
      {view.state === 'error' ? (
        isApiError(query.error) &&
        (query.error.type === NETWORK_ERROR_TYPE || query.error.status >= 500) ? (
          <Unavailable onRetry={retry} />
        ) : (
          <ErrorState description={messages.city.error} onRetry={retry} />
        )
      ) : null}
      {view.state === 'empty' ? (
        <Empty title={messages.city.empty.title} description={messages.city.empty.description} />
      ) : null}
      {view.state === 'ready' ? (
        <CityRenderer
          city={view}
          {...(focusCompanyId ? { focusCompanyId } : {})}
          onSelectBuilding={(companyId) => {
            router.push(ROUTES.company(companyId));
          }}
        />
      ) : null}
    </>
  );
}
