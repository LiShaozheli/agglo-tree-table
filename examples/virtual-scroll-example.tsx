import React from 'react';
import { AggloTreeTable, type VirtualTableColumn } from '../src';

const columns: VirtualTableColumn[] = [
  { title: '编号', dataIndex: 'id', width: 120 },
  { title: '标的', dataIndex: 'name', width: 160 },
  { title: '类别', dataIndex: 'category', width: 140 },
  { title: '金额', dataIndex: 'amount', width: 160, align: 'right' },
  { title: '风险等级', dataIndex: 'risk', width: 120 },
];

const rows = Array.from({ length: 2000 }, (_, index) => ({
  id: `row-${index + 1}`,
  name: `示例标的 ${String(index + 1).padStart(4, '0')}`,
  category: `类别 ${(index % 20) + 1}`,
  amount: `${(1000 + index * 17.35).toFixed(2)}`,
  risk: index % 3 === 0 ? 'R2' : index % 3 === 1 ? 'R3' : 'R4',
}));

export default () => (
  <div>
    <p style={{ marginBottom: 8 }}>
      2000 条明细，<code>height={360}</code> 时只挂载可见窗口附近的行；滚动列表即可查看后面的数据。
    </p>
    <AggloTreeTable
      height={360}
      rowHeight={40}
      rowKey="id"
      columns={columns}
      dataSource={rows}
    />
  </div>
);
