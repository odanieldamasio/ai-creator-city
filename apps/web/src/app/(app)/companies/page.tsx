'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Empty, ErrorState, Loading } from '@/components/states';
import { messages } from '@/i18n/messages';
import { fetchCompanies, queryKeys } from '@/lib/api/queries';
import { ROUTES } from '@/lib/routes';
import styles from './companies.module.css';

/**
 * Non-visual list of the companies (FR-012): everything the city offers (opening a company,
 * creating one) is reachable from here without the pixel-art view.
 */
export default function CompaniesPage() {
  const query = useInfiniteQuery({
    queryKey: queryKeys.companies,
    queryFn: ({ pageParam, signal }) => fetchCompanies(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
  const companies = query.data?.pages.flatMap((page) => page.items) ?? [];
  const newCompany = (
    <Link className={styles.newCompany} href={ROUTES.newCompany}>
      {messages.companies.newCompany}
    </Link>
  );

  return (
    <>
      <div className={styles.heading}>
        <h1>{messages.companies.listTitle}</h1>
        {newCompany}
      </div>
      <p>{messages.companies.listDescription}</p>

      {query.isPending ? <Loading label={messages.companies.loadingList} /> : null}
      {query.isError ? (
        <ErrorState
          description={messages.companies.listError}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : null}
      {query.isSuccess && companies.length === 0 ? (
        <Empty title={messages.companies.emptyList} description={messages.city.empty.description} />
      ) : null}
      {companies.length > 0 ? (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{messages.companies.columns.name}</th>
              <th scope="col">{messages.companies.columns.brand}</th>
              <th scope="col">{messages.companies.columns.status}</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((company) => (
              <tr key={company.id}>
                <th scope="row">
                  <Link href={ROUTES.company(company.id)}>{company.name}</Link>
                </th>
                <td>{company.brandDisplayName ?? '—'}</td>
                <td>{messages.companies.status[company.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {query.hasNextPage ? (
        <button
          className={styles.loadMore}
          type="button"
          disabled={query.isFetchingNextPage}
          onClick={() => {
            void query.fetchNextPage();
          }}
        >
          {query.isFetchingNextPage ? messages.states.loading : messages.companies.loadMore}
        </button>
      ) : null}
    </>
  );
}
