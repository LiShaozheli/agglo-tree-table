import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import VirtualTable from './index';

const resizeState = vi.hoisted(() => ({ width: 600, height: 200 }));

vi.mock('rc-resize-observer', async () => {
  const ReactModule = await import('react');
  return {
    default: ({ children, onResize }: any) => {
      ReactModule.useEffect(() => {
        onResize?.({ width: resizeState.width, height: resizeState.height });
      }, []);
      return ReactModule.createElement('div', null, children);
    },
  };
});

vi.mock('rc-virtual-list', async () => {
  const ReactModule = await import('react');
  return {
    default: (props: any) =>
      ReactModule.createElement(
        'div',
        {
          'data-testid': 'virtual-list',
          'data-height': String(props.height),
          'data-item-height': String(props.itemHeight ?? ''),
        },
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
            {
              key: index,
              'data-testid': `header-${column.dataIndex || index}`,
              'data-width': String(column.width ?? ''),
            },
            column.title
          )
        )
      ),
  };
});

beforeEach(() => {
  resizeState.width = 600;
  resizeState.height = 200;
});

afterEach(() => {
  cleanup();
});

const treeA = [{ id: 'a', name: 'rootA', children: [{ id: 'a1', name: 'childA' }] }];
const treeB = [{ id: 'b', name: 'rootB', children: [{ id: 'b1', name: 'childB' }] }];

describe('VirtualTable behavior regressions', () => {
  it('passes a positive height and itemHeight to the virtual list only when bounded', () => {
    const { unmount } = render(
      <VirtualTable
        height={200}
        rowHeight={40}
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={[{ id: '1', name: 'one' }]}
      />
    );
    const bounded = screen.getByTestId('virtual-list');
    expect(Number(bounded.getAttribute('data-height'))).toBeGreaterThan(0);
    expect(bounded.getAttribute('data-item-height')).toBe('40');
    unmount();

    render(
      <VirtualTable
        rowHeight={40}
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={[{ id: '1', name: 'one' }]}
      />
    );
    const unbounded = screen.getByTestId('virtual-list');
    expect(unbounded.getAttribute('data-height')).toBe('0');
  });

  it('shows the expand column by default for tree data, and row click follows expandRowByClick', () => {
    const { rerender } = render(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={treeA}
        expandable={{ showExpandAll: true }}
      />
    );
    expect(screen.getByTestId('header-expand')).toBeTruthy();
    expect(document.querySelector('.anticon-plus-square')).not.toBeNull();

    // expandRowByClick default false: clicking a data cell should not expand.
    fireEvent.click(screen.getByText('rootA'));
    expect(screen.queryByText('childA')).toBeNull();

    // expandRowByClick=true: clicking a data cell toggles expansion.
    rerender(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={treeA}
        expandable={{ showExpandAll: true, expandRowByClick: true }}
      />
    );
    fireEvent.click(screen.getByText('rootA'));
    expect(screen.getByText('childA')).toBeTruthy();
  });

  it('header expand-all uses fresh row keys after dataSource changes', () => {
    const { rerender } = render(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={treeA}
        expandable={{ showExpandAll: true }}
      />
    );
    rerender(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={treeB}
        expandable={{ showExpandAll: true }}
      />
    );
    fireEvent.click(document.querySelector('.anticon-plus-square') as Element);
    expect(screen.getByText('childB')).toBeTruthy();
    expect(screen.queryByText('childA')).toBeNull();
  });

  it('supports custom childrenColumnName for expand detection and icons', () => {
    const customTree = [{ id: '1', name: 'root', sub: [{ id: '2', name: 'customChild' }] }];
    render(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={customTree}
        expandable={{ showExpandAll: true, childrenColumnName: 'sub' }}
      />
    );
    expect(screen.getByTestId('header-expand')).toBeTruthy();
    const caret = document.querySelector('.anticon-caret-right');
    expect(caret).not.toBeNull();
    fireEvent.click(caret as Element);
    expect(screen.getByText('customChild')).toBeTruthy();
  });

  it('never collapses a string column width to 0 and preserves unparseable CSS widths', () => {
    render(
      <VirtualTable
        rowKey="id"
        columns={[
          { title: 'Name', dataIndex: 'name', width: 100 },
          { title: 'Code', dataIndex: 'code', width: '80px' },
          { title: 'Rate', dataIndex: 'rate', width: '20%' },
        ]}
        dataSource={[{ id: '1', name: 'one', code: 'C1', rate: '10%' }]}
      />
    );
    expect(parseFloat(String(screen.getByTestId('header-code').getAttribute('data-width')))).toBeGreaterThan(0);
    expect(screen.getByTestId('header-rate').getAttribute('data-width')).toBe('20%');
  });

  it('honors visible=false on a parent group column', () => {
    render(
      <VirtualTable
        rowKey="id"
        columns={[
          {
            title: 'Hidden group',
            dataIndex: 'group',
            visible: false,
            children: [{ title: 'Child', dataIndex: 'child', width: 100 }],
          },
        ]}
        dataSource={[{ id: '1', group: 'group-value', child: 'value' }]}
      />
    );
    expect(screen.queryByTestId('header-group')).toBeNull();
    expect(screen.queryByTestId('header-child')).toBeNull();
  });

  it('exposes the expand cell as a keyboard-operable button with aria-expanded', () => {
    render(
      <VirtualTable
        rowKey="id"
        columns={[{ title: 'Name', dataIndex: 'name', width: 100 }]}
        dataSource={treeA}
        expandable={{ showExpandAll: true }}
      />
    );
    const expandCell = document.querySelector('[role="button"][aria-expanded]');
    expect(expandCell).not.toBeNull();
    expect(expandCell?.getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(expandCell as Element, { key: 'Enter' });
    expect(screen.getByText('childA')).toBeTruthy();
    expect(document.querySelector('[role="button"][aria-expanded]')?.getAttribute('aria-expanded')).toBe('true');
  });
});
