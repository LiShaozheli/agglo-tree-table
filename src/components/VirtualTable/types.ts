/**
 * 虚拟表格列定义类型
 * Virtual table column definition type
 */
export type RowRecord = Record<string, any>;

/** Prevent a prop from participating in generic inference (compatible with older TS). */
export type NoInferRow<T> = [T][T extends any ? 0 : never];

/** 行对象允许作为列键的字符串字段 */
export type VirtualTableKey<T extends object = RowRecord> = Extract<keyof T, string>;

export type VirtualTableDataColumn<T extends object = RowRecord> = {
  /** 列标题 */
  /** Column title */
  title: React.ReactNode;
  /** 列对齐方式 */
  /** Column alignment */
  align?: 'left' | 'center' | 'right';
  /** 自定义表头样式 */
  /** Custom header style */
  headerStyle?: React.CSSProperties;
  /** 列数据字段（必需）*/
  /** Data index for the column (required) */
  dataIndex: VirtualTableKey<T>;
  /** 列宽度 */
  /** Width of the column */
  width?: number | string;
  /** 自定义单元格渲染函数 */
  /** Custom cell render function */
  render?: (
    value: any,
    record: T,
    index: number,
    expanded: string[],
    layer: number
  ) => React.ReactNode;
  /** 自定义单元格样式 */
  /** Custom cell style */
  style?: React.CSSProperties;
  /** 单元格点击事件 */
  /** Cell click handler */
  onCellClick?: (record: T, index: number, expanded: string[], layer: number) => void;
  /** 是否可见 */
  /** Whether the column is visible */
  visible?: boolean;
  /** 子列 */
  /** Child columns */
  children?: never;
};

export type VirtualTableGroupColumn<T extends object = RowRecord> = {
  /** 列标题 */
  /** Column title */
  title: React.ReactNode;
  /** 列对齐方式 */
  /** Column alignment */
  align?: 'left' | 'center' | 'right';
  /** 自定义表头样式 */
  /** Custom header style */
  headerStyle?: React.CSSProperties;
  /** 列数据字段（可选）*/
  /** Data index for the column (optional) */
  dataIndex?: VirtualTableKey<T>;
  /** 子列 */
  /** Child columns */
  children: VirtualTableColumn<T>[];
  /** 列宽度 */
  /** Width of the column */
  width?: never;
  /** 自定义单元格渲染函数 */
  /** Custom cell render function */
  render?: never;
  /** 自定义单元格样式 */
  /** Custom cell style */
  style?: never;
  /** 单元格点击事件 */
  /** Cell click handler */
  onCellClick?: never;
  /** 是否可见（整组隐藏；隐藏父列时不会渲染其子列） */
  /** Whether the column group is visible */
  visible?: boolean;
};

export type VirtualTableColumn<T extends object = RowRecord> =
  | VirtualTableDataColumn<T>
  | VirtualTableGroupColumn<T>;

// 类型守卫函数
export function isGroupColumn<T extends object = RowRecord>(
  column: VirtualTableColumn<T>
): column is VirtualTableGroupColumn<T> {
  return 'children' in column && Array.isArray(column.children);
}

export function isDataColumn<T extends object = RowRecord>(
  column: VirtualTableColumn<T>
): column is VirtualTableDataColumn<T> {
  return !('children' in column) || column.children === undefined;
}
