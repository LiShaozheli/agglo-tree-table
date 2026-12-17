# Changelog

## Unreleased

### Fixed

- `addBNkeys` 聚合改为全流程 BigNumber 累加，最终返回精确十进制字符串，不再在每一步转成 JS `number` 导致大额或小数精度丢失。
- `addkeys` 先把值转换为有限数值再相加，避免数字字符串被拼接；非数值/空值按 0 处理。
- `equalKeys` 正确处理首个值为 `null` / `undefined` 的情况；只有所有子项严格相等时才显示值，否则显示空字符串。
- 分组改为每层 Map 索引（O(n × 分组层级)），不再对每组重复扫描整个列表；分组行 key 由完整分组路径生成，稳定且区分 `undefined` / `null` 等值。
- 聚合过程不修改输入行或输入树；排序不再使用恒返回 1 的默认比较器。
- `AggloTreeTable` 的 `processedDataSource` 改为 `useMemo` 直接派生，避免首屏空表闪烁与多余渲染；`columns`、`groupKeys`、`AggregateKeys` 属性变化会正确同步，内联数组/对象引用变化不会重置本地状态。
- `VirtualTable` 用户拖拽后的列宽在展开、收起、全部展开/收起和容器尺寸变化后保持；展开 key 统一归一化为字符串，数据变化后失效的 key 不再影响展开图标和行渲染。
- `ColumnManager` 切换列可见性时不再使用 `JSON.parse(JSON.stringify(columns))`，保留 `render`、`onCellClick`、ReactNode 标题等不可序列化字段；行 hover 改用 CSS 变量，不再直接修改 DOM style。

### Added

- 导出纯函数 `buildGroupedTree`、`aggregateTree`、`buildAggregatedTree` 及类型 `DataTreeType`、`AggregateKeysConfig`、`TreeSort`、`VirtualTableColumn`；`TreeClass` 保留为兼容包装并新增 `createTreeData` 拼写。
- 引入 Vitest + Testing Library 单元测试（17 个测试），覆盖聚合精度/边界、分组稳定性、列配置同步、展开 key 归一化与列宽保持。
- `typecheck` 脚本、`vitest.config.ts`、`packageManager` / `engines` 字段、库 `exports` 映射；修正 `main` 指向 `dist/index.cjs.js`，构建输出 `dist/index.es.js`、`dist/index.cjs.js`、`dist/index.d.ts`、`dist/style.css`。
- README 补充“设计思想：由数据推导视图”、纯函数 API、测试说明，并移除未实现的 `displayColumns` 属性描述。
- pnpm lockfile 升级到 v9，移除过期的 `yarn.lock`；构建外部化运行时依赖并关闭 `publicDir` 拷贝。

## 1.0.4

- 上一发布版本（README 中记录的功能与示例）。
