import React from 'react';
import {
  AggloTreeTable,
  VirtualTable,
  buildAggregatedTree,
  type VirtualTableColumn,
} from './index';

interface Row {
  id: string;
  department: string;
  group: string;
  salary: string;
  age: number;
}

const columns: VirtualTableColumn<Row>[] = [
  {
    title: 'Department',
    dataIndex: 'department',
    render: (value, record) => `${String(value)}-${record.salary}-${record.age.toFixed(0)}`,
  },
  { title: 'Salary', dataIndex: 'salary', onCellClick: record => record.id.toUpperCase() },
  {
    title: 'Group',
    children: [
      { title: 'Group name', dataIndex: 'group', width: 120 },
      { title: 'Age', dataIndex: 'age', width: 100 },
    ],
  },
];

const rows: Row[] = [
  { id: '1', department: 'Engineering', group: 'Frontend', salary: '15000.00', age: 30 },
  { id: '2', department: 'Engineering', group: 'Backend', salary: '18000.50', age: 32 },
];

// Explicit generic component usage and callbacks receive typed row records.
export const explicit = (
  <AggloTreeTable<Row>
    rowKey="id"
    columns={columns}
    dataSource={rows}
    groupKeys={['department', 'group']}
    AggregateKeys={{ addBNkeys: ['salary'], addkeys: ['age'], equalKeys: ['group'] }}
    sort={(a, b) => a.age - b.age}
    onRow={record => ({ 'data-age': record.age })}
    expandable={{
      showExpandAll: true,
      expandIcon: (_expanded, _value, record) => record.id,
    }}
  />
);

// Row type is inferred from dataSource without an explicit type argument.
export const inferred = (
  <AggloTreeTable
    rowKey="id"
    columns={columns}
    dataSource={rows}
    AggregateKeys={{ addBNkeys: ['salary'] }}
    expandable={{ expandRowByClick: true }}
  />
);

export const virtualTable = (
  <VirtualTable<Row>
    rowKey="id"
    columns={columns}
    dataSource={rows}
    onRow={(record, index) => ({ 'data-age': record.age + index })}
    expandable={{ expandIcon: (_expanded, _value, record) => record.department }}
  />
);

// Pure tree functions keep the row type.
export const aggregated = buildAggregatedTree<Row>(
  rows,
  ['department', 'group'],
  'id',
  'expand',
  { addBNkeys: ['salary'], addkeys: ['age'] },
  (a, b) => a.age - b.age
);

// @ts-expect-error rowKey must be a key of Row
export const badRowKey = <AggloTreeTable<Row> rowKey="missing" columns={columns} dataSource={rows} />;

// @ts-expect-error column dataIndex must be a key of Row
export const badColumn: VirtualTableColumn<Row> = { title: 'Bad', dataIndex: 'missing' };

export const badAggregate = (
  // @ts-expect-error aggregate keys must be keys of Row
  <AggloTreeTable<Row> rowKey="id" columns={columns} dataSource={rows} AggregateKeys={{ addBNkeys: ['missing'] }} />
);

export const badSort = (
  // @ts-expect-error sort callback receives typed Row fields
  <AggloTreeTable<Row> rowKey="id" columns={columns} dataSource={rows} sort={(a, b) => a.missing - b.missing} />
);

export const badExpandRecord = (
  <AggloTreeTable<Row>
    rowKey="id"
    columns={columns}
    dataSource={rows}
    // @ts-expect-error expandIcon record is typed Row
    expandable={{ expandIcon: (_expanded, _value, record) => record.missing }}
  />
);

// @ts-expect-error pure function keys are typed
export const badPureKeys = buildAggregatedTree<Row>(rows, ['missing'], 'id', 'expand');

// Inference from dataSource also constrains callbacks without an explicit type argument.
export const inferredBad = (
  <AggloTreeTable
    rowKey="id"
    columns={columns}
    dataSource={rows}
    // @ts-expect-error inferred Row has no missing field
    onRow={record => ({ value: record.missing })}
  />
);
