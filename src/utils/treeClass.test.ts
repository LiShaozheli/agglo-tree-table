import { describe, expect, it } from 'vitest';
import { TreeClass, aggregateTree, buildAggregatedTree, buildGroupedTree } from './treeClass';

const rows = [
  { id: '1', department: '技术部', group: '前端组', name: '张三', salary: '15000.00', performance: 'A' },
  { id: '2', department: '技术部', group: '前端组', name: '李四', salary: '18000.50', performance: 'A' },
  { id: '3', department: '技术部', group: '后端组', name: '王五', salary: '19000.00', performance: 'B' },
  { id: '4', department: '产品部', group: '产品组', name: '赵六', salary: '20000.00', performance: null as string | null },
  { id: '5', department: '产品部', group: '设计组', name: '钱七', salary: '17000.00', performance: 'A' },
];

describe('buildGroupedTree', () => {
  it('groups multi-level rows in input order without mutating source rows', () => {
    const snapshot = JSON.parse(JSON.stringify(rows));
    const tree = buildGroupedTree(rows, ['department', 'group'], 'id', 'expand');

    expect(tree.map(node => node.expand)).toEqual(['技术部', '产品部']);
    expect(tree[0].children?.map(node => node.expand)).toEqual(['前端组', '后端组']);
    expect(tree[0].children?.[0].children?.map(node => node.name)).toEqual(['张三', '李四']);
    expect(tree[0].children?.[0].children?.[0]).toEqual(rows[0]);
    expect(tree[0].children?.[0].children?.[0]).not.toBe(rows[0]);
    expect(rows).toEqual(snapshot);
  });

  it('generates stable path-based group keys, unique across parent branches', () => {
    const tree = buildGroupedTree(rows, ['department', 'group'], 'id', 'expand');
    const keys = tree.flatMap(department =>
      (department.children || []).map(group => group.id as string)
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(tree[0].id).toBe(tree[0].id);

    const another = buildGroupedTree([rows[2], rows[0]], ['department', 'group'], 'id', 'expand');
    const frontendA = tree[0].children?.[0].id;
    const frontendB = another
      .find(node => node.expand === '技术部')
      ?.children?.find(node => node.expand === '前端组')?.id;
    expect(frontendB).toBe(frontendA);
    expect(another.map(node => node.expand)).toEqual(['技术部']);
  });

  it('handles empty data and missing group values', () => {
    expect(buildGroupedTree([], ['department'], 'id', 'expand')).toEqual([]);
    const tree = buildGroupedTree(
      [{ id: 1, category: undefined }, { id: 2, category: null }, { id: 3, category: 'A' }],
      ['category'],
      'id',
      'expand'
    );
    expect(tree).toHaveLength(3);
    expect(tree.map(node => node.expand)).toEqual([undefined, null, 'A']);
    expect(new Set(tree.map(node => node.id)).size).toBe(3);
  });

  it('builds large datasets with a per-level index instead of repeated full scans', () => {
    const large = Array.from({ length: 10000 }, (_, index) => ({
      id: String(index),
      category: `C${index % 100}`,
      amount: String(index),
    }));
    const tree = buildGroupedTree(large, ['category'], 'id', 'expand');
    expect(tree).toHaveLength(100);
    const total = tree.reduce((sum, node) => sum + (node.children?.length || 0), 0);
    expect(total).toBe(10000);
  });
});

describe('aggregateTree', () => {
  it('sums addkeys as numbers even when input values are numeric strings', () => {
    const result = buildAggregatedTree(rows, ['department'], 'id', 'expand', {
      addkeys: ['salary'],
    });
    const tech = result.find(node => node.expand === '技术部');
    expect(tech?.salary).toBe(52000.5);
    expect(typeof tech?.salary).toBe('number');
  });

  it('keeps BigNumber precision for decimals and values beyond MAX_SAFE_INTEGER', () => {
    const result = buildAggregatedTree(rows, ['department'], 'id', 'expand', {
      addBNkeys: ['salary'],
    });
    const tech = result.find(node => node.expand === '技术部');
    expect(tech?.salary).toBe('52000.5');
    expect(typeof tech?.salary).toBe('string');

    const precise = aggregateTree(
      [
        {
          id: 'large',
          children: [
            { id: 'a', amount: '9007199254740993' },
            { id: 'b', amount: 1 },
            { id: 'c', amount: '0.1' },
            { id: 'd', amount: '0.2' },
          ],
        },
      ],
      { addBNkeys: ['amount'] }
    );
    expect(precise[0].amount).toBe('9007199254740994.3');
  });

  it('aggregates nested groups recursively', () => {
    const result = buildAggregatedTree(rows, ['department', 'group'], 'id', 'expand', {
      addBNkeys: ['salary'],
    });
    const tech = result.find(node => node.expand === '技术部');
    expect(tech?.salary).toBe('52000.5');
    expect(tech?.children?.find(node => node.expand === '前端组')?.salary).toBe('33000.5');
    expect(tech?.children?.find(node => node.expand === '后端组')?.salary).toBe('19000');
  });

  it('supports a custom children field for grouped nodes and aggregation', () => {
    const result = buildAggregatedTree(rows, ['department', 'group'], 'id', 'expand', {
      addBNkeys: ['salary'],
    }, undefined, 'sub');
    expect(result).toHaveLength(2);
    expect(result[0].children).toBeUndefined();
    expect(result[0].sub).toHaveLength(2);
    expect(result[0].salary).toBe('52000.5');
    expect(result[0].sub[0].sub[0].name).toBe('张三');
  });

  it('equalKeys shows a value only when every child has the same value, including null/undefined', () => {
    const equalResult = buildAggregatedTree(rows, ['department', 'group'], 'id', 'expand', {
      equalKeys: ['performance'],
    });
    const frontend = equalResult[0].children?.find(node => node.expand === '前端组');
    const all = equalResult[0].children?.find(node => node.expand === '后端组');
    expect(frontend?.performance).toBe('A');
    expect(all?.performance).toBe('B');

    const mixedNull = aggregateTree(
      [
        {
          id: 'g',
          children: [
            { id: '1', currency: null },
            { id: '2', currency: 'CNY' },
          ],
        },
      ],
      { equalKeys: ['currency'] }
    );
    expect(mixedNull[0].currency).toBe('');

    const sameNull = aggregateTree(
      [
        {
          id: 'g',
          children: [
            { id: '1', currency: null },
            { id: '2', currency: null },
          ],
        },
      ],
      { equalKeys: ['currency'] }
    );
    expect(sameNull[0].currency).toBeNull();

    const sameUndefined = aggregateTree(
      [{ id: 'g', children: [{ id: '1' }, { id: '2' }] }],
      { equalKeys: ['currency'] }
    );
    expect(sameUndefined[0].currency).toBeUndefined();

    const missingVsValue = aggregateTree(
      [{ id: 'g', children: [{ id: '1' }, { id: '2', currency: 'CNY' }] }],
      { equalKeys: ['currency'] }
    );
    expect(missingVsValue[0].currency).toBe('');
  });

  it('respects key precedence addkeys -> addBNkeys -> equalKeys', () => {
    const result = aggregateTree(
      [
        {
          id: 'g',
          children: [
            { id: '1', x: '1', y: '1.5' },
            { id: '2', x: '2', y: '2.5' },
          ],
        },
      ],
      { addkeys: ['x'], addBNkeys: ['x', 'y'], equalKeys: ['x', 'y'] }
    );
    expect(result[0].x).toBe(3);
    expect(result[0].y).toBe('4');
  });

  it('sorts without mutating the input tree', () => {
    const tree = [
      { id: 'b', name: 'B', children: [{ id: 'c', name: 'C' }, { id: 'a', name: 'A' }] },
      { id: 'a', name: 'A' },
    ];
    const snapshot = JSON.parse(JSON.stringify(tree));
    const sorted = aggregateTree(tree, {}, (a, b) => String(a.name).localeCompare(String(b.name)));
    expect(sorted.map(node => node.name)).toEqual(['A', 'B']);
    expect(sorted[1].children?.map(node => node.name)).toEqual(['A', 'C']);
    expect(tree).toEqual(snapshot);
  });

  it('returns an empty array for empty or invalid trees', () => {
    expect(aggregateTree([], { addkeys: ['x'] })).toEqual([]);
    expect(aggregateTree(null as any, {})).toEqual([]);
  });
});

describe('TreeClass compatibility wrapper', () => {
  it('supports creatTreeData/createTreeData and addTree', () => {
    const tree = new TreeClass();
    tree.creatTreeData(rows, ['department'], 'id', 'expand');
    expect(tree.treeData).toHaveLength(2);
    const aggregated = tree.addTree({ addBNkeys: ['salary'] });
    expect(aggregated.find(node => node.expand === '技术部')?.salary).toBe('52000.5');

    const second = new TreeClass();
    second.createTreeData(rows, ['department'], 'id', 'expand');
    second.addTree({ addkeys: ['salary'] });
    expect(second.treeData.find(node => node.expand === '技术部')?.salary).toBe(52000.5);
  });
});
