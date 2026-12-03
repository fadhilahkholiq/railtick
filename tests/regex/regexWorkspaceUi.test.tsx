// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { BreakdownTree, FlagBar, RailroadDiagram, RegexTestRunner } from '../../src/components/regex';
import { useHoverStore, useRegexStore, useWorkspaceStore } from '../../src/store';
import { regexWorkerClient } from '../../src/workers';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  useRegexStore.getState().resetRegexTimers();
  useHoverStore.getState().clearHover();
  useHoverStore.getState().setSelected(null, null);
  useWorkspaceStore.getState().dismissToast();
  useWorkspaceStore.getState().setMode('regex');
  useWorkspaceStore.getState().setLocale('en', { historyMode: 'none' });
});

describe('Phase 3 Regex Workspace UI', () => {
  it('renders App shell, switches locale, and shows non-fatal toast for invalid hash', () => {
    window.location.hash = '#s=corrupted_hash_value';
    render(<App />);

    expect(screen.getAllByText('RailTick').length).toBeGreaterThanOrEqual(1);
    const githubLink = screen.getByRole('link', { name: 'GitHub' });
    expect(githubLink.getAttribute('href')).toBe('https://github.com/fadhilahkholiq/railtick');
    expect(screen.getByRole('status').textContent).toContain('Invalid share link');

    fireEvent.click(screen.getByRole('link', { name: 'id' }));
    expect(useWorkspaceStore.getState().locale).toBe('id');
    expect(window.location.pathname).toBe('/id/');
    expect(screen.getByText(/Rincian Token AST/)).toBeTruthy();

    window.location.hash = '';
  });

  it('enforces mutual exclusion between u and v flags in FlagBar', () => {
    useRegexStore.getState().setFlags('gu');
    useRegexStore.getState().runParseNow();

    render(<FlagBar />);
    const uButton = screen.getByRole('button', { name: /u\s*unicode$/i });
    const vButton = screen.getByRole('button', { name: /v\s*unicodeSets/i });

    expect(uButton.getAttribute('aria-pressed')).toBe('true');
    expect(vButton.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(vButton);
    expect(useRegexStore.getState().flags).toBe('gv');
    expect(vButton.getAttribute('aria-pressed')).toBe('true');
    expect(uButton.getAttribute('aria-pressed')).toBe('false');
  });

  it('syncs hover & selection between RailroadDiagram and BreakdownTree without re-parsing AST', () => {
    useRegexStore.getState().setPattern('(?<tag>[a-z]+)');
    useRegexStore.getState().setFlags('');
    useRegexStore.getState().runParseNow();
    const initialParseRef = useRegexStore.getState().parseResult;

    render(
      <div>
        <RailroadDiagram />
        <BreakdownTree />
      </div>,
    );

    const svg = screen.getByRole('img', { name: /railroad diagram/i });
    const targetNode = svg.querySelector('[data-node-id="pat.alt-0.cap-0.alt-0.qnt-0.atom"]');
    expect(targetNode).not.toBeNull();

    const workerSpy = vi.spyOn(regexWorkerClient, 'evaluate');

    if (targetNode) {
      fireEvent.mouseEnter(targetNode);
      expect(useHoverStore.getState().hoveredNodeId).toBe(
        'pat.alt-0.cap-0.alt-0.qnt-0.atom',
      );
      expect(useHoverStore.getState().source).toBe('diagram');

      fireEvent.click(targetNode);
      expect(useHoverStore.getState().selectedNodeId).toBe(
        'pat.alt-0.cap-0.alt-0.qnt-0.atom',
      );
    }

    // Hovering and selecting must NOT re-parse the AST or dispatch worker evaluation
    expect(useRegexStore.getState().parseResult).toBe(initialParseRef);
    expect(workerSpy).not.toHaveBeenCalled();
    workerSpy.mockRestore();
  });

  it('renders live match highlights, ReDoS timeout banner, and test assertion controls', () => {
    useRegexStore.setState({
      sampleText: 'hello world',
      sampleMatches: [
        { start: 0, end: 5, text: 'hello', groups: {}, indexedGroups: [] },
        { start: 5, end: 5, text: '', groups: {}, indexedGroups: [] },
      ],
      truncated: true,
      workerStatus: 'TIMEOUT',
      workerWarning: 'Regex execution exceeded 350ms watchdog limit (ReDoS).',
      durationMs: 350,
      testCases: [
        { id: 't1', label: 'Sample pass', input: 'hello', assertion: 'SHOULD_MATCH' },
      ],
      testResults: [
        { testId: 't1', passed: true, status: 'PASS', actualMatched: true, matches: [] },
      ],
    });

    render(<RegexTestRunner />);

    expect(screen.getByText(/Capped at 500 matches/)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('ReDoS Timeout Guard Triggered');
    expect(screen.getByText('PASS')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add Test/i }));
    expect(useRegexStore.getState().testCases.length).toBe(2);
  });
});
