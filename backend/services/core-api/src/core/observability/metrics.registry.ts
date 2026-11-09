/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zero-Dependency Prometheus Metrics Registry
 *
 * In-memory counters, gauges and histograms rendered in the Prometheus text
 * exposition format (version 0.0.4). No third-party client library and no
 * external agent is required — the platform stays 100% sovereign.
 *
 * Rule 12 compliant: sub-250 lines modular registry.
 */

export type MetricLabels = Record<string, string | number | boolean | undefined>;

const escapeLabelValue = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"');

const serializeLabels = (labels?: MetricLabels): string => {
  if (!labels) return '';
  const pairs = Object.entries(labels)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${key}="${escapeLabelValue(String(value))}"`);
  return pairs.length > 0 ? `{${pairs.join(',')}}` : '';
};

const seriesKey = (labels?: MetricLabels): string => serializeLabels(labels);

interface Series {
  labels?: MetricLabels;
  value: number;
}

/** Monotonically increasing counter (e.g. total HTTP requests). */
export class Counter {
  private series = new Map<string, Series>();

  constructor(
    public readonly name: string,
    public readonly help: string,
    public readonly labelNames: string[] = []
  ) {}

  public inc(labels?: MetricLabels, amount = 1): void {
    const key = seriesKey(labels);
    const existing = this.series.get(key);
    if (existing) {
      existing.value += amount;
      return;
    }
    this.series.set(key, { labels, value: amount });
  }

  public render(): string[] {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} counter`];
    for (const entry of this.series.values()) {
      lines.push(`${this.name}${serializeLabels(entry.labels)} ${entry.value}`);
    }
    return lines;
  }

  public reset(): void {
    this.series.clear();
  }
}

/** Instantaneous value that can go up or down (e.g. pool connections). */
export class Gauge {
  private series = new Map<string, Series>();

  constructor(
    public readonly name: string,
    public readonly help: string,
    public readonly labelNames: string[] = []
  ) {}

  public set(value: number, labels?: MetricLabels): void {
    this.series.set(seriesKey(labels), { labels, value });
  }

  public render(): string[] {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} gauge`];
    for (const entry of this.series.values()) {
      lines.push(`${this.name}${serializeLabels(entry.labels)} ${entry.value}`);
    }
    return lines;
  }

  public reset(): void {
    this.series.clear();
  }
}

interface HistogramSeries {
  labels?: MetricLabels;
  bucketCounts: number[];
  sum: number;
  count: number;
}

/** Cumulative histogram with fixed latency buckets (milliseconds by default). */
export class Histogram {
  private series = new Map<string, HistogramSeries>();

  constructor(
    public readonly name: string,
    public readonly help: string,
    public readonly buckets: number[],
    public readonly labelNames: string[] = []
  ) {}

  public observe(value: number, labels?: MetricLabels): void {
    const key = seriesKey(labels);
    let entry = this.series.get(key);
    if (!entry) {
      entry = {
        labels,
        bucketCounts: new Array(this.buckets.length).fill(0),
        sum: 0,
        count: 0,
      };
      this.series.set(key, entry);
    }
    for (let i = 0; i < this.buckets.length; i++) {
      if (value <= this.buckets[i]) entry.bucketCounts[i]++;
    }
    entry.sum += value;
    entry.count++;
  }

  public render(): string[] {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} histogram`];
    for (const entry of this.series.values()) {
      const base = serializeLabels(entry.labels);
      const bucketLabels = (le: string): string => {
        const merged = { ...(entry.labels || {}), le } as MetricLabels;
        return serializeLabels(merged);
      };
      for (let i = 0; i < this.buckets.length; i++) {
        lines.push(`${this.name}_bucket${bucketLabels(String(this.buckets[i]))} ${entry.bucketCounts[i]}`);
      }
      lines.push(`${this.name}_bucket${bucketLabels('+Inf')} ${entry.count}`);
      lines.push(`${this.name}_sum${base} ${entry.sum}`);
      lines.push(`${this.name}_count${base} ${entry.count}`);
    }
    return lines;
  }

  public reset(): void {
    this.series.clear();
  }
}

/**
 * Central registry — one process-wide instance shared by the HTTP middleware
 * and the /metrics exposition handler.
 */
export class MetricsRegistry {
  private counters = new Map<string, Counter>();
  private gauges = new Map<string, Gauge>();
  private histograms = new Map<string, Histogram>();

  public counter(name: string, help: string, labelNames: string[] = []): Counter {
    const existing = this.counters.get(name);
    if (existing) return existing;
    const created = new Counter(name, help, labelNames);
    this.counters.set(name, created);
    return created;
  }

  public gauge(name: string, help: string, labelNames: string[] = []): Gauge {
    const existing = this.gauges.get(name);
    if (existing) return existing;
    const created = new Gauge(name, help, labelNames);
    this.gauges.set(name, created);
    return created;
  }

  public histogram(
    name: string,
    help: string,
    buckets: number[] = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000],
    labelNames: string[] = []
  ): Histogram {
    const existing = this.histograms.get(name);
    if (existing) return existing;
    const created = new Histogram(name, help, buckets, labelNames);
    this.histograms.set(name, created);
    return created;
  }

  /** Renders every registered metric as a single Prometheus text payload. */
  public render(): string {
    const lines: string[] = [];
    for (const metric of this.counters.values()) lines.push(...metric.render());
    for (const metric of this.gauges.values()) lines.push(...metric.render());
    for (const metric of this.histograms.values()) lines.push(...metric.render());
    return lines.length > 0 ? `${lines.join('\n')}\n` : '';
  }

  /** Test helper — wipes every series without unregistering metrics. */
  public reset(): void {
    for (const metric of this.counters.values()) metric.reset();
    for (const metric of this.gauges.values()) metric.reset();
    for (const metric of this.histograms.values()) metric.reset();
  }
}

export const metrics = new MetricsRegistry();

/** Canonical metric names used across the platform (kept in one place). */
export const HTTP_REQUESTS_TOTAL = 'nasven_http_requests_total';
export const HTTP_REQUEST_DURATION = 'nasven_http_request_duration_ms';
export const HTTP_REQUESTS_IN_FLIGHT = 'nasven_http_requests_in_flight';
export const WEBHOOK_DELIVERIES_TOTAL = 'nasven_webhook_deliveries_total';
export const WEBHOOK_ATTEMPTS_TOTAL = 'nasven_webhook_attempts_total';
