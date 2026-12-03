import type { CronDialect } from './types';

export type CronExportTarget = 'wrangler' | 'github' | 'crontab' | 'croner';

export interface CronExportOptions {
  expression: string;
  dialect: CronDialect;
  primaryTimeZone: string;
  target: CronExportTarget;
}

export interface CronExportOutput {
  target: CronExportTarget;
  title: string;
  language: string;
  code: string;
  warnings: string[];
}

export function exportCronConfig(options: CronExportOptions): CronExportOutput {
  const { expression, dialect, primaryTimeZone, target } = options;
  const normalized = expression.trim().replace(/\s+/g, ' ');
  const fieldCount = normalized.length > 0 ? normalized.split(' ').length : 0;

  switch (target) {
    case 'wrangler': {
      const warnings: string[] = [];
      if (dialect === 'quartz' || fieldCount !== 5) {
        warnings.push(
          'Cloudflare Cron Triggers require strictly 5-field POSIX UTC expressions (no seconds, year, ?, L, W, or #).',
        );
      }
      if (primaryTimeZone !== 'UTC') {
        warnings.push('Cloudflare Cron Triggers always execute in UTC regardless of local timezone.');
      }
      return {
        target,
        title: 'Cloudflare wrangler.toml',
        language: 'toml',
        warnings,
        code: [
          `# Cloudflare Workers Cron Trigger (always evaluated in UTC)`,
          `[triggers]`,
          `crons = [${JSON.stringify(normalized)}]`,
        ].join('\n'),
      };
    }

    case 'github': {
      const warnings: string[] = [];
      if (dialect === 'quartz' || fieldCount !== 5) {
        warnings.push(
          'GitHub Actions scheduled workflows require 5-field POSIX UTC cron syntax.',
        );
      }
      const minutePart = normalized.split(' ')[0] ?? '';
      if (minutePart === '*' || minutePart === '*/1' || minutePart === '*/2' || minutePart === '*/3' || minutePart === '*/4') {
        warnings.push(
          'GitHub Actions shortest practical schedule interval is ~5 minutes; faster schedules may be skipped or delayed.',
        );
      }
      return {
        target,
        title: 'GitHub Actions YAML',
        language: 'yaml',
        warnings,
        code: [
          `name: Scheduled Workflow`,
          ``,
          `on:`,
          `  schedule:`,
          `    - cron: '${normalized.replace(/'/g, "''")}' # UTC`,
          ``,
          `jobs:`,
          `  run-task:`,
          `    runs-on: ubuntu-latest`,
          `    steps:`,
          `      - uses: actions/checkout@v4`,
          `      - run: echo "Scheduled run"`,
        ].join('\n'),
      };
    }

    case 'crontab': {
      const warnings: string[] = [];
      if (dialect === 'quartz' || fieldCount !== 5) {
        warnings.push(
          'Standard Linux Vixie crontab expects 5 fields; Quartz 6/7-field tokens (?, L, W, #) are not portable.',
        );
      }
      return {
        target,
        title: 'Linux crontab',
        language: 'bash',
        warnings,
        code: [
          `# Crontab entry (timezone: ${primaryTimeZone})`,
          `CRON_TZ=${primaryTimeZone}`,
          `${normalized} /usr/local/bin/run-job.sh`,
        ].join('\n'),
      };
    }

    case 'croner': {
      const mode =
        dialect === 'quartz'
          ? fieldCount === 7
            ? '7-part'
            : '6-part'
          : '5-part';
      return {
        target,
        title: 'Node/TypeScript (croner)',
        language: 'typescript',
        warnings: [],
        code: [
          `import { Cron } from 'croner';`,
          ``,
          `const job = new Cron(${JSON.stringify(normalized)}, {`,
          `  timezone: ${JSON.stringify(primaryTimeZone)},`,
          `  mode: ${JSON.stringify(mode)},`,
          `}, () => {`,
          `  console.log('Cron triggered at', new Date().toISOString());`,
          `});`,
          ``,
          `console.log('Next run:', job.nextRun()?.toISOString());`,
        ].join('\n'),
      };
    }
  }
}
