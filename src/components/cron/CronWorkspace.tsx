import { CronCodeMirror } from '../editor';
import { CalendarHeatmap } from './CalendarHeatmap';
import { CronTestRunner } from './CronTestRunner';
import { DialectSwitcher } from './DialectSwitcher';
import { HumanPreview } from './HumanPreview';
import { NextRunsPanel } from './NextRunsPanel';
import { SegmentedEditor } from './SegmentedEditor';

export function CronWorkspace() {
  return (
    <div className="max-w-[1200px] mx-auto px-md sm:px-lg py-lg sm:py-xl space-y-lg sm:space-y-xl">
      <section className="border border-hairline rounded-sm bg-canvas p-md sm:p-lg space-y-lg">
        <DialectSwitcher />
        <CronCodeMirror />
        <SegmentedEditor />
      </section>

      <HumanPreview />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-lg items-start">
        <div className="xl:col-span-7 min-w-0">
          <NextRunsPanel />
        </div>
        <div className="xl:col-span-5 min-w-0">
          <CalendarHeatmap />
        </div>
      </div>

      <CronTestRunner />
    </div>
  );
}
