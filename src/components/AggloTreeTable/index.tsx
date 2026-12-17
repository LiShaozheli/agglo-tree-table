import React, { useState, useEffect, useRef, useMemo } from 'react';
import VirtualTable, { type VirtualTableProps, type VirtualTableHandles } from '../VirtualTable';
import { buildAggregatedTree, type AggregateKeysConfig, type TreeSort } from '../../utils/treeClass';
import ColumnManager from './columnManager';
import GroupManager from './groupManager';
import { predefinedThemes, type TableTheme } from '../VirtualTable/themes';
import type { NoInferRow, RowRecord, VirtualTableColumn } from '../VirtualTable/types';

/**
 * Configuration for data aggregation
 * 数据聚合配置
 */
export type AggregateKeysType<T extends object = Record<string, any>> = AggregateKeysConfig<T>;

/**
 * Props for the AggloTreeTable component
 * AggloTreeTable 组件的 Props
 */
export interface AggloTreeTableProps<T extends object = RowRecord>
  extends Omit<VirtualTableProps<T>, 'columns' | 'dataSource'> {
  /** Keys to group by, in hierarchical order */
  /** 用于分组的键，按层级顺序排列 */
  groupKeys?: Array<Extract<keyof NoInferRow<T>, string>>;
  /** Table columns configuration */
  /** 表格列配置 */
  columns?: VirtualTableColumn<NoInferRow<T>>[];
  /** Table data source */
  /** 表格数据源 */
  dataSource?: T[];
  /** Configuration for data aggregation */
  /** 数据聚合配置 */
  AggregateKeys?: AggregateKeysType<NoInferRow<T>>;
  /** Whether the table container is resizable */
  /** 表格容器是否可调整大小 */
  resizable?: boolean;
  /** Sort function for tree nodes */
  /** 树节点排序函数 */
  sort?: TreeSort<NoInferRow<T>>;
  /** Whether to show column management component */
  /** 是否显示列管理组件 */
  showColumnManagement?: boolean;
  /** Position of the column management component */
  /** 列管理组件的位置 */
  columnManagerPosition?: 'left' | 'right';
  /** Whether to show group management component */
  /** 是否显示分组管理组件 */
  showGroupManagement?: boolean;
  /** Position of the group management component */
  /** 分组管理组件的位置 */
  groupManagerPosition?: 'top' | 'bottom';
  /** Whether to use high precision calculation for aggregation */
  /** 是否使用高精度计算进行聚合 */
  useHighPrecision?: boolean;
  /** Width of the table container */
  /** 表格容器的宽度 */
  width?: number | string;
  /** Height of the table container */
  /** 表格容器的高度 */
  height?: number | string;
}

// 添加AggloTreeTable的公开方法接口
export interface AggloTreeTableHandles {
  /** Expand all rows */
  /** 展开所有行 */
  expandAll: () => void;
  /** Collapse all rows */
  /** 收起所有行 */
  collapseAll: () => void;
}

const sameStringArray = (a?: readonly string[], b?: readonly string[]): boolean => {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
};

const sameAggregateKeys = (a?: AggregateKeysType<any>, b?: AggregateKeysType<any>): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    sameStringArray(a.addkeys, b.addkeys) &&
    sameStringArray(a.addBNkeys, b.addBNkeys) &&
    sameStringArray(a.equalKeys, b.equalKeys)
  );
};

/**
 * A React tree table component with aggregation capabilities for financial data.
 * 一个支持金融数据聚合功能的 React 树形表格组件。
 * 
 * This component extends VirtualTable to provide tree-like data grouping and aggregation features.
 * 该组件扩展了 VirtualTable，提供了树形数据分组和聚合功能。
 * It's particularly useful for financial applications where data needs to be grouped and summarized
 * across multiple dimensions.
 * 它特别适用于需要在多个维度上对数据进行分组和汇总的金融应用。
 * 
 * @example
 * ```tsx
 * <AggloTreeTable
 *   columns={columns}
 *   dataSource={data}
 *   groupKeys={['category', 'subcategory']}
 *   rowKey="id"
 *   AggregateKeys={{
 *     equalKeys: ['currency'],
 *     addBNkeys: ['amount', 'balance']
 *   }}
 * />
 * ```
 */
const AggloTreeTableInner = React.forwardRef<AggloTreeTableHandles, AggloTreeTableProps<any>>((props, ref) => {
  const {
    groupKeys,
    columns,
    dataSource = [],
    rowKey,
    AggregateKeys,
    sort,
    showColumnManagement = false,
    showGroupManagement = false,
    columnManagerPosition = 'right',
    groupManagerPosition = 'top',
    useHighPrecision = false,
    width = '100%',
    theme,
    ...restProps
  } = props;

  const expandable = props.expandable;

  const expandDataIndex = expandable?.expandDataIndex ?? 'expand';
  const childrenColumnName = expandable?.childrenColumnName ?? 'children';
  const keyField = String(rowKey || 'id');

  const [processedColumns, setProcessedColumns] = useState<VirtualTableColumn<any>[]>(columns || []);
  const [currentGroupKeys, setCurrentGroupKeys] = useState<string[]>(groupKeys || []);
  const [currentAggregateKeys, setCurrentAggregateKeys] = useState<AggregateKeysType<any> | undefined>(AggregateKeys);
  const virtualTableRef = useRef<VirtualTableHandles>(null);
  const previousColumnsRef = useRef<VirtualTableColumn<any>[] | undefined>(columns);
  const previousGroupKeysRef = useRef<string[] | undefined>(groupKeys);
  const previousAggregateKeysRef = useRef<AggregateKeysType | undefined>(AggregateKeys);

  // 同步外部 columns；内容引用未变化时不覆盖 ColumnManager 的本地调整
  useEffect(() => {
    const previous = previousColumnsRef.current;
    const sameColumns =
      previous === columns ||
      (Array.isArray(previous) &&
        Array.isArray(columns) &&
        previous.length === columns.length &&
        previous.every((column, index) => column === columns[index]));
    if (!sameColumns) {
      setProcessedColumns(columns || []);
      previousColumnsRef.current = columns;
    }
  }, [columns]);

  // 当外部 groupKeys 内容变化时，更新内部状态；内联数组引用变化不触发重置
  useEffect(() => {
    const previous = previousGroupKeysRef.current;
    if (previous !== groupKeys) {
      if (!sameStringArray(previous, groupKeys)) {
        setCurrentGroupKeys(groupKeys || []);
      }
      previousGroupKeysRef.current = groupKeys;
    }
  }, [groupKeys]);

  // 当外部 AggregateKeys 内容变化时，更新内部状态；内联对象引用变化不触发重置
  useEffect(() => {
    const previous = previousAggregateKeysRef.current;
    if (previous !== AggregateKeys) {
      if (!sameAggregateKeys(previous, AggregateKeys)) {
        setCurrentAggregateKeys(AggregateKeys);
      }
      previousAggregateKeysRef.current = AggregateKeys;
    }
  }, [AggregateKeys]);

  // 派生数据直接由输入计算，避免 useEffect + setState 带来的空表闪烁与额外渲染
  const processedDataSource = useMemo(() => {
    if (!currentGroupKeys || currentGroupKeys.length < 1) return dataSource;
    return buildAggregatedTree<any>(
      dataSource,
      currentGroupKeys,
      keyField,
      expandDataIndex,
      currentAggregateKeys,
      sort,
      childrenColumnName
    );
  }, [dataSource, currentGroupKeys, keyField, expandDataIndex, currentAggregateKeys, sort, childrenColumnName]);

  // 使用useImperativeHandle暴露方法给父组件调用
  React.useImperativeHandle(ref, () => ({
    expandAll: () => virtualTableRef.current?.expandAll(),
    collapseAll: () => virtualTableRef.current?.collapseAll(),
  }));

  // 处理主题配置
  const tableTheme: TableTheme = typeof theme === 'string' ? predefinedThemes[theme] : { ...predefinedThemes.default, ...theme };

  return (
    <>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {showGroupManagement && groupManagerPosition === 'top' && (
          <GroupManager
            groupKeys={currentGroupKeys}
            aggregateKeys={currentAggregateKeys}
            onGroupKeysChange={setCurrentGroupKeys}
            onAggregateKeysChange={setCurrentAggregateKeys}
            theme={tableTheme}
            columns={columns}
            dataSource={dataSource}
            useHighPrecision={useHighPrecision}
          />
        )}
        <div style={{
          display: 'flex',
          width: width,
          overflowX: 'hidden', // 防止在 AggloTreeTable 级别出现横向滚动条
          overflowY: 'visible',
          flexDirection: columnManagerPosition === 'left' ? 'row' : 'row-reverse',
          maxHeight: 'max-content',
        }}>
          {showColumnManagement && columns && (
            <ColumnManager
              columns={processedColumns}
              onColumnChange={setProcessedColumns}
              theme={tableTheme}
              position={columnManagerPosition}
              height={props.height}
            />
          )}

          <VirtualTable<any>
            ref={virtualTableRef}
            {...restProps}
            columns={processedColumns}
            dataSource={processedDataSource}
            rowKey={keyField}
            theme={tableTheme}
            expandable={{
              expandRowByClick: currentGroupKeys?.length > 0,
              childrenColumnName,
              expandDataIndex,
              ...expandable,
            }}
          />
        </div>
      </div>
    </>
  );
});

const AggloTreeTable = AggloTreeTableInner as unknown as <T extends object = RowRecord>(
  props: AggloTreeTableProps<T> & React.RefAttributes<AggloTreeTableHandles>
) => React.ReactElement;

export default AggloTreeTable;
