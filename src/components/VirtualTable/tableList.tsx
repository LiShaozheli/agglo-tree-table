import React, { memo, useMemo } from 'react';
import List from 'rc-virtual-list';
import { predefinedThemes, type TableTheme } from './themes';
import type { VirtualTableColumn } from './types';
import './index.css';

/**
 * Props for the TableList component
 * TableList 组件的 Props
 */
interface TableListProps {
  /** Unique row key */
  /** 唯一行键 */
  rowKey: string;
  /** Table data source */
  /** 表格数据源 */
  dataSource: Array<Record<string, any>>;
  /** Table columns */
  /** 表格列 */
  columns: VirtualTableColumn[];
  /** Expanded row keys */
  /** 展开的行键 */
  expandedRowKeys: string[];
  /** Optional viewport height for rc-virtual-list; omitted renders all rows */
  /** 列表视口高度；不传时不做虚拟化，渲染全部行 */
  height?: number;
  /** Fixed row height used by virtual list */
  /** 虚拟列表的固定行高 */
  itemHeight?: number;
  /** Whether clicking the whole row toggles expansion */
  /** 是否点击整行切换展开 */
  expandRowByClick?: boolean;
  /** Toggle callback for expanded row keys */
  /** 切换展开行键的回调 */
  onToggleExpand?: (key: string, expanded: string[]) => void;
  /** Children column name */
  /** 子项列名称 */
  childrenColumnName?: string;
  /** Data index used by the built-in expand column */
  /** 内置展开列的 dataIndex */
  expandDataIndex?: string;
  /** Height of each row */
  /** 每行的高度 */
  rowHeight?: number;
  /** Row event handler */
  /** 行事件处理器 */
  onRow?: (record: any, index: any) => Record<string, any>;
  /** Table theme */
  /** 表格主题 */
  theme?: TableTheme;
}

/**
 * Flatten nested columns into a single array
 * 将嵌套列展平为单个数组
 */
const flattenColumns = (columns: VirtualTableColumn[]): VirtualTableColumn[] => {
  const result: VirtualTableColumn[] = [];

  const traverse = (cols: VirtualTableColumn[]) => {
    cols.forEach(column => {
      if (column.children && column.children.length > 0) {
        traverse(column.children);
      } else {
        result.push(column);
      }
    });
  };

  traverse(columns);
  return result;
};

/**
 * A virtualized list component for rendering table rows.
 * 用于渲染表格行的虚拟化列表组件。
 * 
 * This component is used internally by VirtualTable to render rows with virtualization.
 * 该组件由 VirtualTable 内部使用，用于虚拟化渲染行。
 */
const TableList = (props: TableListProps) => {
  const {
    rowKey,
    dataSource,
    columns,
    expandedRowKeys,
    height,
    itemHeight,
    expandRowByClick = false,
    onToggleExpand,
    rowHeight,
    childrenColumnName,
    expandDataIndex,
    onRow,
    theme = predefinedThemes.light, // 默认使用明亮模式
  } = props;

  // 获取行边框样式
  const getRowBorderStyle = () => {
    if (!theme.showRowBorders) return 'none';

    if (theme.rowBorderStyle) {
      return theme.rowBorderStyle;
    }

    const color = theme.rowBorderColor || theme.borderColor || '#ccc';
    return `1px solid ${color}`;
  };

  // 获取列边框样式
  const getColumnBorderStyle = () => {
    if (!theme.showColumnBorders) return 'none';

    if (theme.columnBorderStyle) {
      return theme.columnBorderStyle;
    }

    const color = theme.borderColor || '#ccc';
    return `1px solid ${color}`;
  };


  const getNewDataSource = (data: Record<string, any>[], Layer: number = 0) => {
    const newDataSource = data.reduce((acc: Record<string, any>[], item: Record<string, any>) => {
      const newItem = { ...item, _layer: Layer };
      acc.push(newItem);
      const isExpanded = expandedRowKeys.includes(String(item[rowKey]));
      // 如果有子项，则递归处理
      const children = item[childrenColumnName as keyof typeof item];
      if (isExpanded && children && Array.isArray(children) && children.length > 0) {
        const childItems = getNewDataSource(children, Layer + 1);
        acc.push(...childItems);
      }

      return acc;
    }, []);
    return newDataSource;
  };

  // 获取新的数据源，添加层级信息
  const newDataSource = useMemo(() => getNewDataSource(dataSource), [dataSource, rowKey, expandedRowKeys, childrenColumnName]);

  // 展平列结构以用于渲染行
  const flattenedColumns = useMemo(() => flattenColumns(columns), [columns]);

  const renderRow = (
    dataItem: Record<string, any>,
    columns: VirtualTableColumn[],
    index: number,
    expanded: string[]
  ): React.ReactNode => {
    const children = dataItem[childrenColumnName as keyof typeof dataItem];
    const hasChildren = Array.isArray(children) && children.length > 0;
    const userRowProps = onRow ? onRow(dataItem, index) : {};
    const { onClick: userOnClick, ...restRowProps } = userRowProps || {};
    const rowIsExpanded = expanded.includes(String(dataItem[rowKey]));

    return (
      <div
        key={dataItem[rowKey]}
        className="agglo-tree-table-row"
        role="row"
        tabIndex={expandRowByClick && hasChildren ? 0 : undefined}
        onKeyDown={
          expandRowByClick && hasChildren
            ? (event: React.KeyboardEvent<HTMLDivElement>) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onToggleExpand?.(String(dataItem[rowKey]), expanded);
                }
              }
            : undefined
        }
        style={{
          backgroundColor: index % 2 === 0
            ? theme.bodyBgColor || '#ffffff'
            : theme.alternatingRowBgColor || '#f5f5f5',
          height: rowHeight,
          color: theme.bodyTextColor,
          fontSize: theme.fontSize,
          borderBottom: getRowBorderStyle(),
          ['--agglo-row-hover-bg' as any]: theme.rowHoverBgColor || '#f5f5f5',
        } as React.CSSProperties}
        {...restRowProps}
        onClick={(event: React.MouseEvent<HTMLDivElement>) => {
          if (expandRowByClick && hasChildren) {
            const target = event.target as Element | null;
            if (!target?.closest?.('button, a, input, select, textarea, [data-agglo-no-row-expand]')) {
              onToggleExpand?.(String(dataItem[rowKey]), expanded);
            }
          }
          userOnClick?.(event);
        }}
      >
        {columns.map((column, colIndex) => (
          (() => {
            const isExpandCell = expandDataIndex !== undefined && column.dataIndex === expandDataIndex;
            const expandableCell = isExpandCell && hasChildren;
            const interactive = Boolean(column.onCellClick) || expandableCell;
            const handleCellAction = () => column.onCellClick?.(dataItem, index, expanded, dataItem._layer);
            return (
              <div
                key={`${dataItem[rowKey]}-${column.dataIndex}`}
                className="agglo-tree-table-cell"
                data-dataindex={column.dataIndex}
                role={expandableCell ? 'button' : 'cell'}
                tabIndex={interactive ? 0 : undefined}
                aria-expanded={expandableCell ? rowIsExpanded : undefined}
                aria-label={expandableCell ? (rowIsExpanded ? '收起当前行' : '展开当前行') : undefined}
                style={{
                  width: column.width,
                  // 只为非最后一列添加右边框
                  borderRight: colIndex < columns.length - 1 ? getColumnBorderStyle() : 'none',
                }}
                onClick={
                  column.onCellClick
                    ? (event: React.MouseEvent<HTMLDivElement>) => {
                        event.stopPropagation();
                        handleCellAction();
                      }
                    : undefined
                }
                onKeyDown={
                  interactive
                    ? (event: React.KeyboardEvent<HTMLDivElement>) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          event.stopPropagation();
                          handleCellAction();
                        }
                      }
                    : undefined
                }
              >
            <div className={`agglo-tree-table-cell-inner ${
              column.align === 'right' ? 'agglo-tree-table-cell-inner-right' : 
                column.align === 'left' ? 'agglo-tree-table-cell-inner-left' : 
                  'agglo-tree-table-cell-inner-center'
            }`}
            style={{
              ...(column.style || {}), // 将用户自定义样式移到内层
            }}>
              {column.render && column.dataIndex
                ? column.render(dataItem[column.dataIndex], dataItem, index, expanded, dataItem._layer)
                : column.dataIndex ? dataItem[column.dataIndex] : ''}

            </div>
              </div>
            );
          })()
        ))}
      </div>
    );
  };

  return (
    <>
      <style>{`
        .agglo-tree-table-row {
          transition: background-color 0.3s cubic-bezier(0.645, 0.045, 0.355, 1);
        }
        .agglo-tree-table-row:hover {
          background-color: var(--agglo-row-hover-bg, #f5f5f5) !important;
        }
      `}</style>
      {dataSource?.length > 0 ? (
        <List
          data={newDataSource}
          height={height ?? 0}
          itemHeight={itemHeight ?? rowHeight}
          itemKey={rowKey}
          className="virtual-list-container"
        >
          {(item, index) => renderRow(item, flattenedColumns, index, expandedRowKeys)}
        </List>
      ) : (
        <div
          className="agglo-tree-table-empty"
          style={{
            color: theme.bodyTextColor,
          }}
        >
          No data available
          无可用数据
        </div>
      )}
    </>
  );
};

export default memo(TableList);
