import { describe, expect, it } from 'vitest';
import { CRON_PRESETS, exportCronConfig, parseCron } from '../../src/core/cron';

describe('Cron exporters & presets', () => {
  it('exports wrangler.toml, GitHub YAML, crontab, and croner snippets', () => {
    const wrangler = exportCronConfig({
      expression: '*/15 9-17 * * 1-5',
      dialect: 'cloudflare',
      primaryTimeZone: 'UTC',
      target: 'wrangler',
    });
    expect(wrangler.warnings).toHaveLength(0);
    expect(wrangler.code).toContain('[triggers]');
    expect(wrangler.code).toContain('crons = ["*/15 9-17 * * 1-5"]');

    const gh = exportCronConfig({
      expression: '* * * * *',
      dialect: 'github',
      primaryTimeZone: 'UTC',
      target: 'github',
    });
    expect(gh.code).toContain("cron: '* * * * *'");
    expect(gh.warnings.some((w) => w.includes('5 minutes'))).toBe(true);

    const crontab = exportCronConfig({
      expression: '0 2 * * *',
      dialect: 'unix',
      primaryTimeZone: 'Asia/Jakarta',
      target: 'crontab',
    });
    expect(crontab.code).toContain('CRON_TZ=Asia/Jakarta');
    expect(crontab.code).toContain('0 2 * * * /usr/local/bin/run-job.sh');

    const cronerOut = exportCronConfig({
      expression: '0 0 18 LW * ?',
      dialect: 'quartz',
      primaryTimeZone: 'UTC',
      target: 'croner',
    });
    expect(cronerOut.code).toContain("import { Cron } from 'croner';");
    expect(cronerOut.code).toContain('mode: "6-part"');
  });

  it('warns when exporting Quartz 6-field expression to 5-field platforms', () => {
    const wrangler = exportCronConfig({
      expression: '0 0 18 LW * ?',
      dialect: 'quartz',
      primaryTimeZone: 'UTC',
      target: 'wrangler',
    });
    expect(wrangler.warnings.length).toBeGreaterThan(0);

    const gh = exportCronConfig({
      expression: '0 0 18 LW * ?',
      dialect: 'quartz',
      primaryTimeZone: 'UTC',
      target: 'github',
    });
    expect(gh.warnings.length).toBeGreaterThan(0);
  });

  it('ensures every curated Cron preset parses validly', () => {
    expect(CRON_PRESETS.length).toBeGreaterThanOrEqual(6);
    expect(CRON_PRESETS.some((p) => p.id === 'dom-dow-trap')).toBe(true);
    for (const preset of CRON_PRESETS) {
      const parsed = parseCron(preset.expression, preset.dialect, 'en');
      expect(parsed.ok).toBe(true);
    }
  });
});
