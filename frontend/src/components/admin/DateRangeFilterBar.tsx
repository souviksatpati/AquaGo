import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Printer } from 'lucide-react';
import { apiAdmin, apiPublic } from '../../services/api';
import { Button } from '../ui';

export type ReportRangeKey = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

export interface DateRangeState {
  range: ReportRangeKey;
  from: string;
  to: string;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getIstTodayYmd(): string {
  const ist = new Date(Date.now() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

export function formatRangeDisplayLabel(range: ReportRangeKey, from?: string, to?: string): string {
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate();
  const dow = istNow.getUTCDay();

  const fmt = (dt: Date) =>
    dt.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });

  if (range === 'yesterday') {
    const dt = new Date(Date.UTC(y, m, d - 1));
    return fmt(dt);
  }
  if (range === 'week') {
    const diff = dow === 0 ? 6 : dow - 1;
    const mon = new Date(Date.UTC(y, m, d - diff));
    const today = new Date(Date.UTC(y, m, d));
    return `${fmt(mon)} – ${fmt(today)}`;
  }
  if (range === 'month') {
    const first = new Date(Date.UTC(y, m, 1));
    const today = new Date(Date.UTC(y, m, d));
    return `${fmt(first)} – ${fmt(today)}`;
  }
  if (range === 'custom' && from && to) {
    const f = new Date(`${from}T00:00:00Z`);
    const t = new Date(`${to}T00:00:00Z`);
    return `${fmt(f)} – ${fmt(t)}`;
  }
  return fmt(new Date(Date.UTC(y, m, d)));
}

export function useUrlDateRange(): [DateRangeState, (next: Partial<DateRangeState>) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawRange = String(searchParams.get('range') || 'today').toLowerCase();
  const range: ReportRangeKey = ['today', 'yesterday', 'week', 'month', 'custom'].includes(rawRange)
    ? (rawRange as ReportRangeKey)
    : 'today';

  const todayYmd = getIstTodayYmd();
  const from = searchParams.get('from') || todayYmd;
  const to = searchParams.get('to') || todayYmd;

  const setRange = (next: Partial<DateRangeState>) => {
    const updated = new URLSearchParams(searchParams);
    const nextRange = next.range ?? range;
    updated.set('range', nextRange);
    if (nextRange === 'custom') {
      updated.set('from', next.from ?? from);
      updated.set('to', next.to ?? to);
    } else {
      updated.delete('from');
      updated.delete('to');
    }
    setSearchParams(updated, { replace: true });
  };

  return [{ range, from, to }, setRange];
}

interface DateRangeFilterBarProps {
  value: DateRangeState;
  onChange: (next: Partial<DateRangeState>) => void;
}

export default function DateRangeFilterBar({ value, onChange }: DateRangeFilterBarProps) {
  const [printing, setPrinting] = useState(false);
  const [printPayload, setPrintPayload] = useState<{
    businessName: string;
    periodLabel: string;
    generatedAt: string;
    summary: any;
    orders: any[];
  } | null>(null);

  const presets: Array<{ key: ReportRangeKey; label: string }> = [
    { key: 'today', label: 'Today' },
    { key: 'yesterday', label: 'Previous Day' },
    { key: 'week', label: 'This Week' },
    { key: 'month', label: 'This Month' },
    { key: 'custom', label: 'Custom' },
  ];

  const displayLabel = formatRangeDisplayLabel(value.range, value.from, value.to);

  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);
    try {
      const [settingsRes, summaryRes, ordersRes] = await Promise.all([
        apiPublic.getSettings().catch(() => null),
        apiAdmin.getReportSummary({
          range: value.range,
          from: value.range === 'custom' ? value.from : undefined,
          to: value.range === 'custom' ? value.to : undefined,
        }),
        apiAdmin.getReportOrders({
          range: value.range,
          from: value.range === 'custom' ? value.from : undefined,
          to: value.range === 'custom' ? value.to : undefined,
          page: 1,
          limit: 100,
        }),
      ]);

      setPrintPayload({
        businessName: settingsRes?.settings?.businessName || 'AquaGo',
        periodLabel: displayLabel,
        generatedAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        summary: summaryRes?.totals || {},
        orders: ordersRes?.orders || [],
      });

      setTimeout(() => {
        window.print();
      }, 150);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <>
      <div className="date-filter-bar glass no-print">
        <div className="date-presets-row" role="group" aria-label="Report date range">
          {presets.map((p) => (
            <Button
              key={p.key}
              variant={value.range === p.key ? 'primary' : 'ghost'}
              size="sm"
              className={`date-preset-btn ${value.range === p.key ? 'active' : ''}`}
              onClick={() => onChange({ range: p.key })}
            >
              {p.label}
            </Button>
          ))}
        </div>

        {value.range === 'custom' && (
          <div className="date-custom-inputs">
            <label>
              <span>From</span>
              <input
                type="date"
                value={value.from}
                onChange={(e) => onChange({ range: 'custom', from: e.target.value })}
              />
            </label>
            <label>
              <span>To</span>
              <input
                type="date"
                value={value.to}
                onChange={(e) => onChange({ range: 'custom', to: e.target.value })}
              />
            </label>
          </div>
        )}

        <div className="date-filter-meta">
          <span className="date-range-pill">
            <Calendar size={14} />
            <span>{displayLabel} (IST)</span>
          </span>
          <Button
            variant="secondary"
            size="sm"
            className="btn-print-report"
            onClick={handlePrint}
            loading={printing}
            leftIcon={<Printer size={15} />}
          >
            {printing ? 'Preparing…' : 'Print'}
          </Button>
        </div>
      </div>

      {/* Print-only A4 Report Container */}
      {printPayload && (
        <div className="print-only-report" aria-hidden="true">
          <div className="print-report-header">
            <h1>{printPayload.businessName} — Operations Report</h1>
            <p>
              <strong>Period:</strong> {printPayload.periodLabel} (Asia/Kolkata) &nbsp;|&nbsp;{' '}
              <strong>Generated:</strong> {printPayload.generatedAt}
            </p>
          </div>

          <div className="print-summary-grid">
            <div>
              <span>Total Revenue (Delivered)</span>
              <strong>₹{((printPayload.summary.revenuePaise ?? 0) / 100).toFixed(0)}</strong>
            </div>
            <div>
              <span>Orders Placed</span>
              <strong>{printPayload.summary.totalOrders ?? 0}</strong>
            </div>
            <div>
              <span>Delivered</span>
              <strong>{printPayload.summary.deliveredOrders ?? 0}</strong>
            </div>
            <div>
              <span>Cancelled</span>
              <strong>{printPayload.summary.cancelledOrders ?? 0}</strong>
            </div>
            <div>
              <span>Collected</span>
              <strong>₹{((printPayload.summary.collectedPaise ?? 0) / 100).toFixed(0)}</strong>
            </div>
            <div>
              <span>Outstanding COD</span>
              <strong>₹{((printPayload.summary.outstandingCodPaise ?? 0) / 100).toFixed(0)}</strong>
            </div>
          </div>

          <table className="print-orders-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Date</th>
                <th>Ordered By</th>
                <th>Type</th>
                <th>Items</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Partner</th>
              </tr>
            </thead>
            <tbody>
              {printPayload.orders.length === 0 ? (
                <tr>
                  <td colSpan={9}>No orders recorded in this period.</td>
                </tr>
              ) : (
                printPayload.orders.map((o: any) => (
                  <tr key={o.id}>
                    <td>{o.orderNumber || o.id}</td>
                    <td>{new Date(o.createdAt).toLocaleDateString('en-IN')}</td>
                    <td>{o.customerName || 'Customer'}</td>
                    <td>{o.orderType || 'CUSTOMER'}</td>
                    <td>{(o.items || []).map((i: any) => `${i.productName} ×${i.quantity}`).join(', ')}</td>
                    <td>₹{((o.totalAmountPaise ?? 0) / 100).toFixed(0)}</td>
                    <td>{o.paymentStatus || o.payment?.status || 'PENDING'}</td>
                    <td>{o.status}</td>
                    <td>{o.partnerName || 'Unassigned'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
