import BN from 'bignumber.js';

/**
 * Type definition for tree data structure
 * 树形数据结构的类型定义
 */
export type DataTreeType<T extends object = Record<string, any>> = Partial<T> & {
  /** Expand data index */
  /** 展开数据索引 */
  expandDataIndex?: string | number;
  /** Children nodes */
  /** 子节点 */
  children?: DataTreeType<T>[];
  /** Count written by aggregation */
  length?: number;
  /** Internal group key marker */
  _rowKey_?: string;
  [key: string]: any;
};

/**
 * Aggregation configuration.
 * 聚合配置。
 */
export interface AggregateKeysConfig<T extends object = Record<string, any>> {
  /** Keys summed with JavaScript numbers. 使用普通数值求和的键 */
  addkeys?: Array<Extract<keyof T, string>>;
  /** Keys summed with BigNumber and returned as exact decimal strings. 使用 BigNumber 精确求和并返回十进制字符串的键 */
  addBNkeys?: Array<Extract<keyof T, string>>;
  /** Keys displayed only when all children have the same value. 仅当所有子项值相同时展示的键 */
  equalKeys?: Array<Extract<keyof T, string>>;
}

export type TreeSort<T extends object = Record<string, any>> = (
  a: T,
  b: T
) => number;

const GROUP_KEY_PREFIX = '__agglo_group__:';

function safeNumber(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function encodeGroupValue(value: unknown): string {
  if (value === undefined) return 'u';
  if (value === null) return 'n';
  if (typeof value === 'string') return `s${value.length}:${value}`;
  if (typeof value === 'number') return `d${String(value)}`;
  if (typeof value === 'boolean') return `b${String(value)}`;
  if (typeof value === 'bigint') return `i${value.toString()}`;
  try {
    return `o${JSON.stringify(value)}`;
  } catch {
    return `o${String(value)}`;
  }
}

function makeGroupRowKey(groupPath: unknown[]): string {
  // Type-tagged, length-prefixed encoding keeps keys distinct even when a group
  // value is undefined/null or contains separator characters.
  return `${GROUP_KEY_PREFIX}${groupPath.map(encodeGroupValue).join('|')}`;
}

function getChildren<T extends object>(node: DataTreeType<T>, childrenColumnName = 'children'): DataTreeType<T>[] {
  const children = node[childrenColumnName as string];
  return Array.isArray(children) ? (children as DataTreeType<T>[]) : [];
}

/**
 * Build a grouped tree from flat rows.
 *
 * The input rows are not mutated; leaf rows are shallow-copied. Grouping uses
 * a Map per level so complexity is O(n * groupKeys.length) instead of O(n²).
 * Group row keys are derived from the full group path, which is stable across
 * data reorderings and avoids collisions between nested groups.
 *
 * 从平面行数据构建分组树。不修改输入行；每层使用 Map 索引，分组复杂度为
 * O(n * groupKeys.length)；分组行 key 由完整分组路径生成，稳定且不会因
 * 数据顺序变化而改变。
 */
export function buildGroupedTree<T extends object = Record<string, any>>(
  dataSource: T[],
  keys: Array<Extract<keyof T, string>>,
  rowKey: string,
  expandDataIndex: string,
  childrenColumnName = 'children'
): DataTreeType<T>[] {
  if (!Array.isArray(dataSource) || dataSource.length === 0) return [];
  if (!Array.isArray(keys) || keys.length === 0) {
    return dataSource.map(row => ({ ...row }) as DataTreeType<T>);
  }

  const root: DataTreeType<T>[] = [];
  const childrenIndex = new WeakMap<DataTreeType<T>[], Map<unknown, DataTreeType<T>>>();

  const indexFor = (parent: DataTreeType<T>[]): Map<unknown, DataTreeType<T>> => {
    let index = childrenIndex.get(parent);
    if (!index) {
      index = new Map<unknown, DataTreeType<T>>();
      childrenIndex.set(parent, index);
    }
    return index;
  };

  const append = (
    parent: DataTreeType<T>[],
    row: T,
    pathKeys: Array<Extract<keyof T, string>>,
    groupPath: unknown[]
  ): void => {
    const [groupKey, ...restKeys] = pathKeys;
    const groupValue = (row as Record<string, any>)[groupKey];
    const index = indexFor(parent);
    let groupNode = index.get(groupValue);

    if (!groupNode) {
      const nextPath = [...groupPath, groupValue];
      groupNode = {
        [expandDataIndex]: groupValue,
        [childrenColumnName]: [],
        [rowKey]: makeGroupRowKey(nextPath),
        _rowKey_: String(groupKey),
      } as DataTreeType<T>;
      index.set(groupValue, groupNode);
      parent.push(groupNode);
    }

    if (restKeys.length > 0) {
      append(groupNode[childrenColumnName as string] as DataTreeType<T>[], row, restKeys, [...groupPath, groupValue]);
    } else {
      (groupNode[childrenColumnName as string] as DataTreeType<T>[]).push({ ...row } as DataTreeType<T>);
    }
  };

  dataSource.forEach(row => append(root, row, keys, []));
  return root;
}

/**
 * Aggregate and sort a tree without mutating the input nodes.
 * `addBNkeys` uses a BigNumber accumulator for the complete sum and returns
 * the exact decimal string; `addkeys` returns a JavaScript number.
 *
 * 对树做聚合与排序，不修改输入节点。`addBNkeys` 全程使用 BigNumber 累加，
 * 最终返回精确的十进制字符串；`addkeys` 返回 JavaScript number。
 */
export function aggregateTree<T extends object = Record<string, any>>(
  tree: DataTreeType<any>[],
  aggregateKeys: AggregateKeysConfig<T> = {},
  sort?: TreeSort<T>,
  childrenColumnName = 'children'
): DataTreeType<T>[] {
  if (!Array.isArray(tree)) return [];

  const { addkeys = [], addBNkeys = [], equalKeys = [] } = aggregateKeys || {};
  const bnOnlyKeys = addBNkeys.filter(key => !addkeys.includes(key));
  const equalOnlyKeys = equalKeys.filter(key => !addkeys.includes(key) && !addBNkeys.includes(key));

  const visit = (nodes: DataTreeType<any>[]): DataTreeType<T>[] => {
    const aggregated = nodes.map(node => {
      const rawChildren = node[childrenColumnName as string];
      const sourceChildren = getChildren(node, childrenColumnName);
      if (!Array.isArray(rawChildren) || sourceChildren.length === 0) {
        return { ...node } as DataTreeType<T>;
      }

      const children = visit(sourceChildren);
      const next = { ...node, [childrenColumnName]: children } as DataTreeType<T>;
      const nextRecord = next as Record<string, any>;
      let count = 0;

      children.forEach(child => {
        count += safeNumber(child.length || getChildren(child, childrenColumnName).length);
      });
      nextRecord.length = count;

      addkeys.forEach(key => {
        const field = String(key);
        nextRecord[field] = children.reduce((sum, child) => sum + safeNumber((child as Record<string, any>)[field]), 0);
      });

      bnOnlyKeys.forEach(key => {
        const field = String(key);
        const total = children.reduce((sum, child) => {
          const value = (child as Record<string, any>)[field];
          if (value === null || value === undefined || value === '') return sum;
          return sum.plus(value instanceof BN ? value : new BN(String(value)));
        }, new BN(0));
        nextRecord[field] = total.toString();
      });

      equalOnlyKeys.forEach(key => {
        const field = String(key);
        if (children.length === 0) {
          nextRecord[field] = undefined;
          return;
        }
        const first = (children[0] as Record<string, any>)[field];
        const allSame = children.every(child => (child as Record<string, any>)[field] === first);
        nextRecord[field] = allSame ? first : '';
      });

      return next;
    });

    return typeof sort === 'function'
      ? [...aggregated].sort(sort as unknown as (a: DataTreeType<T>, b: DataTreeType<T>) => number)
      : aggregated;
  };

  return visit(tree);
}

/**
 * One-shot pipeline: group flat rows, then aggregate and sort the resulting tree.
 * 组合入口：先对平面数据分组，再聚合与排序。
 */
export function buildAggregatedTree<T extends object = Record<string, any>>(
  dataSource: T[],
  keys: Array<Extract<keyof T, string>>,
  rowKey: string,
  expandDataIndex: string,
  aggregateKeys?: AggregateKeysConfig<T>,
  sort?: TreeSort<T>,
  childrenColumnName = 'children'
): DataTreeType<T>[] {
  const grouped = buildGroupedTree(dataSource, keys, rowKey, expandDataIndex, childrenColumnName);
  if (!aggregateKeys) return grouped;
  return aggregateTree(grouped, aggregateKeys, sort, childrenColumnName);
}

/**
 * A utility class for handling tree data operations.
 * 一个处理树形数据操作的工具类。
 *
 * Prefer the pure functions `buildGroupedTree` / `aggregateTree` /
 * `buildAggregatedTree` for new code; this class stays for backwards
 * compatibility with earlier releases.
 *
 * 新代码优先使用纯函数 `buildGroupedTree` / `aggregateTree` /
 * `buildAggregatedTree`；该类保留用于兼容旧版本的调用方式。
 */
export class TreeClass<T extends object = Record<string, any>> {
  /** Tree data */
  /** 树形数据 */
  public treeData: DataTreeType<T>[];

  constructor() {
    this.treeData = [];
  }

  /**
   * Create tree data from flat data source.
   * 从平面数据源创建树形数据。
   */
  public creatTreeData = (
    dataSource: T[],
    keys: Array<Extract<keyof T, string>>,
    rowKey: string,
    expandDataIndex = 'expand',
    childrenColumnName = 'children'
  ): void => {
    this.treeData = buildGroupedTree(dataSource, keys, rowKey || 'id', expandDataIndex || 'expand', childrenColumnName || 'children');
  };

  /** Correctly-spelled alias for `creatTreeData`. */
  public createTreeData = (
    dataSource: T[],
    keys: Array<Extract<keyof T, string>>,
    rowKey: string,
    expandDataIndex = 'expand',
    childrenColumnName = 'children'
  ): void => {
    this.creatTreeData(dataSource, keys, rowKey, expandDataIndex, childrenColumnName);
  };

  /**
   * Aggregate a tree branch. Kept for backwards compatibility.
   * 对树分支做聚合，保留用于兼容旧调用。
   */
  public addTreeData = (
    tree: DataTreeType<T>[],
    aggregateKeys: AggregateKeysConfig<T>,
    treeItem?: DataTreeType<T>,
    sort?: TreeSort<T>,
    childrenColumnName = 'children'
  ): DataTreeType<T> | DataTreeType<T>[] => {
    if (!Array.isArray(tree) || tree.length === 0) return treeItem ? ({ ...treeItem } as DataTreeType<T>) : [];
    const aggregated = aggregateTree<T>(tree, aggregateKeys, sort, childrenColumnName);
    if (!treeItem) return aggregated;

    const children = aggregated;
    const next = { ...treeItem, [childrenColumnName]: children } as DataTreeType<T>;
    const nextRecord = next as Record<string, any>;
    let count = 0;
    children.forEach(child => {
        count += safeNumber(child.length || getChildren(child, childrenColumnName).length);
    });
    nextRecord.length = count;

    const { addkeys = [], addBNkeys = [], equalKeys = [] } = aggregateKeys || {};
    addkeys.forEach(key => {
      const field = String(key);
      nextRecord[field] = children.reduce((sum, child) => sum + safeNumber((child as Record<string, any>)[field]), 0);
    });
    addBNkeys
      .filter(key => !addkeys.includes(key))
      .forEach(key => {
        const field = String(key);
        const total = children.reduce((sum, child) => {
          const value = (child as Record<string, any>)[field];
          if (value === null || value === undefined || value === '') return sum;
          return sum.plus(value instanceof BN ? value : new BN(String(value)));
        }, new BN(0));
        nextRecord[field] = total.toString();
      });
    equalKeys
      .filter(key => !addkeys.includes(key) && !addBNkeys.includes(key))
      .forEach(key => {
        const field = String(key);
        if (children.length === 0) {
          nextRecord[field] = undefined;
          return;
        }
        const first = (children[0] as Record<string, any>)[field];
        nextRecord[field] = children.every(child => (child as Record<string, any>)[field] === first) ? first : '';
      });
    return next;
  };

  /**
   * Aggregate the current tree and return a new tree array.
   * 聚合当前树并返回新的树数组。
   */
  public addTree = (aggregateKeys: AggregateKeysConfig<T>, sort?: TreeSort<T>, childrenColumnName = 'children'): DataTreeType<T>[] => {
    this.treeData = aggregateTree<T>(this.treeData, aggregateKeys, sort, childrenColumnName);
    return this.treeData;
  };
}
