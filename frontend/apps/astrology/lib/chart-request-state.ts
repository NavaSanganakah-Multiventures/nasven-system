import type { ApiEnvelope, BirthInput } from './types';

export type CalculationState<Input, Data> =
  | { status: 'idle' | 'loading' }
  | { status: 'success'; input: Input; data: Data }
  | { status: 'error'; message: string };

/** Each submission invalidates every earlier response, including errors. */
export function createLatestCalculation<Input, Data>() {
  let generation = 0;
  return async (
    input: Input,
    calculate: (input: Input) => Promise<ApiEnvelope<Data>>,
    publish: (state: CalculationState<Input, Data>) => void,
    messages: { failed: string; unavailable: string },
  ) => {
    const request = ++generation;
    publish({ status: 'loading' });
    let state: CalculationState<Input, Data>;
    try {
      const response = await calculate(input);
      state = response.success && response.data != null
        ? { status: 'success', input, data: response.data }
        : { status: 'error', message: response.error?.message || messages.failed };
    } catch {
      state = { status: 'error', message: messages.unavailable };
    }
    if (request === generation) publish(state);
  };
}

export function chartSvgRequestKey(input: BirthInput | null, style: string, varga: string, retry: number): string {
  if (!input) return '';
  return JSON.stringify([
    input.year, input.month, input.day, input.hour, input.minute,
    input.latitude, input.longitude, input.timezoneOffset, input.ayanamsa,
    input.observerType, input.calculationMode, style, varga, retry,
  ]);
}

export type SvgResult = { key: string; svg: string; error: string };
const SVG_ERROR = 'कुंडली SVG प्राप्त नहीं हो सका — कृपया पुनः प्रयास करें।';

export async function loadChartSvgResult(
  key: string,
  fetchSvg: () => Promise<{ ok: boolean; svg: string; status: number }>,
  isCurrent: () => boolean,
  publish: (result: SvgResult) => void,
): Promise<void> {
  let result: SvgResult;
  try {
    const response = await fetchSvg();
    if (response.ok && response.svg.trimStart().startsWith('<svg')) {
      result = { key, svg: response.svg, error: '' };
    } else {
      result = {
        key, svg: '',
        error: response.status === 401 ? 'कुंडली SVG देखने के लिए कृपया लॉगिन करें।' : SVG_ERROR,
      };
    }
  } catch {
    result = { key, svg: '', error: SVG_ERROR };
  }
  if (isCurrent()) publish(result);
}
