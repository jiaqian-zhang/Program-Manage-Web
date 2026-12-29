import { useId, useRef, useState, type ReactNode } from 'react';
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { Focus, Minus, Plus, RotateCcw, Scan } from 'lucide-react';
import { Button } from './ui/button';

type Target = { id: string; label: string; detail?: string };
const animationTime = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180;

/** View transforms never write business dates, ordering, or progress. */
export function GanttViewport({ children, targets }: { children: ReactNode; targets: Target[] }) {
  const api = useRef<ReactZoomPanPinchRef>(null);
  const root = useRef<HTMLDivElement>(null);
  const selectId = useId();
  const hintId = useId();
  const [selected, setSelected] = useState('');
  const [percent, setPercent] = useState(100);
  const active = targets.find((target) => target.id === selected);
  const focus = (id: string) => {
    const node = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-gantt-id]') ?? [])
      .find((element) => element.dataset.ganttId === id);
    if (!node) return;
    setSelected(id);
    void api.current?.zoomToElement(node, { minScale: 1.25, maxScale: 3, animationTime: animationTime() });
  };
  const targetFrom = (element: EventTarget) => element instanceof Element
    ? element.closest<HTMLElement>('[data-gantt-id]') : null;

  return (
    <div className="gantt-explorer" ref={root} data-selected={active?.id ?? ''}>
      <TransformWrapper ref={api} minScale={0.25} maxScale={4} limitToBounds={false}
        zoomAnimation={{ disabled: true }}
        autoAlignment={{ disabled: true }}
        panning={{ velocityDisabled: true, excluded: ['button:not([data-gantt-id])', 'input', 'select', 'textarea', 'a', 'summary'] }}
        wheel={{ activationKeys: ['Control'], step: 0.12 }}
        doubleClick={{ disabled: true }}
        keyboard={{ disabled: false, panStep: 80, animationTime: 0, excluded: ['button', 'input', 'select', 'textarea', 'a'] }}
        onTransform={(_, state) => setPercent(Math.round(state.scale * 100))}>
        <div className="gantt-tools" aria-label="甘特图视图工具">
          <div className="gantt-zoom-tools">
            <Button variant="outline" aria-label="缩小甘特图" disabled={percent <= 25} onClick={() => void api.current?.zoomOut(0.25, animationTime())}><Minus aria-hidden="true" /></Button>
            <output aria-label="甘特图缩放比例">{percent}%</output>
            <Button variant="outline" aria-label="放大甘特图" disabled={percent >= 400} onClick={() => void api.current?.zoomIn(0.25, animationTime())}><Plus aria-hidden="true" /></Button>
            <Button variant="outline" onClick={() => void api.current?.fitToView({ maxScale: 1, animationTime: animationTime() })}><Scan aria-hidden="true" />适合画布</Button>
            <Button variant="outline" onClick={() => void api.current?.resetTransform(animationTime())}><RotateCcw aria-hidden="true" />复位</Button>
          </div>
          <div className="gantt-focus-tools">
            <label htmlFor={selectId} className="sr-only">定位任务或节点</label>
            <select id={selectId} value={active?.id ?? ''} onChange={(event) => setSelected(event.target.value)}>
              <option value="">选择任务或节点…</option>
              {targets.map((target) => <option key={target.id} value={target.id}>{target.label}</option>)}
            </select>
            <Button disabled={!active} onClick={() => active && focus(active.id)}><Focus aria-hidden="true" />居中放大</Button>
          </div>
        </div>
        <p id={hintId} className="gantt-help">拖动画布或任务条平移 · 双击任务条居中放大 · Ctrl + 滚轮缩放 · 触屏双指缩放。拖动不会修改排期。</p>
        <div className="gantt-stage" onPointerDownCapture={(event) => {
          const target = targetFrom(event.target);
          if (target?.dataset.ganttId) setSelected(target.dataset.ganttId);
        }} onDoubleClickCapture={(event) => {
          const target = targetFrom(event.target);
          if (target?.dataset.ganttId) focus(target.dataset.ganttId);
        }} onKeyDownCapture={(event) => {
          const target = targetFrom(event.target);
          if (target?.dataset.ganttId && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            focus(target.dataset.ganttId);
          }
        }}>
          <TransformComponent wrapperClass="gantt-pan-surface" contentClass="gantt-pan-content"
            wrapperProps={{ role: 'region', 'aria-label': '可拖拽缩放的甘特画布', 'aria-describedby': hintId, tabIndex: 0 }}>
            {children}
          </TransformComponent>
        </div>
        <div className="gantt-selection" aria-live="polite">{active ? <><strong>已选择：{active.label}</strong>{active.detail && <span className="block mt-1">{active.detail}</span>}</> : '可从上方列表定位较小的任务，或直接双击任务条。'}</div>
      </TransformWrapper>
    </div>
  );
}
