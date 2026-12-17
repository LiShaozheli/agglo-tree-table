import React, { useState, useEffect, useRef, useImperativeHandle, useMemo, forwardRef, memo } from 'react';
import ResizeObserver from 'rc-resize-observer';
import { CaretRightOutlined, PlusSquareOutlined, MinusSquareOutlined } from '@ant-design/icons';
import type { TableTheme } from './themes';
import type { ReactNode } from 'react';
import type { NoInferRow, RowRecord, VirtualTableColumn, VirtualTableKey } from './types';
import TableList from './tableList';
import TableHeader from './tableHeader';
import { predefinedThemes } from './themes';
import './index.css';

export type { VirtualTableColumn };

/**
 * Configuration for expandable rows
 * 可展开行配置
 */
export interface ExpandableProps<T extends object = RowRecord> {
  /** Default expanded row keys */
  /** 默认展开的行键 */
  defaultExpandedRowKeys?: string[];
  /** Children column name in data */
  /** 数据中子项列的名称 */
  childrenColumnName?: string;
  /** Data index for expand column */
  /** 展开列的数据索引 */
  expandDataIndex?: string;
  /** Whether to expand row by clicking anywhere */
  /** 是否通过点击任意位置展开行 */
  expandRowByClick?: boolean;
  /** Indent size for each level */
  /** 每级的缩进大小 */
  indentSize?: number;
  /** Width of expand column */
  /** 展开列的宽度 */
  expandColumnWidth?: number;
  /** Title of expand column */
  /** 展开列的标题 */
  expandColumnTitle?: ReactNode;
  /** Custom expand icon renderer */
  /** 自定义展开图标渲染器 */
  expandIcon?: (isExpend: boolean, value: ReactNode, record: T) => ReactNode;
  /** Whether to show expand all/collapse all buttons */
  /** 是否显示全部展开/收起按钮 */
  showExpandAll?: boolean;
  /** Callback when expand all is triggered */
  /** 全部展开时的回调函数 */
  onExpandAll?: () => void;
  /** Callback when collapse all is triggered */
  /** 全部收起时的回调函数 */
  onCollapseAll?: () => void;
}

/**
 * Props for the VirtualTable component
 * VirtualTable 组件的 Props
 */
export interface VirtualTableProps<T extends object = RowRecord> {
  /** Unique row key */
  /** 唯一行键 */
  rowKey: VirtualTableKey<NoInferRow<T>>;
  /** Table columns configuration */
  /** 表格列配置 */
  columns?: VirtualTableColumn<NoInferRow<T>>[];
  /** Table data source */
  /** 表格数据源 */
  dataSource?: T[];
  /** Height of each row */
  /** 每行的高度 */
  rowHeight?: number;
  /** Height of header row */
  /** 表头行的高度 */
  headerRowHeight?: number;
  /** Height of the table container */
  /** 表格容器的高度 */
  height?: number | string;
  /** Row event handler */
  /** 行事件处理器 */
  onRow?: (record: NoInferRow<T>, index: number) => Record<string, any>;
  /** Loading state */
  /** 加载状态 */
  loading?: boolean;
  /** Expandable configuration */
  /** 可展开配置 */
  expandable?: ExpandableProps<NoInferRow<T>>;
  /** Table theme */
  /** 表格主题 */
  theme?: 'default' | 'antd' | 'agGrid' | 'light' | 'dark' | TableTheme;
  /** Whether column resizing is enabled */
  /** 是否启用列宽调整功能 */
  resizable?: boolean;
  /** Whether to enable sticky header */
  /** 是否启用粘性表头 */
  sticky?: boolean;
}

// 添加VirtualTable的公开方法接口
export interface VirtualTableHandles {
  /** Expand all rows */
  /** 展开所有行 */
  expandAll: () => void;
  /** Collapse all rows */
  /** 收起所有行 */
  collapseAll: () => void;
}

const parseWidthValue = (width?: number | string): number | undefined => {
  if (typeof width === 'number') return Number.isFinite(width) ? width : undefined;
  if (typeof width === 'string') {
    const match = width.trim().match(/^(-?\d+(?:\.\d+)?)(?:px)?$/i);
    if (match) {
      const parsed = parseFloat(match[1]);
      return Number.isFinite(parsed) ? parsed : undefined;
    }
  }
  return undefined;
};

const getMaxColumnDepth = (columns: VirtualTableColumn[]): number =>
  columns.reduce((max, column) => {
    if ('children' in column && Array.isArray(column.children) && column.children.length > 0) {
      return Math.max(max, 1 + getMaxColumnDepth(column.children));
    }
    return max;
  }, 0);

const countLeafColumns = (columns: VirtualTableColumn[]): number =>
  columns.reduce((count, column) => {
    if ('children' in column && Array.isArray(column.children) && column.children.length > 0) {
      return count + countLeafColumns(column.children);
    }
    return count + 1;
  }, 0);

/**
 * A virtualized table component for efficiently rendering large datasets.
 * 一个用于高效渲染大型数据集的虚拟化表格组件。
 * 
 * This component uses virtualization to render only visible rows, improving performance
 * with large datasets. It also supports expandable rows and sticky headers.
 * 该组件使用虚拟化技术仅渲染可见行，从而提高大型数据集的性能。它还支持可展开行和粘性表头。
 * 
 * @example
 * ```tsx
 * <VirtualTable
 *   columns={columns}
 *   dataSource={data}
 *   rowKey="id"
 * />
 * ```
 * @template T Row record type
 */
const VirtualTableInner = forwardRef<VirtualTableHandles, VirtualTableProps<any>>((props, ref) => {
  const {
    rowKey,
    columns = [],
    dataSource = [],
    rowHeight = 40,
    headerRowHeight = 40,
    height,
    onRow,
    loading = false,
    expandable: {
      indentSize = 15,
      expandRowByClick = false,
      defaultExpandedRowKeys,
      expandDataIndex = 'expand',
      childrenColumnName = 'children',
      expandIcon,
      expandColumnWidth = 150,
      expandColumnTitle,
      showExpandAll = false,
      onExpandAll,
      onCollapseAll,
    } = {},
    theme = 'light', // 默认使用明亮模式
    resizable = true, // 默认启用列宽调整功能
    sticky
  } = props;

  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>(() => (defaultExpandedRowKeys || []).map(String));
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [tableWidth, setTableWidth] = useState(0);
  const [measuredHeight, setMeasuredHeight] = useState(0);

  const tableRef = useRef<HTMLDivElement>(null);
  const isBoundedHeight = height !== undefined && height !== null && height !== '' && height !== 'auto';
  const fallbackHeight =
    typeof height === 'number'
      ? height
      : typeof height === 'string' && /^\s*[\d.]+px\s*$/i.test(height)
        ? parseFloat(height)
        : 0;

  useEffect(() => {
    setMeasuredHeight(0);
  }, [height]);

  // 处理列宽变化：只记录覆盖值，列定义和展开状态变化时不丢失用户拖拽结果
  const handleColumnWidthChange = (dataIndex: string, newWidth: number) => {
    setColumnWidths(previous => ({ ...previous, [dataIndex]: newWidth }));
  };

  // 处理主题配置
  const tableTheme: TableTheme = typeof theme === 'string' ? predefinedThemes[theme] : { ...predefinedThemes.default, ...theme };

  const isOrNotExpend = (key: string, expendArray: string[]) => {
    if (expendArray.includes(key)) {
      const newExpendArray = expendArray.filter(item => item !== key);
      setExpandedRowKeys(newExpendArray);
      return;
    }
    const newExpendArray = [...expendArray];
    newExpendArray.push(key);
    setExpandedRowKeys(newExpendArray);
  };

  // 通用函数：递归获取所有可展开的行键值
  const getAllRowKeys = (data: Record<string, any>[], keys: string[] = []): string[] => {
    data.forEach(item => {
      const children = item[childrenColumnName as keyof typeof item];
      if (children && Array.isArray(children) && children.length > 0) {
        if (item[rowKey] !== undefined && item[rowKey] !== null) keys.push(String(item[rowKey]));
        getAllRowKeys(children, keys);
      }
    });
    return keys;
  };

  // 使用 useMemo 缓存所有可展开行的键值，仅在 dataSource 变化时重新计算
  const allRowKeys = useMemo(() => {
    return getAllRowKeys(dataSource);
  }, [dataSource, childrenColumnName, rowKey]);

  // 数据变化后，未出现在当前树中的旧 key 不再参与展开判断
  const activeExpandedRowKeys = useMemo(
    () => expandedRowKeys.filter(key => allRowKeys.includes(String(key))),
    [expandedRowKeys, allRowKeys]
  );
  const hasExpandedRows = activeExpandedRowKeys.length > 0;
  const showExpandColumn =
    allRowKeys.length > 0 ||
    expandRowByClick ||
    showExpandAll ||
    expandColumnTitle !== undefined ||
    expandIcon !== undefined;

  // 全部展开
  const expandAll = () => {
    setExpandedRowKeys(allRowKeys);
    // 调用外部传入的回调函数
    onExpandAll?.();
  };

  // 全部收起
  const collapseAll = () => {
    setExpandedRowKeys([]);
    // 调用外部传入的回调函数
    onCollapseAll?.();
  };

  // 使用useImperativeHandle暴露方法给父组件调用
  useImperativeHandle(ref, () => ({
    expandAll,
    collapseAll,
  }));

  const expandColum: VirtualTableColumn = useMemo(() => ({
    width: expandColumnWidth,
    title: (
      <>
        <div style={{ flex: 1 }}></div>
        <div style={{ flex: 1, textAlign: 'center' }}>{expandColumnTitle}</div>
        <div style={{ flex: 1, textAlign: 'right' }}>
          {showExpandAll && !hasExpandedRows && <PlusSquareOutlined
            style={{
              color: tableTheme.primaryColor || '#1890ff',
              fontSize: '16px',
              cursor: 'pointer',
            }}
            onClick={expandAll}
          />}
          {showExpandAll && hasExpandedRows && <MinusSquareOutlined
            style={{
              color: tableTheme.primaryColor || '#1890ff',
              fontSize: '16px',
              cursor: 'pointer',
            }}
            onClick={collapseAll}
          />}
        </div>
      </>
    ),
    dataIndex: expandDataIndex,
    headerStyle: {
      display: 'flex',
      alignItems: 'center',
      width: '100%'
    },
    style: { cursor: 'pointer' },
    align: 'left',
    visible: showExpandColumn,
    onCellClick: (record: Record<string, any>, index: number, expanded: string[]) => isOrNotExpend(String(record[rowKey]), expanded),
    render: (value: any, record: Record<string, any>, index: number, expanded: string[], Layer: number) => {
      const isExpend = expanded.includes(String(record[rowKey]));
      const getChiild = (data: Record<string, any>) => {
        const children = data[childrenColumnName];
        if (!Array.isArray(children) || children.length === 0) return null;
        if (expandIcon) return expandIcon(isExpend, data[expandDataIndex], data);

        return (
          <>
            <CaretRightOutlined
              style={{
                transform: isExpend ? 'rotate(90deg)' : 'rotate(0deg)',
                transition: 'transform 0.3s cubic-bezier(0.645, 0.045, 0.355, 1)',
                verticalAlign: 'middle',
                transformOrigin: 'center center',
                marginRight: '8px',
                marginLeft: `${Layer * indentSize}px`,
              }}
            />
            {`${data[expandDataIndex] ?? ''}(${data.length || children.length || 0})`}
          </>
        );
      };
      return getChiild(record);
    },
  }), [
    expandColumnWidth,
    hasExpandedRows,
    showExpandAll,
    expandColumnTitle,
    expandDataIndex,
    tableTheme.primaryColor,
    indentSize,
    expandIcon,
    rowKey,
    childrenColumnName,
    showExpandColumn,
    allRowKeys,
    onExpandAll,
    onCollapseAll,
  ]);

  // 修改 getColumns 函数，支持列的 visible 属性
  const getColumns = (cols: VirtualTableColumn[]): VirtualTableColumn[] => {
    const filterVisibleColumns = (columns: VirtualTableColumn[]): VirtualTableColumn[] => {
      return columns
        .map(column => {
          if ('visible' in column && column.visible === false) return null;

          // 检查是否有children属性
          const hasChildren = 'children' in column && column.children && column.children.length > 0;

          // 如果有子列，递归处理
          if (hasChildren) {
            const filteredChildren = filterVisibleColumns(column.children);
            // 如果子列中有可见的，则保留该列并使用过滤后的子列
            const hasVisibleChildren = filteredChildren.some(child => {
              // 检查child是否有visible属性
              return !('visible' in child) || child.visible !== false;
            });

            // 只有当子列中有可见列时才保留该列
            if (hasVisibleChildren) {
              return {
                ...column,
                children: filteredChildren.filter(child =>
                  !('visible' in child) || child.visible !== false
                )
              };
            } else {
              // 否则过滤掉该列
              return null;
            }
          }

          return column;
        })
        .filter((column): column is VirtualTableColumn => column !== null); // 过滤掉null值并确保类型安全
    };

    return filterVisibleColumns(cols);
  };

  /**
   * 处理列结构，保持原始嵌套结构并直接设置列宽到列属性中
   * @param columns 原始列数组
   * @returns 处理后的列数组，保持原始结构
   */
  const processColumnsWithWidth = (columns: VirtualTableColumn[]): VirtualTableColumn[] => {
    // 计算所有已设置宽度的列的总宽度
    let totalWidth = 0;
    // 未设置宽度的叶子列数量（按列实例计数，避免重复 dataIndex 少算）
    let flexibleCount = 0;
    // 含百分比/auto 等无法换算为像素的宽度时，不做整体等比缩放
    let hasUnscalableWidth = false;
    // 边框宽度估算（假设每个列之间有1px边框）
    const borderWidth = Math.max(0, countLeafColumns(columns) - 1);

    // 遍历所有列，计算总宽度和找出未设置宽度的列
    const calculateWidth = (cols: VirtualTableColumn[]): VirtualTableColumn[] => {
      return cols.map(column => {
        // 检查是否有children属性
        const hasChildren = 'children' in column && column.children && column.children.length > 0;

        if (hasChildren) {
          // 递归处理子列
          return {
            ...column,
            children: calculateWidth(column.children)
          } as VirtualTableColumn;
        } else {
          // 处理叶子节点列
          // 检查是否有width属性
          const hasWidth = 'width' in column && column.width !== undefined;

          if (hasWidth) {
            const numericWidth = parseWidthValue(column.width);
            if (numericWidth !== undefined) {
              totalWidth += numericWidth;
            } else {
              hasUnscalableWidth = true;
            }
          } else {
            flexibleCount += 1;
          }
          return column;
        }
      });
    };

    calculateWidth(columns);

    let extraWidthPerCol = 0;

    // 如果总宽度小于表格宽度且存在未设置宽度的列，则平均分配剩余空间
    if (tableWidth > 0 && totalWidth < (tableWidth - borderWidth) && flexibleCount > 0) {
      extraWidthPerCol = Math.floor(((tableWidth - borderWidth) - totalWidth) / flexibleCount);
    }

    // 如果所有列都设置了宽度但总宽度小于表格宽度，则需要按比例调整
    let proportion = 1;
    if (tableWidth > 0 && !hasUnscalableWidth && totalWidth < (tableWidth - borderWidth) && flexibleCount === 0 && totalWidth > 0) {
      proportion = (tableWidth - borderWidth) / totalWidth;
    }

    // 如果有未设置宽度的列，同时总宽度（包括分配给未设置宽度列的宽度）仍小于表格宽度，
    // 则所有列都需要按比例调整
    const totalWidthWithExtra = totalWidth + extraWidthPerCol * flexibleCount;
    if (tableWidth > 0 && !hasUnscalableWidth && flexibleCount > 0 && totalWidthWithExtra < (tableWidth - borderWidth) && totalWidthWithExtra > 0) {
      proportion = (tableWidth - borderWidth) / totalWidthWithExtra;
    }

    // 创建新的列结构并设置宽度
    const assignWidth = (cols: VirtualTableColumn[]): VirtualTableColumn[] => {
      return cols.map(column => {
        // 检查是否有children属性
        const hasChildren = 'children' in column && column.children && column.children.length > 0;

        if (hasChildren) {
          // 递归处理子列
          return {
            ...column,
            children: assignWidth(column.children)
          } as VirtualTableColumn;
        } else {
          // 处理叶子节点列
          // 检查是否有width属性
          const hasWidth = 'width' in column && column.width !== undefined;
          let finalWidth: number | string | undefined = hasWidth ? column.width : undefined;
          const numericWidth = parseWidthValue(column.width);

          // 如果该列未设置宽度
          if (!hasWidth) {
            // 如果总宽度已经超过表格宽度，或者无法分配额外宽度，则设置默认宽度100px
            if (tableWidth <= 0 || totalWidth >= (tableWidth - borderWidth) || extraWidthPerCol <= 0) {
              finalWidth = 100;
            } else {
              // 平均分配额外宽度给未设置宽度的列
              finalWidth = extraWidthPerCol;
            }
          }
          // 如果该列已设置宽度且需要按比例调整
          else if (hasWidth && proportion !== 1 && numericWidth !== undefined) {
            // 仅对可换算为数值的宽度（number / px 字符串）按比例调整
            finalWidth = Math.floor(numericWidth * proportion);
          }

          // 如果该列未设置宽度且需要按比例调整（在分配了默认宽度或额外宽度后）
          if (!hasWidth && proportion !== 1) {
            finalWidth = Math.floor((typeof finalWidth === 'number' ? finalWidth : 100) * proportion);
          }

          return {
            ...column,
            width: finalWidth
          } as VirtualTableColumn;
        }
      });
    };

    return assignWidth(columns);
  };

  const applyWidthOverrides = (
    cols: VirtualTableColumn[],
    widths: Record<string, number>
  ): VirtualTableColumn[] =>
    cols.map(column => {
      if ('children' in column && Array.isArray(column.children)) {
        return {
          ...column,
          children: applyWidthOverrides(column.children, widths),
        } as VirtualTableColumn;
      }
      const dataIndex = 'dataIndex' in column ? column.dataIndex : undefined;
      const overriddenWidth = dataIndex ? widths[dataIndex] : undefined;
      if (typeof overriddenWidth === 'number') {
        return { ...column, width: overriddenWidth } as VirtualTableColumn;
      }
      return column;
    });

  const visibleColumns = useMemo(() => {
    const filteredColumns = getColumns([expandColum, ...columns]);
    const sizedColumns = processColumnsWithWidth(filteredColumns);
    return applyWidthOverrides(sizedColumns, columnWidths);
  }, [columns, expandColum, tableWidth, columnWidths]);

  const headerHeight = (getMaxColumnDepth(visibleColumns) + 1) * headerRowHeight;
  const availableHeight = isBoundedHeight ? measuredHeight || fallbackHeight : 0;
  const listHeight = availableHeight > 0 ? Math.max(1, availableHeight - headerHeight) : undefined;

  return (
    <ResizeObserver
      onResize={resize => {
        setTableWidth(resize.width);
        if (isBoundedHeight && resize.height > 0) {
          setMeasuredHeight(resize.height);
        }
      }}
    >
      <div
        className="virtual-table-container"
        ref={tableRef}
        style={{
          height,
        }}
      >
        <div className="virtual-table-min-width" role="table">
          <TableHeader
            columns={visibleColumns}
            headerRowHeight={headerRowHeight}
            containerRef={tableRef} // 传递容器引用
            theme={tableTheme}
            onColumnWidthChange={handleColumnWidthChange}
            resizable={resizable}
            sticky={isBoundedHeight ? false : sticky} // 固定高度时列表内部滚动，表头位于视口上方保持可见
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 1,
              minWidth: '100%',
            }}
          />
          {loading ? (
            <div className="virtual-table-loading">Loading...</div>
          ) : (
            <TableList
              rowKey={rowKey}
              dataSource={dataSource}
              columns={visibleColumns}
              expandedRowKeys={activeExpandedRowKeys}
              height={listHeight}
              itemHeight={rowHeight}
              expandRowByClick={expandRowByClick}
              onToggleExpand={isOrNotExpend}
              rowHeight={rowHeight}
              childrenColumnName={childrenColumnName}
              expandDataIndex={expandDataIndex}
              onRow={onRow}
              theme={tableTheme}
            />
          )}
        </div>
      </div>
    </ResizeObserver>
  );
});

const VirtualTable = VirtualTableInner as unknown as <T extends object = RowRecord>(
  props: VirtualTableProps<T> & React.RefAttributes<VirtualTableHandles>
) => React.ReactElement;

const MemoVirtualTable = memo(VirtualTable);

export default MemoVirtualTable as unknown as typeof VirtualTable;
