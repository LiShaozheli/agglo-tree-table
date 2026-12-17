import { describe, expect, it } from 'vitest';
import { cloneColumns, moveColumn } from './columnManager';
import type { VirtualTableColumn } from '../VirtualTable/types';

const makeColumns = (): VirtualTableColumn[] => {
  const render = () => 'rendered';
  return [
    {
      title: 'Group A',
      dataIndex: 'groupA',
      children: [
        { title: 'A1', dataIndex: 'a1', render },
        { title: 'A2', dataIndex: 'a2' },
      ],
    },
    {
      title: 'Group B',
      dataIndex: 'groupB',
      children: [
        { title: 'B1', dataIndex: 'b1' },
        { title: 'B2', dataIndex: 'b2' },
      ],
    },
  ];
};

describe('ColumnManager column tree helpers', () => {
  it('moves a leaf across parent groups and inserts it relative to the target', () => {
    const moved = moveColumn(makeColumns(), '0-1', '1-0');
    expect(moved).not.toBeNull();
    const groupA = moved?.[0] as VirtualTableColumn & { children: VirtualTableColumn[] };
    const groupB = moved?.[1] as VirtualTableColumn & { children: VirtualTableColumn[] };
    expect(groupA.children.map(col => col.dataIndex)).toEqual(['a1']);
    expect(groupB.children.map(col => col.dataIndex)).toEqual(['b1', 'a2', 'b2']);
  });

  it('moves a whole parent group when dropped on another group', () => {
    const moved = moveColumn(makeColumns(), '0', '1');
    expect(moved).not.toBeNull();
    expect(moved).toHaveLength(1);
    const groupB = moved?.[0] as VirtualTableColumn & { children: VirtualTableColumn[] };
    expect(groupB.title).toBe('Group B');
    expect(groupB.children.map(col => col.title)).toEqual(['B1', 'B2', 'Group A']);
  });

  it('rejects dropping a parent into its own descendant', () => {
    expect(moveColumn(makeColumns(), '0', '0-0')).toBeNull();
  });

  it('clones column trees without losing render functions or visibility flags', () => {
    const source = makeColumns();
    const cloned = cloneColumns(source);
    expect(cloned).not.toBe(source);
    expect(cloned[0]).not.toBe(source[0]);
    const clonedGroup = cloned[0] as VirtualTableColumn & { children: VirtualTableColumn[] };
    const sourceGroup = source[0] as VirtualTableColumn & { children: VirtualTableColumn[] };
    expect(clonedGroup.children).not.toBe(sourceGroup.children);
    expect(clonedGroup.children[0].render).toBe(sourceGroup.children[0].render);
  });

  it('preserves parent visibility when cloning a hidden group', () => {
    const hidden: VirtualTableColumn[] = [{ title: 'Hidden', visible: false, children: [{ title: 'Child', dataIndex: 'c' }] }];
    const cloned = cloneColumns(hidden);
    expect(cloned[0].visible).toBe(false);
  });
});
