// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { useRegexStore, useWorkspaceStore } from '../../src/store';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  useRegexStore.getState().resetRegexTimers();
  useWorkspaceStore.getState().setMode('regex');
  useWorkspaceStore.getState().setLocale('en', { historyMode: 'none' });
});

describe('SEO Subdirectory Routing & Dynamic Tag Sync', () => {
  it('initializes Indonesian locale from /id/ path and switches cleanly to /', () => {
    window.history.replaceState(null, '', '/id/');
    render(<App />);

    expect(useWorkspaceStore.getState().locale).toBe('id');
    expect(document.documentElement.lang).toBe('id');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Visualizer Regex & Cron Interaktif',
    );

    fireEvent.click(screen.getByRole('link', { name: 'en' }));
    expect(window.location.pathname).toBe('/');
    expect(useWorkspaceStore.getState().locale).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Interactive Regex & Cron Visualizer',
    );
  });
});
