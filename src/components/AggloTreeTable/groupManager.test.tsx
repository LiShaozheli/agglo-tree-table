import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GroupManager from './groupManager';
import type { VirtualTableColumn } from '../VirtualTable/types';

afterEach(() => cleanup());

const columns: VirtualTableColumn[] = [
  { title: '部门', dataIndex: 'department' },
  { title: '年龄', dataIndex: 'age' },
  { title: '薪资', dataIndex: 'salary' },
  { title: '绩效', dataIndex: 'performance' },
];

const dataSource = [{ department: '技术部', age: 30, salary: '15000.00', performance: 'A' }];

describe('GroupManager', () => {
  it('shows both addkeys and addBNkeys tags even when useHighPrecision is false', () => {
    const onChange = vi.fn();
    render(
      <GroupManager
        groupKeys={['department']}
        aggregateKeys={{ addkeys: ['age'], addBNkeys: ['salary'], equalKeys: ['performance'] }}
        onGroupKeysChange={() => undefined}
        onAggregateKeysChange={onChange}
        columns={columns}
        dataSource={dataSource}
        useHighPrecision={false}
      />
    );

    const bnTag = screen.getByTitle('高精度求和字段（BigNumber）');
    expect(bnTag.textContent).toContain('salary');
    expect(screen.getByTitle('移除普通求和字段').closest('div')?.textContent).toContain('age');
    expect(screen.getAllByText('performance').length).toBeGreaterThan(0);
  });

  it('removes an addBNkeys field without touching addkeys', () => {
    const onChange = vi.fn();
    render(
      <GroupManager
        groupKeys={[]}
        aggregateKeys={{ addkeys: ['age'], addBNkeys: ['salary'] }}
        onGroupKeysChange={() => undefined}
        onAggregateKeysChange={onChange}
        columns={columns}
        dataSource={dataSource}
        useHighPrecision={false}
      />
    );

    const bnTag = screen.getByTitle('高精度求和字段（BigNumber）');
    const removeButton = bnTag.querySelectorAll('span')[1];
    fireEvent.click(removeButton as Element);
    expect(onChange).toHaveBeenCalledWith({ addkeys: ['age'], addBNkeys: [] });
  });
});
