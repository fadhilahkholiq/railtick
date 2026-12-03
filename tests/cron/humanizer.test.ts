import { describe, expect, it } from 'vitest';
import { humanizeCronExpression, parseCron } from '../../src/core/cron';

describe('humanizeCronExpression', () => {
  it('produces localized English and Indonesian explanations and segment mappings', () => {
    const parsedEn = parseCron('*/15 9-17 * * 1-5', 'unix', 'en');
    expect(parsedEn.ok).toBe(true);
    if (parsedEn.ok) {
      const humanizedEn = humanizeCronExpression(parsedEn.tokens, 'unix', 'en');
      expect(humanizedEn.summary.toLowerCase()).toContain('15 minutes');
      expect(humanizedEn.segments).toHaveLength(5);
      expect(humanizedEn.segments[0]?.key).toBe('minute');
      expect(humanizedEn.segments[0]?.description).toContain('15');
    }

    const parsedId = parseCron('*/15 9-17 * * 1-5', 'unix', 'id');
    expect(parsedId.ok).toBe(true);
    if (parsedId.ok) {
      const humanizedId = humanizeCronExpression(parsedId.tokens, 'unix', 'id');
      expect(humanizedId.summary.toLowerCase()).toContain('15 menit');
      expect(humanizedId.segments[4]?.label).toBe('Hari');
      expect(humanizedId.segments[4]?.description).toContain('Senin');
    }
  });

  it('describes Quartz extended tokens (L, W, #) per segment', () => {
    const parsed = parseCron('0 0 12 15W * ?', 'quartz', 'en');
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const res = humanizeCronExpression(parsed.tokens, 'quartz', 'en');
      const dom = res.segments.find((s) => s.key === 'dayOfMonth');
      const dow = res.segments.find((s) => s.key === 'dayOfWeek');
      expect(dom?.description.toLowerCase()).toContain('weekday');
      expect(dow?.description).toContain('?');
    }
  });
});
