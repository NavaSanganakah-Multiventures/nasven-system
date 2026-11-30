'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import BirthDetailsForm, { type BirthDetailsFormProps } from './BirthDetailsForm';
import { parseBirthFromSearch } from '@/lib/birth-query';

function QueryBirthFormInner(props: BirthDetailsFormProps) {
  const searchParams = useSearchParams();
  const { initial } = parseBirthFromSearch((k) => searchParams.get(k));
  const queryKey = initial
    ? `${initial.year}-${initial.month}-${initial.day}-${initial.hour}-${initial.minute}-${initial.latitude}-${initial.longitude}-${initial.timezoneOffset}`
    : 'default';

  return <BirthDetailsForm key={queryKey} {...props} initialValues={initial} />;
}

export default function QueryBirthForm(props: BirthDetailsFormProps) {
  return (
    <Suspense fallback={<BirthDetailsForm {...props} />}>
      <QueryBirthFormInner {...props} />
    </Suspense>
  );
}
