import { create } from 'zustand';
import type { CronSegmentKey } from '../core/cron';

export type HoverSource = 'editor' | 'diagram' | 'tree' | 'segment' | null;

export interface HoverState {
  hoveredNodeId: string | null;
  selectedNodeId: string | null;
  activeCronSegment: CronSegmentKey | null;
  source: HoverSource;
  setHover: (id: string | null, source: HoverSource) => void;
  setSelected: (id: string | null, source?: HoverSource) => void;
  setActiveCronSegment: (segment: CronSegmentKey | null, source: HoverSource) => void;
  clearHover: () => void;
}

export const useHoverStore = create<HoverState>((set) => ({
  hoveredNodeId: null,
  selectedNodeId: null,
  activeCronSegment: null,
  source: null,
  setHover: (id, source) => {
    set({ hoveredNodeId: id, source });
  },
  setSelected: (id, source = null) => {
    set({ selectedNodeId: id, source });
  },
  setActiveCronSegment: (segment, source) => {
    set({ activeCronSegment: segment, source });
  },
  clearHover: () => {
    set({ hoveredNodeId: null, activeCronSegment: null, source: null });
  },
}));
