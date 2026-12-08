import createClient from 'openapi-fetch';
import type { paths } from './.generated/counter.js';

export async function increment(baseUrl: string) {
  const client = createClient<paths>({ baseUrl });
  const { data } = await client.POST('/api/increment');
  const value: number | undefined = data?.value;

  // @ts-expect-error The mutation only supports POST.
  void client.GET('/api/increment');
  // @ts-expect-error The path is absent from the HTTP contract.
  void client.GET('/api/missing');
  // @ts-expect-error The counter is a number.
  const invalid: string | undefined = data?.value;
  void invalid;

  return value;
}
