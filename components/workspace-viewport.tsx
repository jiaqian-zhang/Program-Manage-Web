import { useRef, useState, type ReactNode } from 'react';
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { Focus, Hand, Minus, MousePointer2, Plus, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { ModuleLayouts, ModuleScale, useModuleLayouts } from './movable-module';

const editable = 'input,textarea,select,[contenteditable="true"],[role="slider"],[role="combobox"]';
const excluded = [editable, '.gantt-explorer', '[data-canvas-ignore]'];
// This library accepts bare tag/class names and prefixes class selectors itself.
const canvasExcluded = ['input', 'textarea', 'select', 'gantt-explorer', 'canvas-ignore'];
// Async panels resize while loading; atomic transforms avoid their resize observer
// cancelling an in-flight zoom animation before it reaches the requested scale.
const duration = () => 0;

/** A view-only transform: no entity ordering, coordinates or API writes. */
export function WorkspaceViewport({ children, label, scope }: { children: ReactNode; label: string; scope: string }) {
  const api = useRef<ReactZoomPanPinchRef>(null);
  const body = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement | null>(null);
  const gesture = useRef({ x: 0, y: 0, moved: false, active: false });
  const [scale, setScale] = useState(1);
  const percent = Math.round(scale * 100);
  const [dragEnabled, setDragEnabled] = useState(true);
  const [selection, setSelection] = useState('');
  const layouts = useModuleLayouts(scope, dragEnabled);
  const reset = () => {
    body.current?.querySelector('.workspace-pan-surface')?.scrollTo(0, 0);
    void api.current?.resetTransform(duration());
  };
  const focus = () => {
    if (!target.current?.isConnected) { target.current = null; setSelection(''); return; }
    body.current?.querySelector('.workspace-pan-surface')?.scrollTo(0, 0);
    void api.current?.zoomToElement(target.current, { minScale: 1.25, maxScale: 2.5, animationTime: duration() });
  };
  return (
    <section className="workspace-explorer" aria-label={`${label}查看画布`}>
      <TransformWrapper ref={api} minScale={0.5} maxScale={3} limitToBounds={false}
        zoomAnimation={{ disabled: true }}
        autoAlignment={{ disabled: true }} doubleClick={{ disabled: true }}
        panning={{ disabled: !dragEnabled, velocityDisabled: true, excluded: [...canvasExcluded, 'movable-module'], allowRightClickPan: false }}
        wheel={{ activationKeys: ['Control'], excluded: ['gantt-explorer', 'canvas-ignore'] }}
        pinch={{ excluded: canvasExcluded }}
        keyboard={{ disabled: false, panStep: 70, excluded: [...canvasExcluded, 'button', 'a', 'summary'] }}
        onTransform={(_, state) => setScale(state.scale)}>
        <div className="workspace-view-tools" aria-label="全模块视图工具">
          <div className="workspace-view-actions">
            <Button variant={dragEnabled ? 'default' : 'outline'} aria-pressed={dragEnabled} onClick={() => setDragEnabled(!dragEnabled)}>
              {dragEnabled ? <Hand aria-hidden="true" /> : <MousePointer2 aria-hidden="true" />}
              {dragEnabled ? '调整布局' : '选择文字'}
            </Button>
            <Button variant="outline" aria-label="缩小当前模块" disabled={percent <= 50} onClick={() => void api.current?.zoomOut(.2, duration())}><Minus aria-hidden="true" /></Button>
            <output aria-label="当前模块缩放比例">{percent}%</output>
            <Button variant="outline" aria-label="放大当前模块" disabled={percent >= 300} onClick={() => void api.current?.zoomIn(.2, duration())}><Plus aria-hidden="true" /></Button>
            <Button variant="outline" onClick={reset}><RotateCcw aria-hidden="true" />还原视图</Button>
            <Button variant="outline" onClick={() => { layouts.reset(); reset(); }}>恢复模块布局</Button>
            <Button variant="outline" disabled={!selection} onClick={focus}><Focus aria-hidden="true" />聚焦选中区域</Button>
          </div>
          <p className="workspace-view-hint">拖动卡片或按钮区域调整位置，轻点照常操作 · 每块可独立缩放，右边缘可调宽 · 布局仅保存在当前浏览器</p>
          {layouts.storageError && <output>浏览器未能保存布局，当前调整仍有效，刷新后可能恢复。</output>}
          <p className="workspace-view-selection" title={selection}>{selection ? `已选择：${selection}` : '选择模块后，可使用“聚焦选中区域”将它移到视野中心。'}</p>
        </div>
        <div ref={body} className="workspace-view-body" data-drag-enabled={dragEnabled}
          onPointerDownCapture={(event) => {
            gesture.current = { x: event.clientX, y: event.clientY, moved: false, active: false };
            if (!(event.target instanceof Element) || event.button !== 0 || event.target.closest([...excluded, '.module-controls'].join(','))) return;
            gesture.current.active = dragEnabled;
            const node = event.target.closest<HTMLElement>('.movable-module') ?? event.target.closest<HTMLElement>('button,a,summary,article,section,table,[data-slot="card"],.portfolio-metric');
            if (node && body.current?.contains(node)) {
              target.current = node;
              const heading = node.querySelector('h2,h3,h4');
              setSelection((node.getAttribute('aria-label') || heading?.textContent || node.textContent || '选中区域').trim().slice(0, 80));
            }
          }}
          onPointerMoveCapture={(event) => {
            const current = gesture.current;
            if (current.active && Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6) current.moved = true;
          }}
          onPointerCancelCapture={() => { gesture.current.active = false; gesture.current.moved = true; }}
          onClickCapture={(event) => {
            if (event.detail > 0 && gesture.current.moved) {
              event.preventDefault(); event.stopPropagation(); gesture.current.moved = false;
            }
          }}
          onDragStartCapture={(event) => {
            if (dragEnabled && event.target instanceof Element && !event.target.closest(excluded.join(','))) event.preventDefault();
          }}>
          <TransformComponent wrapperClass="workspace-pan-surface" contentClass="workspace-pan-content"
            wrapperProps={{ role: 'region', 'aria-label': '可拖拽缩放的模块画布', tabIndex: 0 }}>
            <ModuleLayouts.Provider value={layouts}><ModuleScale.Provider value={scale}>
              <div className="workspace-module-content space-y-5">{children}</div>
            </ModuleScale.Provider></ModuleLayouts.Provider>
          </TransformComponent>
        </div>
      </TransformWrapper>
    </section>
  );
}
