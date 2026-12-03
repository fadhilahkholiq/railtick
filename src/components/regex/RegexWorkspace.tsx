import { RegexCodeMirror } from '../editor';
import { BreakdownTree } from './BreakdownTree';
import { FlagBar } from './FlagBar';
import { RailroadDiagram } from './RailroadDiagram';
import { RegexTestRunner } from './RegexTestRunner';

export function RegexWorkspace() {
  return (
    <div className="max-w-[1200px] mx-auto px-md sm:px-lg py-lg sm:py-xl space-y-lg sm:space-y-xl">
      <section className="border border-hairline rounded-sm bg-canvas p-md sm:p-lg space-y-md">
        <RegexCodeMirror />
        <FlagBar />
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-lg items-start">
        <div className="xl:col-span-7 min-w-0">
          <RailroadDiagram />
        </div>
        <div className="xl:col-span-5 min-w-0">
          <BreakdownTree />
        </div>
      </div>

      <RegexTestRunner />
    </div>
  );
}
