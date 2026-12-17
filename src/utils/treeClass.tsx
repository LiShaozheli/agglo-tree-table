import BN from 'bignumber.js';

/**
 * Type definition for tree data structure
 * 树形数据结构的类型定义
 */
export interface DataTreeType extends Record<string, any> {
  /** Expand data index */
  /** 展开数据索引 */
  expandDataIndex?: string | number;
  /** Children nodes */
  /** 子节点 */
  children?: DataTreeType[];
}

/**
 * Aggregation configuration.
 * 聚合配置。
 */
export interface AggregateKeysConfig {
  /** Keys summed with JavaScript numbers. 使用普通数值求和的键 */
  addkeys?: string[];
  /** Keys summed with BigNumber and returned as exact decimal strings. 使用 BigNumber 精确求和并返回十进制字符串的键 */
  addBNkeys?: string[];
  /** Keys displayed only when all children have the same value. 仅当所有子项值相同时展示的键 */
  equalKeys?: string[];
}

export type TreeSort = (a: DataTreeType, b: DataTreeType) => number;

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

function getChildren(node: DataTreeType, childrenColumnName = 'children'): DataTreeType[] {
  const children = node[childrenColumnName];
  return Array.isArray(children) ? children : [];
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
export function buildGroupedTree(
  dataSource: Array<Record<string, any>>,
  keys: string[],
  rowKey: string,
  expandDataIndex: string,
  childrenColumnName = 'children'
): DataTreeType[] {
  if (!Array.isArray(dataSource) || dataSource.length === 0) return [];
  if (!Array.isArray(keys) || keys.length === 0) {
    return dataSource.map(row => ({ ...row }));
  }

  const root: DataTreeType[] = [];
  const childrenIndex = new WeakMap<DataTreeType[], Map<unknown, DataTreeType>>();

  const indexFor = (parent: DataTreeType[]): Map<unknown, DataTreeType> => {
    let index = childrenIndex.get(parent);
    if (!index) {
      index = new Map<unknown, DataTreeType>();
      childrenIndex.set(parent, index);
    }
    return index;
  };

  const append = (parent: DataTreeType[], row: Record<string, any>, pathKeys: string[], groupPath: unknown[]): void => {
    const [groupKey, ...restKeys] = pathKeys;
    const groupValue = row[groupKey];
    const index = indexFor(parent);
    let groupNode = index.get(groupValue);

    if (!groupNode) {
      const nextPath = [...groupPath, groupValue];
      groupNode = {
        [expandDataIndex]: groupValue,
        [childrenColumnName]: [],
        [rowKey]: makeGroupRowKey(nextPath),
        _rowKey_: groupKey,
      } as DataTreeType;
      index.set(groupValue, groupNode);
      parent.push(groupNode);
    }

    if (restKeys.length > 0) {
      append(groupNode[childrenColumnName] as DataTreeType[], row, restKeys, [...groupPath, groupValue]);
    } else {
      (groupNode[childrenColumnName] as DataTreeType[]).push({ ...row });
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
export function aggregateTree(
  tree: DataTreeType[],
  aggregateKeys: AggregateKeysConfig = {},
  sort?: TreeSort,
  childrenColumnName = 'children'
): DataTreeType[] {
  if (!Array.isArray(tree)) return [];

  const { addkeys = [], addBNkeys = [], equalKeys = [] } = aggregateKeys || {};
  const bnOnlyKeys = addBNkeys.filter(key => !addkeys.includes(key));
  const equalOnlyKeys = equalKeys.filter(key => !addkeys.includes(key) && !addBNkeys.includes(key));

  const visit = (nodes: DataTreeType[]): DataTreeType[] => {
    const aggregated = nodes.map(node => {
      const rawChildren = node[childrenColumnName];
      const sourceChildren = getChildren(node, childrenColumnName);
      if (!Array.isArray(rawChildren) || sourceChildren.length === 0) {
        return { ...node };
      }

      const children = visit(sourceChildren);
      const next: DataTreeType = { ...node, [childrenColumnName]: children };
      let count = 0;

      children.forEach(child => {
        count += safeNumber(child.length || getChildren(child, childrenColumnName).length);
      });
      next.length = count;

      addkeys.forEach(key => {
        next[key] = children.reduce((sum, child) => sum + safeNumber(child[key]), 0);
      });

      bnOnlyKeys.forEach(key => {
        const total = children.reduce((sum, child) => {
          const value = child[key];
          if (value === null || value === undefined || value === '') return sum;
          return sum.plus(value instanceof BN ? value : new BN(String(value)));
        }, new BN(0));
        next[key] = total.toString();
      });

      equalOnlyKeys.forEach(key => {
        if (children.length === 0) {
          next[key] = undefined;
          return;
        }
        const first = children[0][key];
        const allSame = children.every(child => child[key] === first);
        next[key] = allSame ? first : '';
      });

      return next;
    });

    return typeof sort === 'function' ? [...aggregated].sort(sort) : aggregated;
  };

  return visit(tree);
}

/**
 * One-shot pipeline: group flat rows, then aggregate and sort the resulting tree.
 * 组合入口：先对平面数据分组，再聚合与排序。
 */
export function buildAggregatedTree(
  dataSource: Array<Record<string, any>>,
  keys: string[],
  rowKey: string,
  expandDataIndex: string,
  aggregateKeys?: AggregateKeysConfig,
  sort?: TreeSort,
  childrenColumnName = 'children'
): DataTreeType[] {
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
export class TreeClass {
  /** Tree data */
  /** 树形数据 */
  public treeData: DataTreeType[];

  constructor() {
    this.treeData = [];
  }

  /**
   * Create tree data from flat data source.
   * 从平面数据源创建树形数据。
   */
  public creatTreeData = (
    dataSource: Array<Record<string, any>>,
    keys: string[],
    rowKey: string,
    expandDataIndex = 'expand',
    childrenColumnName = 'children'
  ): void => {
    this.treeData = buildGroupedTree(dataSource, keys, rowKey || 'id', expandDataIndex || 'expand', childrenColumnName || 'children');
  };

  /** Correctly-spelled alias for `creatTreeData`. */
  public createTreeData = (
    dataSource: Array<Record<string, any>>,
    keys: string[],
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
    tree: DataTreeType[],
    aggregateKeys: AggregateKeysConfig,
    treeItem?: DataTreeType,
    sort?: TreeSort,
    childrenColumnName = 'children'
  ): DataTreeType | DataTreeType[] => {
    if (!Array.isArray(tree) || tree.length === 0) return treeItem ? { ...treeItem } : [];
    const aggregated = aggregateTree(tree, aggregateKeys, sort, childrenColumnName);
    if (!treeItem) return aggregated;

    const children = aggregated;
    const next: DataTreeType = { ...treeItem, [childrenColumnName]: children };
    let count = 0;
    children.forEach(child => {
        count += safeNumber(child.length || getChildren(child, childrenColumnName).length);
    });
    next.length = count;

    const { addkeys = [], addBNkeys = [], equalKeys = [] } = aggregateKeys || {};
    addkeys.forEach(key => {
      next[key] = children.reduce((sum, child) => sum + safeNumber(child[key]), 0);
    });
    addBNkeys
      .filter(key => !addkeys.includes(key))
      .forEach(key => {
        const total = children.reduce((sum, child) => {
          const value = child[key];
          if (value === null || value === undefined || value === '') return sum;
          return sum.plus(value instanceof BN ? value : new BN(String(value)));
        }, new BN(0));
        next[key] = total.toString();
      });
    equalKeys
      .filter(key => !addkeys.includes(key) && !addBNkeys.includes(key))
      .forEach(key => {
        if (children.length === 0) {
          next[key] = undefined;
          return;
        }
        const first = children[0][key];
        next[key] = children.every(child => child[key] === first) ? first : '';
      });
    return next;
  };

  /**
   * Aggregate the current tree and return a new tree array.
   * 聚合当前树并返回新的树数组。
   */
  public addTree = (aggregateKeys: AggregateKeysConfig, sort?: TreeSort, childrenColumnName = 'children'): DataTreeType[] => {
    this.treeData = aggregateTree(this.treeData, aggregateKeys, sort, childrenColumnName);
    return this.treeData;
  };
}
