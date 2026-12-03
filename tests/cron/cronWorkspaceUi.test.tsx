// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import {
  CalendarHeatmap,
  CronTestRunner,
  DialectSwitcher,
  HumanPreview,
  NextRunsPanel,
  SegmentedEditor,
} from '../../src/components/cron';
import { useCronStore, useHoverStore, useRegexStore, useWorkspaceStore } from '../../src/store';

afterEach(() => {
  cleanup();
  useRegexStore.getState().resetRegexTimers();
  useHoverStore.getState().clearHover();
  useWorkspaceStore.getState().setMode('regex');
  useWorkspaceStore.getState().setLocale('en');
  useCronStore.getState().setDialect('unix');
  useCronStore.getState().setExpression('*/15 9-17 * * 1-5');
  useCronStore.getState().setBaseDateIso(new Date().toISOString());
});

describe('Phase 4 Cron Workspace UI', () => {
  it('switches to Cron mode from TopNav and renders full CronWorkspace including Quartz transition', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Cron' }));
    expect(useWorkspaceStore.getState().mode).toBe('cron');
    expect(screen.getByRole('radiogroup', { name: 'Cron Dialect' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Human Schedule Explanation' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Monthly Execution Heatmap' })).toBeTruthy();

    // Switching to Quartz while a 5-field expression is active must not crash React
    fireEvent.click(screen.getByRole('radio', { name: /Quartz/i }));
    expect(useCronStore.getState().dialect).toBe('quartz');
    expect(useCronStore.getState().parseResult.ok).toBe(false);
    expect(screen.getByRole('button', { name: /Convert expression for Quartz/i })).toBeTruthy();
  });

  it('switches dialects, adapts Quartz format, and exposes Quartz quick-pickers', () => {
    useCronStore.getState().setDialect('unix');
    useCronStore.getState().setExpression('*/15 9-17 * * 1-5');

    render(
      <div>
        <DialectSwitcher />
        <SegmentedEditor />
      </div>,
    );

    // Switch to Cloudflare -> UTC locked
    fireEvent.click(screen.getByRole('radio', { name: /Cloudflare/i }));
    expect(useCronStore.getState().dialect).toBe('cloudflare');
    expect(useCronStore.getState().primaryTimeZone).toBe('UTC');

    // Switch to Quartz -> shows Convert expression helper & Quartz quick-pickers
    fireEvent.click(screen.getByRole('radio', { name: /Quartz/i }));
    expect(useCronStore.getState().dialect).toBe('quartz');
    expect(useCronStore.getState().parseResult.ok).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Convert expression for Quartz/i }));
    expect(useCronStore.getState().parseResult.ok).toBe(true);
    expect(useCronStore.getState().parseResult.tokens).toHaveLength(6);

    // Focus Day of Month segment -> shows Last Day (L) quick-picker
    const domInput = screen.getByLabelText('Day of Month segment value');
    fireEvent.focus(domInput);
    fireEvent.click(screen.getByRole('button', { name: 'Last Day (L)' }));
    expect(useCronStore.getState().expression).toContain(' L ');
  });

  it('displays cronstrue summary and DOM + DOW OR trap warning in HumanPreview', () => {
    useCronStore.getState().setDialect('unix');
    useCronStore.getState().setExpression('0 9 15 * 1');

    render(<HumanPreview />);
    expect(screen.getByRole('alert').textContent).toContain('DOM + DOW "OR" Trap');
    expect(screen.getByText(/09:00/)).toBeTruthy();
  });

  it('supports Time-Travel Leap Year preset, Previous Runs toggle, and CalendarHeatmap day inspection', () => {
    useCronStore.getState().setDialect('unix');
    useCronStore.getState().setExpression('0 0 29 2 *');
    useCronStore.getState().setPrimaryTimeZone('UTC');

    render(
      <div>
        <NextRunsPanel />
        <CalendarHeatmap />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Leap Year 2028-02-28/i }));
    expect(useCronStore.getState().heatmapYear).toBe(2028);
    expect(useCronStore.getState().heatmapMonth).toBe(2);

    // Click Feb 29 cell on heatmap
    const feb29Btn = document.querySelector('[data-heatmap-date="2028-02-29"]');
    expect(feb29Btn).not.toBeNull();
    if (feb29Btn) {
      fireEvent.click(feb29Btn);
      expect(screen.getByText('00:00')).toBeTruthy();
    }

    // Switch to Previous Runs tab (2024-02-29)
    fireEvent.click(screen.getByRole('button', { name: 'Previous Runs' }));
    expect(screen.getAllByText(/2024/).length).toBeGreaterThanOrEqual(2);
  });

  it('displays PASS / FAIL badges and nearestRunIso in CronTestRunner', () => {
    useCronStore.getState().setDialect('unix');
    useCronStore.getState().setExpression('0 9 * * 1-5');
    useCronStore.getState().setTestCases([
      {
        id: 'fail-1',
        label: 'Wrongly expects Sunday trigger',
        isoTimestamp: '2026-01-04T09:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
    ]);

    render(<CronTestRunner />);
    expect(screen.getByText('FAIL')).toBeTruthy();
    expect(screen.getAllByText(/2026-01-05T09:00:00\.000Z/).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Add Assertion/i }));
    expect(useCronStore.getState().testCases).toHaveLength(2);
  });
});
