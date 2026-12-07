'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CompanyForm } from '@/features/companies/CompanyForm';
import { messages } from '@/i18n/messages';
import { createCompany, queryKeys } from '@/lib/api/queries';
import { ROUTES } from '@/lib/routes';

/**
 * Create a company (US2, T071). After saving, the city and company list are refetched from the
 * server and the owner returns to the city with focus on the new building (default destination
 * until checklists/ux.md CHK005 is settled).
 */
export default function NewCompanyPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: createCompany,
    onSuccess: async (company) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.city }),
        queryClient.invalidateQueries({ queryKey: queryKeys.companies }),
      ]);
      router.push(ROUTES.cityFocus(company.id));
    },
  });

  return (
    <>
      <h1>{messages.companies.createTitle}</h1>
      <p>{messages.companies.createDescription}</p>
      <CompanyForm
        onSubmit={(body) => {
          mutation.mutate(body);
        }}
        pending={mutation.isPending || mutation.isSuccess}
        error={mutation.error}
        cancel={<Link href={ROUTES.city}>{messages.companies.cancel}</Link>}
      />
    </>
  );
}
