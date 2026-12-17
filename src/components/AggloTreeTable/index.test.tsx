import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AggloTreeTable from './index';
import type { VirtualTableColumn } from '../VirtualTable/types';

vi.mock('rc-resize-observer', async () => {
  const ReactModule = await import('react');
  return {
    default: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement('div', null, children),
  };
});

vi.mock('rc-virtual-list', async () => {
  const ReactModule = await import('react');
  return {
    default: (props: any) =>
      ReactModule.createElement(
        'div',
        { 'data-testid': 'virtual-list' },
        props.data.map((item: any, index: number) =>
          ReactModule.createElement(
            ReactModule.Fragment,
            { key: item[props.itemKey] ?? index },
            props.children(item, index, {}, {})
          )
        )
      ),
  };
});

afterEach(() => {
  cleanup();
});

const rows = [
  { id: '1', category: 'A', name: 'one', amount: '0.1' },
  { id: '2', category: 'A', name: 'two', amount: '0.2' },
  { id: '3', category: 'B', name: 'three', amount: '1.5' },
];

const baseColumns: VirtualTableColumn[] = [
  { title: '名称', dataIndex: 'name', width: 120 },
  { title: '金额', dataIndex: 'amount', width: 120 },
];

describe('AggloTreeTable', () => {
  it('renders grouped and aggregated data synchronously on the first render', () => {
    render(
      <AggloTreeTable
        rowKey="id"
        columns={baseColumns}
        dataSource={rows}
        groupKeys={['category']}
        AggregateKeys={{ addBNkeys: ['amount'] }}
      />
    );

    expect(screen.getByText('0.3')).toBeTruthy();
    expect(screen.getByText('1.5')).toBeTruthy();
    expect(screen.getByText(/A\(2\)/)).toBeTruthy();

    fireEvent.click(screen.getByText(/A\(2\)/));
    expect(screen.getByText('one')).toBeTruthy();
    expect(screen.getByText('two')).toBeTruthy();
    expect(screen.queryByText('three')).toBeNull();
  });

  it('updates displayed columns when the columns prop changes', async () => {
    const { rerender } = render(
      <AggloTreeTable rowKey="id" columns={baseColumns} dataSource={rows} />
    );
    expect(screen.getByText('金额')).toBeTruthy();

    const nextColumns: VirtualTableColumn[] = [
      { title: '名称', dataIndex: 'name', width: 120 },
      { title: '风险等级', dataIndex: 'riskLevel', width: 120 },
    ];
    rerender(<AggloTreeTable rowKey="id" columns={nextColumns} dataSource={rows} />);

    await waitFor(() => expect(screen.getByText('风险等级')).toBeTruthy());
    expect(screen.queryByText('金额')).toBeNull();
  });

  it('does not reset local group selection when parent passes an equivalent inline array', () => {
    const { rerender } = render(
      <AggloTreeTable
        rowKey="id"
        columns={baseColumns}
        dataSource={rows}
        groupKeys={['category']}
        AggregateKeys={{ addBNkeys: ['amount'] }}
      />
    );
    expect(screen.getByText('0.3')).toBeTruthy();

    // Same content, new array/object identities: derived output must stay stable.
    rerender(
      <AggloTreeTable
        rowKey="id"
        columns={baseColumns}
        dataSource={rows}
        groupKeys={['category']}
        AggregateKeys={{ addBNkeys: ['amount'] }}
      />
    );
    expect(screen.getByText('0.3')).toBeTruthy();
  });
});
