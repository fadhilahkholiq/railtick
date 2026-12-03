// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { useCronStore, useRegexStore, useWorkspaceStore } from '../../src/store';

afterEach(() => {
  cleanup();
  useRegexStore.getState().resetRegexTimers();
  useWorkspaceStore.getState().dismissToast();
  useWorkspaceStore.getState().setMode('regex');
  useWorkspaceStore.getState().setLocale('en');
});

describe('Phase 5 Presets, Export Modal & Keyboard Shortcuts', () => {
  it('opens PresetDrawer, loads Regex & Cron presets, and supports Escape to close', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Open curated presets/i }));
    expect(screen.getByRole('dialog', { name: /Curated Presets/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Indonesian Phone Number/i }));
    expect(useRegexStore.getState().pattern).toContain('+62');
    expect(screen.queryByRole('dialog')).toBeNull();

    // Open again via 'p' shortcut and switch to Cron presets
    fireEvent.keyDown(window, { key: 'p' });
    const drawer = screen.getByRole('dialog', { name: /Curated Presets/i });
    expect(drawer).toBeTruthy();
    fireEvent.click(within(drawer).getByRole('button', { name: /^cron$/i }));
    fireEvent.click(within(drawer).getByRole('button', { name: /Quartz Last Weekday/i }));

    expect(useWorkspaceStore.getState().mode).toBe('cron');
    expect(useCronStore.getState().dialect).toBe('quartz');
    expect(useCronStore.getState().expression).toBe('0 0 18 LW * ?');
  });

  it('opens ExportModal and switches export targets', () => {
    render(<App />);

    fireEvent.keyDown(window, { key: 'e' });
    const dialog = screen.getByRole('dialog', { name: /Export Code & Config/i });
    expect(dialog).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Go \(RE2\)/i }));
    expect(dialog.textContent).toContain('regexp.MustCompile');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ignores single-key shortcuts while typing inside an input element', () => {
    render(<App />);
    const sampleTextarea = screen.getByLabelText('Sample input text');

    fireEvent.keyDown(sampleTextarea, { key: '2' });
    expect(useWorkspaceStore.getState().mode).toBe('regex');

    fireEvent.keyDown(window, { key: '2' });
    expect(useWorkspaceStore.getState().mode).toBe('cron');

    fireEvent.keyDown(window, { key: 'l' });
    expect(useWorkspaceStore.getState().locale).toBe('id');
  });
});
