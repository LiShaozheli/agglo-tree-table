// Export AggloTreeTable component

import { predefinedThemes } from './components/VirtualTable/themes';

// 导出 AggloTreeTable 组件
export { default as AggloTreeTable } from './components/AggloTreeTable';

// Export VirtualTable component
// 导出 VirtualTable 组件
export { default as VirtualTable } from './components/VirtualTable';

export { predefinedThemes };

// Export StickyContainer component
// 导出 StickyContainer 组件
export { default as StickyContainer } from './components/StickyContainer';
export { default as ColumnManager } from './components/AggloTreeTable/columnManager';
export type { ColumnManagerProps } from './components/AggloTreeTable/columnManager';
export { default as GroupManager } from './components/AggloTreeTable/groupManager';
export type { GroupManagerProps } from './components/AggloTreeTable/groupManager';

// Export tree utilities (pure functions + backwards-compatible class)
// 导出树工具（纯函数 + 向后兼容的类）
export { TreeClass, buildGroupedTree, aggregateTree, buildAggregatedTree } from './utils/treeClass';
export type { DataTreeType, AggregateKeysConfig, TreeSort } from './utils/treeClass';

// Export DOM utilities
// 导出 DOM 工具函数
export { calculateFixedElementsHeight } from './utils/domUtils';

// Export TypeScript types
// 导出 TypeScript 类型
export type { AggloTreeTableProps, AggloTreeTableHandles, AggregateKeysType } from './components/AggloTreeTable';
export type { VirtualTableProps, VirtualTableHandles, ExpandableProps } from './components/VirtualTable';
export type {
  RowRecord,
  NoInferRow,
  VirtualTableKey,
  VirtualTableColumn,
  VirtualTableDataColumn,
  VirtualTableGroupColumn,
} from './components/VirtualTable/types';
export type { TableTheme } from './components/VirtualTable/themes';
export type { StickyContainerProps } from './components/StickyContainer';
