import { calculateFixedElementsHeight } from '../../utils/domUtils';
import React, { CSSProperties, FC, ReactNode, useEffect, useRef, useState } from 'react';

/**
 * 粘滞组件属性接口
 */
export interface StickyContainerProps {
  /** 
   * 容器引用 - 用于同步水平滚动和获取容器位置信息
   * 该引用应该指向需要监听滚动事件的容器DOM元素
   */
  containerRef: React.RefObject<HTMLDivElement>;
  /** 
   * 阴影效果 - 粘滞状态下组件的阴影样式
   * @default '0 2px 8px rgba(0,0,0,0.15)'
   */
  boxShadow?: string;
  /** 
   * 层级 - 粘滞状态下组件的z-index值
   * @default 1000
   */
  zIndex?: number;
  /** 
   * 子元素 - 需要应用粘滞效果的内容
   */
  children: ReactNode;
  /**
   * 是否启用粘滞功能
   * @default true
   */
  sticky?: boolean;
  /**
   * 额外样式 - 应用于最外层容器的自定义样式
   */
  style?: CSSProperties;
}

/**
 * 通用粘滞容器组件
 *
 * 把子内容在滚动时固定在视口顶部：内容滚到固定元素下方时切换为 fixed，
 * 同时同步容器的水平滚动偏移。固定元素高度只在 sticky/容器变化时计算，
 * 避免每次粘滞状态切换都全量扫描 DOM。
 */
const StickyContainer: FC<StickyContainerProps> = (props) => {
  const {
    containerRef,
    boxShadow = '0 2px 8px rgba(0,0,0,0.15)',
    zIndex = 1000,
    children,
    sticky = true,
    style = {}
  } = props;

  const [isSticky, setIsSticky] = useState(false);
  const [horizontalOffset, setHorizontalOffset] = useState(0);
  const [fixedElementsHeight, setFixedElementsHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [containerBounds, setContainerBounds] = useState<{ left?: number; width?: number }>({});
  const positionRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const updateContentHeight = () => {
    const contentSize = contentRef.current?.getBoundingClientRect();
    setContentHeight(contentSize?.height || 0);
  };

  const updateContainerBounds = () => {
    const containerElement = containerRef?.current;
    if (!containerElement) return;
    const rect = containerElement.getBoundingClientRect();
    setContainerBounds(previous =>
      previous.left === rect.left && previous.width === rect.width
        ? previous
        : { left: rect.left, width: rect.width }
    );
  };

  // 只在 sticky 开关或容器引用变化时扫描固定元素；不随 isSticky 切换重复扫描
  useEffect(() => {
    if (!sticky) {
      setFixedElementsHeight(0);
      return;
    }
    setFixedElementsHeight(calculateFixedElementsHeight(containerRef));
  }, [sticky, containerRef]);

  // 监听 window 与容器自身的垂直滚动；依赖更新后的 fixedElementsHeight，避免旧闭包
  useEffect(() => {
    const container = containerRef?.current;
    const evaluateSticky = () => {
      if (!sticky) {
        setIsSticky(false);
        return;
      }
      const positionElement = positionRef.current?.getBoundingClientRect();
      const containerElement = container?.getBoundingClientRect();
      if (!positionElement || !containerElement) return;
      const nextSticky =
        positionElement.top <= fixedElementsHeight && containerElement.bottom > fixedElementsHeight;
      setIsSticky(previous => (previous === nextSticky ? previous : nextSticky));
    };

    window.addEventListener('scroll', evaluateSticky, { passive: true });
    container?.addEventListener('scroll', evaluateSticky, { passive: true });
    evaluateSticky();
    return () => {
      window.removeEventListener('scroll', evaluateSticky);
      container?.removeEventListener('scroll', evaluateSticky);
    };
  }, [sticky, fixedElementsHeight, containerRef]);

  // 粘滞状态变化时更新占位高度，并同步容器尺寸/水平滚动
  useEffect(() => {
    if (!isSticky) {
      setHorizontalOffset(0);
      return;
    }
    updateContentHeight();
    updateContainerBounds();

    const container = containerRef?.current;
    const syncHorizontalOffset = () => {
      const positionElement = positionRef.current?.getBoundingClientRect();
      if (positionElement) setHorizontalOffset(positionElement.left);
    };
    syncHorizontalOffset();
    container?.addEventListener('scroll', syncHorizontalOffset, { passive: true });
    window.addEventListener('resize', updateContainerBounds);
    return () => {
      container?.removeEventListener('scroll', syncHorizontalOffset);
      window.removeEventListener('resize', updateContainerBounds);
    };
  }, [isSticky, containerRef]);

  return (
    <>
      <div
        ref={positionRef}
        style={isSticky ? { height: contentHeight } : {}}
      />
      <div
        style={
          isSticky
            ? {
              position: 'fixed',
              top: fixedElementsHeight,
              left: containerBounds.left,
              width: containerBounds.width,
              zIndex,
              overflow: 'hidden',
              boxShadow,
            }
            : { ...style }
        }
      >
        <div
          ref={contentRef}
          style={
            isSticky
              ? {
                position: 'relative',
                left: horizontalOffset - (containerBounds.left || 0),
                minWidth: 'max-content',
              }
              : {}
          }
        >
          {children}
        </div>
      </div>
    </>
  );
};

export default StickyContainer;
