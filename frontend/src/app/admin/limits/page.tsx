'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAdminData, useToast } from '@/components/admin/AdminProviders';
import { Button, Card, ErrorState, Field, Input, PageHeader, Select, Skeleton } from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';

/** Downloads and AI requests each account may use (super admin). Changes are audited. */
export default function LimitsPage() {
  const toast = useToast();
  const { data, error, reload } = useAdminData<any>('/limits');
  const [exportLimit, setExportLimit] = useState('');
  const [exportPeriod, setExportPeriod] = useState('total');
  const [aiDailyLimit, setAiDailyLimit] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setExportLimit(String(data.limits.exportLimit));
    setExportPeriod(data.limits.exportPeriod);
    setAiDailyLimit(String(data.limits.aiDailyLimit));
  }, [data]);

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-72" />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminFetch('/limits', { method: 'PUT', json: { exportLimit: Number(exportLimit), exportPeriod, aiDailyLimit: Number(aiDailyLimit) } });
      toast('Limits saved');
      reload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="Usage limits" subtitle="How many downloads and AI requests each account may use. A single account can have its own numbers on its user page." />
      <Card title="Platform limits">
        <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
          <Field label="Free downloads per account">
            <Input type="number" min={0} max={100000} value={exportLimit} onChange={(e) => setExportLimit(e.target.value)} />
          </Field>
          <Field label="Downloads renew">
            <Select value={exportPeriod} onChange={(e) => setExportPeriod(e.target.value)}>
              <option value="total">Never (in total)</option>
              <option value="day">Every day</option>
              <option value="month">Every month</option>
            </Select>
          </Field>
          <Field label="AI requests per account per day" hint="0 turns AI design help off for everyone">
            <Input type="number" min={0} max={10000} value={aiDailyLimit} onChange={(e) => setAiDailyLimit(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" loading={busy}>
              Save limits
            </Button>
          </div>
        </form>
      </Card>
      <Card title="Accounts with their own AI limit">
        {!data.overrides.ai.length ? (
          <p className="text-sm text-adm-muted">None — every account uses the platform limit.</p>
        ) : (
          <ul className="divide-y divide-adm-line text-sm">
            {data.overrides.ai.map((o: any) => (
              <li key={o.id} className="py-2 flex justify-between">
                <Link href={`/admin/users/${o.id}`} className="text-adm-brand hover:underline">
                  {o.name}
                </Link>
                <span className="tabular-nums">{o.aiDailyLimit} per day</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
