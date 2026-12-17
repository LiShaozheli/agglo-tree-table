import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import VirtualTable from './index';

vi.mock('rc-resize-observer', async () => {
  const ReactModule = await import('react');
  return {
    default: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement('div', null, children),
  };
});

vi.mock('./tableHeader', async () => {
  const ReactModule = await import('react');
  return {
    default: (props: any) =>
      ReactModule.createElement(
        'div',
        null,
        props.columns.map((column: any, index: number) =>
          ReactModule.createElement(
            'div',
            { key: index, 'data-testid': `col-${column.dataIndex || index}` },
            column.title,
            ReactModule.createElement('span', null, `|w=${String(column.width)}`),
            ReactModule.createElement(
              'button',
              {
                'data-testid': `resize-${column.dataIndex}`,
                onClick: () => props.onColumnWidthChange(column.dataIndex, 250),
              },
              'resize'
            )
          )
        )
      ),
  };
});

vi.mock('./tableList', async () => {
  const ReactModule = await import('react');
  return {
    default: (props: any) =>
      ReactModule.createElement('div', { 'data-testid': 'expanded' }, props.expandedRowKeys.join(',')),
  };
});

afterEach(() => {
  cleanup();
});

const treeData = [
  { id: 1, name: 'root', children: [{ id: 2, name: 'child' }] },
];

describe('VirtualTable', () => {
  it('keeps user-resized column widths after expanding or collapsing rows', () => {
    render(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={treeData}
        expandable={{ showExpandAll: true, expandRowByClick: true }}
      />
    );

    expect(screen.getByTestId('col-name').textContent).toContain('w=100');
    fireEvent.click(screen.getByTestId('resize-name'));
    expect(screen.getByTestId('col-name').textContent).toContain('w=250');

    const plusIcon = document.querySelector('.anticon-plus-square');
    expect(plusIcon).not.toBeNull();
    fireEvent.click(plusIcon as Element);

    expect(screen.getByTestId('expanded').textContent).toBe('1');
    expect(screen.getByTestId('col-name').textContent).toContain('w=250');
  });

  it('normalizes numeric default expanded keys and ignores stale keys after data changes', () => {
    const { rerender } = render(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={treeData}
        expandable={{ showExpandAll: true, expandRowByClick: true, defaultExpandedRowKeys: [1 as any] }}
      />
    );
    expect(screen.getByTestId('expanded').textContent).toBe('1');

    rerender(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={[{ id: 99, name: 'other' }]}
        expandable={{ showExpandAll: true, expandRowByClick: true, defaultExpandedRowKeys: [1 as any] }}
      />
    );
    expect(screen.getByTestId('expanded').textContent).toBe('');
    expect(document.querySelector('.anticon-plus-square')).not.toBeNull();
  });
});
