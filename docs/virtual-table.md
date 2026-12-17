---
nav:
  title: VirtualTable
  path: /components
group:
  title: 表格组件
  path: /components/table
---

# VirtualTable - 虚拟表格

VirtualTable 是一个用于高效渲染大型数据集的虚拟化表格组件。该组件使用虚拟化技术仅渲染可见行，从而提高大型数据集的性能。它还支持可展开行和粘性表头。

## 代码演示

### 基础用法

VirtualTable 可以独立使用，用于展示大量数据的场景。

```tsx
import React from 'react';
import { VirtualTable } from 'agglo-tree-table';

export default () => {
  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      width: 150,
    },
    {
      title: 'Age',
      dataIndex: 'age',
      width: 100,
    },
    {
      title: 'Address',
      dataIndex: 'address',
    },
  ];

  const data = Array.from({ length: 10000 }).map((_, index) => ({
    key: index,
    name: `Name ${index}`,
    age: Math.floor(Math.random() * 100),
    address: `Address ${index}`,
  }));

  return (
    <VirtualTable
      columns={columns}
      dataSource={data}
      rowKey="key"
    />
  );
};
```

### 主题模式

VirtualTable 支持明亮模式（默认）和暗黑模式两种主题。

```tsx
import React, { useState } from 'react';
import { VirtualTable } from 'agglo-tree-table';

export default () => {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  
  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      width: 150,
    },
    {
      title: 'Age',
      dataIndex: 'age',
      width: 100,
    },
    {
      title: 'Address',
      dataIndex: 'address',
    },
  ];

  const data = Array.from({ length: 100 }).map((_, index) => ({
    key: index,
    name: `Name ${index}`,
    age: Math.floor(Math.random() * 100),
    address: `Address ${index}`,
  }));

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <button 
          type="button"
          onClick={() => setTheme('light')}
          style={{ 
            marginRight: 8,
            padding: '4px 12px',
            backgroundColor: theme === 'light' ? '#1890ff' : '#f0f0f0',
            color: theme === 'light' ? '#fff' : '#000',
            border: '1px solid #d9d9d9',
            borderRadius: 4,
            cursor: 'pointer'
          }}
        >
          明亮模式
        </button>
        <button 
          type="button"
          onClick={() => setTheme('dark')}
          style={{ 
            padding: '4px 12px',
            backgroundColor: theme === 'dark' ? '#177ddc' : '#f0f0f0',
            color: theme === 'dark' ? '#fff' : '#000',
            border: '1px solid #d9d9d9',
            borderRadius: 4,
            cursor: 'pointer'
          }}
        >
          暗黑模式
        </button>
      </div>
      <div style={theme === 'dark' ? { background: '#141414', padding: '20px', borderRadius: '4px' } : {}}>
        <VirtualTable
          columns={columns}
          dataSource={data}
          rowKey="key"
          theme={theme}
        />
      </div>
    </div>
  );
};
```

### 使用全部展开/收起功能

通过 [showExpandAll](#expandable) 属性启用全部展开/收起功能，并通过 ref 调用相关方法。

```tsx
import React, { useRef } from 'react';
import { VirtualTable, VirtualTableHandles } from 'agglo-tree-table';

export default () => {
  const columns = [
    {
      title: '部门',
      dataIndex: 'department',
      width: 150,
    },
    {
      title: '组别',
      dataIndex: 'group',
      width: 150,
    },
    {
      title: '姓名',
      dataIndex: 'name',
      width: 150,
    },
    {
      title: '年龄',
      dataIndex: 'age',
      width: 100,
    }
  ];

  const data = [
    {
      id: '1',
      department: '技术部',
      children: [
        {
          id: '1-1',
          group: '前端组',
          children: [
            { id: '1-1-1', name: '张三', age: 25 },
            { id: '1-1-2', name: '李四', age: 28 }
          ]
        },
        {
          id: '1-2',
          group: '后端组',
          children: [
            { id: '1-2-1', name: '王五', age: 30 },
            { id: '1-2-2', name: '赵六', age: 32 }
          ]
        }
      ]
    },
    {
      id: '2',
      department: '产品部',
      children: [
        {
          id: '2-1',
          group: '产品组',
          children: [
            { id: '2-1-1', name: '钱七', age: 27 },
            { id: '2-1-2', name: '孙八', age: 29 }
          ]
        }
      ]
    }
  ];
  
  const tableRef = useRef<VirtualTableHandles>(null);

  return (
    <div>
      <div style={{ marginBottom: '10px' }}>
        <button 
          type="button"
          onClick={() => tableRef.current?.expandAll()}
          style={{ 
            marginRight: 8,
            padding: '4px 12px',
            backgroundColor: '#1890ff',
            color: '#fff',
            border: '1px solid #d9d9d9',
            borderRadius: 4,
            cursor: 'pointer'
          }}
        >
          全部展开
        </button>
        <button 
          type="button"
          onClick={() => tableRef.current?.collapseAll()}
          style={{ 
            padding: '4px 12px',
            backgroundColor: '#1890ff',
            color: '#fff',
            border: '1px solid #d9d9d9',
            borderRadius: 4,
            cursor: 'pointer'
          }}
        >
          全部收起
        </button>
      </div>
      <VirtualTable
        ref={tableRef}
        columns={columns}
        dataSource={data}
        rowKey="id"
        expandable={{
          showExpandAll: true,
        }}
      />
    </div>
  );
};
```

## API

### VirtualTableProps

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| rowKey | 唯一行键 | `string` | - |
| columns | 表格列配置 | `VirtualTableColumn[]` | `[]` |
| dataSource | 表格数据源 | `Array<Record<string, any>>` | `[]` |
| rowHeight | 每行的高度 | `number` | `40` |
| headerRowHeight | 表头行的高度 | `number` | `40` |
| onRow | 行事件处理器 | `(record: any, index: any) => Record<string, any>` | - |
| loading | 加载状态 | `boolean` | `false` |
| expandable | 可展开配置 | `ExpandableProps` | - |
| theme | 主题模式或自定义主题对象 | `'default' \| 'antd' \| 'agGrid' \| 'light' \| 'dark' \| TableTheme` | `'light'` |
| height | 表格滚动视口高度；传入后启用 rc-virtual-list 虚拟滚动（只挂载可见行），不传则渲染全部行 | `number \| string` | `-` |
| resizable | 是否允许拖拽调整列宽 | `boolean` | `true` |
| sticky | 是否启用粘性表头；固定高度时表头位于内部滚动列表上方保持可见 | `boolean` | `true` |

### ExpandableProps

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultExpandedRowKeys | 默认展开的行键 | `string[]` | - |
| childrenColumnName | 数据中子项列的名称 | `string` | `children` |
| expandDataIndex | 展开列的数据索引 | `string` | `expand` |
| expandRowByClick | 是否点击整行（交互控件除外）切换展开；为 `false` 时仍显示展开列，点击展开图标切换 | `boolean` | `false` |
| indentSize | 每级的缩进大小 | `number` | `15` |
| expandColumnWidth | 展开列的宽度 | `number` | `150` |
| expandColumnTitle | 展开列的标题 | `ReactNode` | - |
| expandIcon | 自定义展开图标渲染器 | `(isExpend: boolean, value: ReactNode, record: Record<string, any>) => ReactNode` | - |
| showExpandAll | 是否显示全部展开/收起按钮 | `boolean` | `false` |
| onExpandAll | 全部展开时的回调函数 | `() => void` | - |
| onCollapseAll | 全部收起时的回调函数 | `() => void` | - |

### 行为说明

- 拖拽调整后的列宽由 `VirtualTable` 以 dataIndex 覆盖表保存；展开、收起、全部展开/收起或容器尺寸变化不会重置用户设置的列宽。
- `defaultExpandedRowKeys` 与行 key 在内部统一按字符串比较，支持数字类型的 `rowKey`。
- 数据变化后已经不在当前树中的展开 key 会被过滤，不再影响展开图标和可见行窗口。
- 只要数据中存在可展开子行，展开列默认显示；`expandRowByClick` 只控制是否支持点击整行展开，不再是展开列的显示开关。
- `expandable.childrenColumnName` 支持自定义子项字段，展开图标的渲染、计数、展开 key 收集与 TableList 递归读取使用同一个字段名。
- 列宽支持数字和带 `px` 的字符串；含百分比等无法换算的 CSS 宽度时不做整体等比缩放，避免宽度被算成 0。
- `VirtualTable<T>` 与 `VirtualTableColumn<T>` 支持行类型泛型；表格、行、表头与单元格带基础 ARIA 语义，展开列支持 Enter / Space 键盘切换并暴露 `aria-expanded`。

### VirtualTableHandles

通过 ref 可以访问以下方法：

| 方法名 | 说明 | 类型 |
| --- | --- | --- |
| expandAll | 展开所有行 | `() => void` |
| collapseAll | 收起所有行 | `() => void` |

## 使用场景

### 大数据展示

VirtualTable 适用于需要展示大量数据的场景，通过虚拟化技术优化渲染性能：

```tsx
import React from 'react';
import { VirtualTable } from 'agglo-tree-table';

const largeDataset = Array.from({ length: 10000 }).map((_, index) => ({
  id: index,
  name: `Name ${index}`,
  value: Math.floor(Math.random() * 1000)
}));

const columns = [
  {
    title: 'ID',
    dataIndex: 'id',
    width: 100,
  },
  {
    title: 'Name',
    dataIndex: 'name',
    width: 150,
  },
  {
    title: 'Value',
    dataIndex: 'value',
    width: 100,
  }
];

export default () => (
  <VirtualTable
    columns={columns}
    dataSource={largeDataset}
    rowKey="id"
    rowHeight={35}
  />
);
```

### 可展开表格

支持展开行显示详细信息：

```tsx
import React from 'react';
import { VirtualTable } from 'agglo-tree-table';

const data = [
  {
    id: '1',
    name: '技术部',
    children: [
      { id: '1-1', name: '张三', value: 100 },
      { id: '1-2', name: '李四', value: 200 }
    ]
  },
  {
    id: '2',
    name: '产品部',
    children: [
      { id: '2-1', name: '王五', value: 150 },
      { id: '2-2', name: '赵六', value: 250 }
    ]
  }
];

const columns = [
  {
    title: '部门',
    dataIndex: 'name',
    width: 200,
  },
  {
    title: '员工',
    dataIndex: 'value',
    width: 100,
  }
];

export default () => (
  <VirtualTable
    columns={columns}
    dataSource={data}
    rowKey="id"
    expandable={{
      expandRowByClick: true,
      expandDataIndex: 'name',
      showExpandAll: true,
    }}
  />
);
```
