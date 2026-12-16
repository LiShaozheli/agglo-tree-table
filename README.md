# AggloTreeTable Component

[![NPM version](https://img.shields.io/npm/v/agglo-tree-table.svg?style=flat)](https://npmjs.org/package/agglo-tree-table)
[![NPM downloads](http://img.shields.io/npm/dm/agglo-tree-table.svg?style=flat)](https://npmjs.org/package/agglo-tree-table)

一个支持金融数据聚合功能的 React 树形表格组件，支持虚拟化渲染和大规模数据展示。

[GitHub](https://github.com/LiShaozheli/agglo-tree-table) · [npm](https://www.npmjs.com/package/agglo-tree-table)

> 金融持仓、估值、风险等报表里，常见需求是按账簿、标的、交易对手等维度做多级分组，并在每个分组上显示汇总数字。AggloTreeTable 把树形分组、虚拟滚动、BigNumber 精确聚合、粘性表头、列管理和主题收进一个 React 组件里。
>
> 2021 年做了第一版，2025 年重建了 `VirtualTable` 内核，补齐列管理、拖拽排序、主题、Dumi 文档与示例；npm 当前发布版本 **1.0.4**。

## 适合什么场景

- 持仓 / 估值 / 风险报表需要多级分组，并支持节点展开、收起、全部展开
- 数据量到万级，仍希望滚动、展开保持跟手
- 金额、比例等字段需要精确求和 / 平均，不能接受浮点误差
- 不同业务系统希望统一表格交互，同时允许动态列、拖拽调整列顺序和主题定制

## 设计要点

- **虚拟化**：只渲染可视区域附近的行，展开/收起不会把整棵树的 DOM 全量挂出来
- **精确聚合**：`addBNkeys` 走 BigNumber.js，普通求和走 `addkeys`，只有子项一致才展示走 `equalKeys`
- **可组合的表头与行**：粘性表头、展开列、嵌套表头与自适应容器宽度
- **可定制但不过度配置**：内置多种主题，也支持通过 `TableTheme` 配置覆盖主色、表头 / 行 / 边框颜色等
- **TypeScript 优先**：完整的 Props / Handles / 聚合字段类型，文档与示例随仓库维护

## 特性

- 🚀 虚拟化渲染：支持万级数据渲染
- 🌲 树形结构：支持多级数据分组
- 💰 数据聚合：支持 BigNumber 精确计算
- ➕ 可展开行：支持树节点展开/折叠
- 📌 粘性表头：滚动时保持表头可见
- 🎨 高度可定制：支持多种配置选项

## 安装

```
npm install agglo-tree-table --save
```

```bash
yarn add agglo-tree-table
```

```bash
pnpm add agglo-tree-table
```

## 功能示例

以下示例展示了组件的主要功能特性，包括树形分组、数据聚合和可展开行：

```tsx
import React, { useRef } from 'react';
import { AggloTreeTable, AggloTreeTableHandles } from 'agglo-tree-table';
import 'agglo-tree-table/dist/style.css';

const DemoComponent = () => {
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
      // 自定义单元格样式
      onCell: () => ({ style: { textAlign: 'center' } }),
    },
    {
      title: '薪资',
      dataIndex: 'salary',
      width: 120,
      // 使用 BigNumber 进行精确计算的聚合字段
      onCell: () => ({ style: { textAlign: 'right' } }),
    },
    {
      title: '绩效',
      dataIndex: 'performance',
      width: 100,
      // 只有当所有子项值相等时才显示的字段
      onCell: () => ({ style: { textAlign: 'center' } }),
    }
  ];

  const data = [
    {
      id: '1',
      department: '技术部',
      group: '前端组',
      name: '张三',
      age: 25,
      salary: '15000.00',
      performance: 'A',
    },
    {
      id: '2',
      department: '技术部',
      group: '前端组',
      name: '李四',
      age: 28,
      salary: '18000.00',
      performance: 'A',
    },
    {
      id: '3',
      department: '技术部',
      group: '后端组',
      name: '王五',
      age: 30,
      salary: '19000.00',
      performance: 'B',
    },
    {
      id: '4',
      department: '产品部',
      group: '产品组',
      name: '赵六',
      age: 32,
      salary: '20000.00',
      performance: 'A',
    },
    {
      id: '5',
      department: '产品部',
      group: '设计组',
      name: '钱七',
      age: 27,
      salary: '17000.00',
      performance: 'B',
    }
  ];
  
  const tableRef = useRef<AggloTreeTableHandles>(null);

  return (
    <div>
      <div style={{ marginBottom: '10px' }}>
        <button onClick={() => tableRef.current?.expandAll()}>全部展开</button>
        <button onClick={() => tableRef.current?.collapseAll()} style={{ marginLeft: '10px' }}>全部收起</button>
      </div>
      <AggloTreeTable
        ref={tableRef}
        columns={columns}
        dataSource={data}
        // 按部门和组别进行多级分组
        groupKeys={['department', 'group']}
        // 配置数据聚合
        AggregateKeys={{
          // 使用简单加法求和的字段
          addkeys: ['age'],
          // 使用 BigNumber 精确计算的字段
          addBNkeys: ['salary'],
          // 仅当所有子项值相等时才显示的字段
          equalKeys: ['performance']
        }}
        // 配置行键
        rowKey="id"
        // 配置可展开功能
        expandable={{
          // 显示全部展开/收起按钮
          showExpandAll: true,
          // 自定义展开图标
          expandIcon: (isExpand, value, record) => 
            isExpand ? '▼' : '▶',
          // 自定义展开列宽度
          expandColumnWidth: 200,
          // 自定义展开列标题
          expandColumnTitle: '成员详情'
        }}
        // 自定义排序函数
        sort={(a, b) => a.age - b.age}
      />
    </div>
  );
};

export default DemoComponent;
```

## API

### AggloTreeTableProps

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| groupKeys | 用于分组的键，按层级顺序排列 | `string[]` | - |
| AggregateKeys | 数据聚合配置 | `AggregateKeysType` | - |
| sort | 树节点排序函数 | `(a: any, b: any) => number` | `() => 1` |
| columns | 表格列配置 | `any[]` | - |
| dataSource | 表格数据源 | `Array<Record<string, any>>` | - |
| rowKey | 唯一行键 | `string` | - |
| displayColumns | 要显示的列（仅显示这些列） | `string[]` | `[]` |
| loading | 加载状态 | `boolean` | `false` |
| expandable | 可展开配置 | `ExpandableProps` | - |

### AggregateKeysType

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| addkeys | 应使用简单加法求和的键 | `string[]` | - |
| addBNkeys | 应使用 BigNumber 精确计算求和的键 | `string[]` | - |
| equalKeys | 仅当所有子项值相等时才显示的键 | `string[]` | - |

### ExpandableProps

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultExpandedRowKeys | 默认展开的行键 | `string[]` | - |
| childrenColumnName | 数据中子项列的名称 | `string` | `children` |
| expandDataIndex | 展开列的数据索引 | `string` | `expand` |
| expandRowByClick | 是否通过点击任意位置展开行 | `boolean` | `false` |
| indentSize | 每级的缩进大小 | `number` | `15` |
| expandColumnWidth | 展开列的宽度 | `number` | `150` |
| expandColumnTitle | 展开列的标题 | `ReactNode` | - |
| expandIcon | 自定义展开图标渲染器 | `(isExpend: boolean, value: ReactNode, record: Record<string, any>) => ReactNode` | - |
| showExpandAll | 是否显示全部展开/收起按钮 | `boolean` | `false` |
| onExpandAll | 全部展开时的回调函数 | `() => void` | - |
| onCollapseAll | 全部收起时的回调函数 | `() => void` | - |

### AggloTreeTableHandles

通过 ref 可以访问以下方法：

| 方法名 | 说明 | 类型 |
| --- | --- | --- |
| expandAll | 展开所有行 | `() => void` |
| collapseAll | 收起所有行 | `() => void` |

## 开发

```
# 安装依赖
pnpm install

# 启动开发服务器
pnpm dev

# 构建库
pnpm build

# 构建文档
pnpm docs:build

# 启动文档开发服务器
pnpm docs:dev
```

## LICENSE

MIT
