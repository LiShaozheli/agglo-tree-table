import React, { useState, useEffect, useRef } from 'react';
import { SettingOutlined, HolderOutlined } from '@ant-design/icons';
import type { TableTheme } from '../VirtualTable/themes';
import { VirtualTableColumn, isGroupColumn, isDataColumn } from '../VirtualTable/types';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export interface ColumnManagerProps {
  /** Table columns */
  columns: VirtualTableColumn[];
  /** Callback when column configuration changes */
  onColumnChange: (columns: VirtualTableColumn[]) => void;
  /** Table theme */
  theme?: TableTheme;
  /** Position of the column manager */
  position?: 'left' | 'right';
  /** Height of the column manager */
  height?: string | number;
}

type FlattenedColumn = VirtualTableColumn & {
  depth: number;
  path: string;
  originalIndex: number;
};

interface SortableTreeItemProps {
  column: FlattenedColumn;
  theme?: TableTheme;
  toggleColumnVisibility: (dataIndex: string) => void;
  toggleParentColumnVisibility: (columnPath: string) => void;
  expandedKeys: Record<string, boolean>;
  toggleExpanded: (path: string) => void;
}

// 浅拷贝列树并保留 render / onCellClick / ReactNode 标题等不可 JSON 序列化的字段
export const cloneColumns = (columns: VirtualTableColumn[]): VirtualTableColumn[] =>
  columns.map(column => {
    if (isGroupColumn(column)) {
      return { ...column, children: cloneColumns(column.children) } as VirtualTableColumn;
    }
    return { ...column } as VirtualTableColumn;
  });

// 获取所有列（包括嵌套子列）
const extractAllColumns = (cols: VirtualTableColumn[]) => {
  const allColumns: VirtualTableColumn[] = [];
  const extract = (columns: VirtualTableColumn[]) => {
    columns.forEach(column => {
      if (isGroupColumn(column) && column.children && column.children.length > 0) {
        extract(column.children);
      } else if (isDataColumn(column)) {
        allColumns.push(column);
      }
    });
  };
  extract(cols);
  return allColumns;
};

// 扁平化列结构，用于树状显示
const flattenColumns = (columns: VirtualTableColumn[], depth = 0, parentPath: string[] = []): FlattenedColumn[] => {
  let result: FlattenedColumn[] = [];
  columns.forEach((column, index) => {
    const path = [...parentPath, String(index)].join('-');
    result.push({
      ...column,
      depth,
      path,
      originalIndex: index,
    });

    if (column.children && column.children.length > 0) {
      result = result.concat(flattenColumns(column.children, depth + 1, [...parentPath, String(index)]));
    }
  });
  return result;
};

/**
 * 将一列（连同其子树）拖拽到另一列的位置。
 * - 拖到分组列上：追加为该分组最后一个子列；
 * - 拖到叶子列上：移到该叶子所在父级中，按拖拽方向插入其前/后；
 * - 禁止把列拖进自己的后代。
 * 返回新列树；无效拖拽返回 null。
 */
export const moveColumn = (
  columns: VirtualTableColumn[],
  activePath: string,
  overPath: string
): VirtualTableColumn[] | null => {
  if (!activePath || !overPath || activePath === overPath) return null;
  if (overPath.startsWith(`${activePath}-`)) return null;

  const tree = cloneColumns(columns);
  const nodes = new Map<string, VirtualTableColumn>();
  const collect = (cols: VirtualTableColumn[], parentPath = '') => {
    cols.forEach((col, index) => {
      const path = parentPath ? `${parentPath}-${index}` : String(index);
      nodes.set(path, col);
      if ('children' in col && Array.isArray(col.children)) collect(col.children, path);
    });
  };
  collect(tree);
  const active = nodes.get(activePath);
  const over = nodes.get(overPath);
  if (!active || !over) return null;

  const activeParts = activePath.split('-').map(Number);
  let activeParent = tree;
  for (let i = 0; i < activeParts.length - 1; i += 1) {
    const parent = activeParent[activeParts[i]];
    if (!parent || !('children' in parent) || !Array.isArray(parent.children)) return null;
    activeParent = parent.children;
  }
  const activeIndex = activeParent.indexOf(active);
  if (activeIndex === -1) return null;
  activeParent.splice(activeIndex, 1);

  const findLocation = (
    arr: VirtualTableColumn[],
    target: VirtualTableColumn
  ): { parent: VirtualTableColumn[]; index: number } | null => {
    const index = arr.indexOf(target);
    if (index !== -1) return { parent: arr, index };
    for (const col of arr) {
      if ('children' in col && Array.isArray(col.children)) {
        const found = findLocation(col.children, target);
        if (found) return found;
      }
    }
    return null;
  };

  if ('children' in over && Array.isArray(over.children) && over.children.length > 0) {
    over.children.push(active);
    return tree;
  }

  const location = findLocation(tree, over);
  if (!location) return null;
  const order = flattenColumns(columns).map(col => col.path);
  const activeOrder = order.indexOf(activePath);
  const overOrder = order.indexOf(overPath);
  const insertIndex = activeOrder < overOrder ? location.index + 1 : location.index;
  location.parent.splice(insertIndex, 0, active);
  return tree;
};

const ColumnManager: React.FC<ColumnManagerProps> = ({
  columns,
  onColumnChange,
  theme,
  position = 'right',
  height,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const columnManagerRef = useRef<HTMLDivElement>(null);
  const toggleButtonRef = useRef<HTMLDivElement>(null);

  // 点击外部关闭列管理器
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (columnManagerRef.current
        && !columnManagerRef.current.contains(event.target as Node)
        && !toggleButtonRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // 列管理图标组件 - 使用 antd 的 SettingOutlined 图标
  const ColumnManagerIcon = () => (
    <SettingOutlined style={{ color: theme?.primaryColor || '#007bff', fontSize: '16px' }} />
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // 获取所有叶子节点列
  const leafColumns = extractAllColumns(columns);

  // 扁平化的列用于树状显示
  const flattenedColumns = flattenColumns(columns);

  // 处理拖拽开始事件
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;

    // 收起同级别的所有节点（具有相同深度的节点）
    const collapsedKeys = { ...expandedKeys };
    // 找到当前拖拽节点的路径
    const activePath = active.id as string;
    // 计算当前节点的深度
    const activeDepth = (activePath.match(/-/g) || []).length;

    // 收起所有具有相同深度的节点
    flattenedColumns.forEach((col: FlattenedColumn) => {
      const colDepth = (col.path.match(/-/g) || []).length;
      // 如果节点深度与当前拖拽节点相同，且有子节点，则收起它
      if (colDepth === activeDepth && col.children && col.children.length > 0) {
        collapsedKeys[col.path] = false;
      }
    });

    setExpandedKeys(collapsedKeys);
  };

  // 处理列重新排序（支持改变父子级关系）
  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;

    if (!over) return;

    // 这里可以实现更复杂的拖拽逻辑，例如改变父子级关系
    // 当前实现保持原有的列交换逻辑
  };

  // 处理拖拽结束事件
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const newColumns = moveColumn(columns, String(active.id), String(over.id));
      if (newColumns) onColumnChange(newColumns);
    }

    // 恢复展开状态
    const restoredKeys: Record<string, boolean> = {};
    flattenedColumns.forEach((col: FlattenedColumn) => {
      if (col.children && col.children.length > 0) {
        restoredKeys[col.path] = true;
      }
    });
    setExpandedKeys(restoredKeys);
  };

  // 切换列可见性
  const toggleColumnVisibility = (dataIndex: string) => {
    // 拷贝列树以避免直接修改原始数据，同时保留 render / ReactNode 等字段
    const newColumns = cloneColumns(columns);

    // 递归查找并更新列的可见性
    const updateColumnVisibility = (cols: VirtualTableColumn[]) => {
      cols.forEach(col => {
        if (col.children && col.children.length > 0) {
          updateColumnVisibility(col.children);
        }
        // 无论是否有子列，只要 dataIndex 匹配就切换可见性
        if (col.dataIndex === dataIndex) {
          // 正确切换 visible 属性
          // 如果 visible 属性为 undefined，默认是可见的 (true)
          // 如果 visible 属性为 true，切换为 false (隐藏)
          // 如果 visible 属性为 false，切换为 true (显示)
          col.visible = !(col.visible !== false);
        }
      });
    };

    updateColumnVisibility(newColumns);
    onColumnChange(newColumns);
  };

  // 切换父级列及其所有子列的可见性
  const toggleParentColumnVisibility = (columnPath: string) => {
    const newColumns = cloneColumns(columns);

    // 根据路径找到对应的列
    const pathParts = columnPath.split('-').map(Number);
    let targetColumn: any = newColumns[pathParts[0]];

    for (let i = 1; i < pathParts.length; i++) {
      if (targetColumn && targetColumn.children) {
        targetColumn = targetColumn.children[pathParts[i]];
      } else {
        targetColumn = null;
        break;
      }
    }

    if (targetColumn) {
      // 计算新的可见性状态
      const newVisibleState = !(targetColumn.visible !== false);

      // 设置目标列的新可见性状态
      targetColumn.visible = newVisibleState;

      // 如果有子列，也一并设置它们的可见性状态
      const updateChildrenVisibility = (cols: VirtualTableColumn[]) => {
        cols.forEach(col => {
          col.visible = newVisibleState;
          if (col.children && col.children.length > 0) {
            updateChildrenVisibility(col.children);
          }
        });
      };

      if (targetColumn.children?.length > 0) {
        updateChildrenVisibility(targetColumn.children);
      }

      onColumnChange(newColumns);
    }
  };

  // 切换所有列可见性
  const toggleAllColumns = (isVisible: boolean) => {
    const newColumns = cloneColumns(columns);

    // 递归更新所有列的可见性
    const updateAllColumnsVisibility = (cols: VirtualTableColumn[]) => {
      cols.forEach(col => {
        if (col.children && col.children.length > 0) {
          updateAllColumnsVisibility(col.children);
        } else {
          col.visible = isVisible;
        }
      });
    };

    updateAllColumnsVisibility(newColumns);
    onColumnChange(newColumns);
  };

  // 切换展开状态
  const toggleExpanded = (path: string) => {
    setExpandedKeys(prev => ({
      ...prev,
      [path]: !prev[path]
    }));
  };
  const togglePanel = () => setIsOpen(open => !open);

  return (
    <>
      {/* 展开/收起按钮 */}
      <div
        ref={toggleButtonRef}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        aria-label={isOpen ? '收起列管理' : '展开列管理'}
        onClick={(e) => {
          e.stopPropagation();
          togglePanel();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            togglePanel();
          }
        }}
        style={{
          background: theme?.headerBgColor || '#ffffff',
          border: `1px solid ${theme?.borderColor || '#d9d9d9'}`,
          borderTop: theme?.showRowBorders ? `1px solid ${theme?.rowBorderColor || theme?.borderColor || '#d9d9d9'}` : 'none',
          borderBottom: theme?.showRowBorders ? `1px solid ${theme?.rowBorderColor || theme?.borderColor || '#d9d9d9'}` : 'none',
          borderLeft: position === 'left' ? undefined : 'none',
          borderRight: position === 'right' ? undefined : 'none',
          padding: '8px 4px',
          color: theme?.headerTextColor || theme?.bodyTextColor || '#000000',
          cursor: 'pointer',
          transition: 'all 0.3s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          width: '24px',
          writingMode: 'vertical-lr',
          textOrientation: 'mixed',
          userSelect: 'none',
          backgroundColor: theme?.headerBgColor || '#f0f0f0', // 使用更明显的背景色
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = theme?.rowHoverBgColor || '#e0e0e0'; // 使用更明显的悬停色
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = theme?.headerBgColor || '#f0f0f0'; // 恢复到背景色而不是白色
        }}
        title={isOpen ? '收起列管理' : '展开列管理'}
      >
        <div style={{
          alignItems: 'center',
        }}>
          <ColumnManagerIcon />
          <span style={{ marginTop: '8px' }}>列管理</span>
        </div>
      </div>

      {/* 列管理面板 */}
      {isOpen && (
        <div
          ref={columnManagerRef}
          style={{
            backgroundColor: theme?.bodyBgColor || '#ffffff',
            border: `1px solid ${theme?.borderColor || '#d9d9d9'}`,
            borderLeft: position === 'left' ?
              (theme?.showColumnBorders ? `1px solid ${theme?.columnBorderColor || theme?.borderColor || '#d9d9d9'}` : undefined) :
              undefined,
            borderRight: position === 'right' ?
              (theme?.showColumnBorders ? `1px solid ${theme?.columnBorderColor || theme?.borderColor || '#d9d9d9'}` : undefined) :
              undefined,
            borderTop: 'none',
            borderBottom: 'none',
            zIndex: 5,  // 降低 z-index 值，避免遮挡 dumi 菜单栏
            display: 'flex',
            flexDirection: 'column',
            height,
            minWidth: '200px',
          }}
        >
          {/* 全选/取消全选 */}
          <div
            style={{
              padding: '8px 12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              fontSize: '13px',
              borderBottom: `1px solid ${theme?.borderColor || '#d9d9d9'}`,
              color: theme?.headerTextColor || theme?.bodyTextColor || '#000000',
            }}
            onClick={(e) => {
              e.stopPropagation();
              // 检查是否所有列都可见
              const allVisible = leafColumns.every(col => col.visible !== false);
              toggleAllColumns(!allVisible);
            }}
          >
            <input
              type="checkbox"
              aria-label="全选或取消全选所有列"
              checked={leafColumns.every(col => col.visible !== false)}
              onChange={(e) => {
                e.stopPropagation();
                toggleAllColumns(e.target.checked);
              }}
              style={{
                marginRight: '8px',
              }}
            />
            <span>全选/取消全选</span>
          </div>

          {/* 列列表 - 树状结构 */}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={flattenedColumns.map((col: FlattenedColumn) => col.path)}
              strategy={verticalListSortingStrategy}
            >
              <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '4px 0'
              }}>
                {flattenedColumns.map((column: FlattenedColumn) => (
                  <SortableTreeItem
                    key={column.path}
                    column={column}
                    theme={theme}
                    toggleColumnVisibility={toggleColumnVisibility}
                    toggleParentColumnVisibility={toggleParentColumnVisibility}
                    expandedKeys={expandedKeys}
                    toggleExpanded={toggleExpanded}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}
    </>
  );
};


// 树状结构的可排序项组件
const SortableTreeItem = ({
  column,
  theme,
  toggleColumnVisibility,
  toggleParentColumnVisibility,
  expandedKeys,
  toggleExpanded
}: SortableTreeItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.path });

  const style = {
    transform: CSS.Transform.toString(transform),
    padding: '6px 12px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    fontSize: '13px',
    color: theme?.bodyTextColor || '#000000',
    backgroundColor: isDragging ? (theme?.rowHoverBgColor || '#f5f5f5') : 'transparent',
    zIndex: isDragging ? 1 : 'auto',
    position: 'relative' as const,
    opacity: isDragging ? 0.5 : 1,
    paddingLeft: `${12 + column.depth * 20}px`, // 根据深度增加左边距以显示层级关系
  };

  // 检查是否应该显示该列（父级都展开时才显示）
  const isVisible = (): boolean => {
    const pathParts = column.path.split('-');
    for (let i = 0; i < pathParts.length - 1; i++) {
      const parentPath = pathParts.slice(0, i + 1).join('-');
      if (expandedKeys[parentPath] === false) {
        return false;
      }
    }
    return true;
  };

  // 如果不应该显示，则返回null
  if (!isVisible()) {
    return null;
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      onMouseEnter={(e) => {
        if (!isDragging) {
          e.currentTarget.style.backgroundColor = theme?.rowHoverBgColor || '#f5f5f5';
        }
      }}
      onMouseLeave={(e) => {
        if (!isDragging) {
          e.currentTarget.style.backgroundColor = 'transparent';
        }
      }}
    >
      <div
        {...listeners}
        style={{
          marginRight: '8px',
          cursor: 'grab',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '20px',
          height: '16px',
        }}
      >
        <HolderOutlined style={{ color: theme?.bodyTextColor || '#666' }} />
      </div>
      {column.children && column.children.length > 0 ? (
        // 父级列显示展开/收起图标
        <span
          role="button"
          tabIndex={0}
          aria-expanded={Boolean(expandedKeys[column.path])}
          aria-label={expandedKeys[column.path] ? '收起列分组' : '展开列分组'}
          style={{ marginRight: '8px', cursor: 'pointer' }}
          onClick={(e) => {
            e.stopPropagation();
            toggleExpanded(column.path);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              toggleExpanded(column.path);
            }
          }}
        >
          {expandedKeys[column.path] ? '📂' : '📁'}
        </span>
      ) : (
        // 叶子列显示文件图标
        <span style={{ marginRight: '8px' }}>📄</span>
      )}
      <input
        type="checkbox"
        aria-label={`切换列 ${typeof column.title === 'string' ? column.title : column.path} 可见性`}
        checked={column.visible !== false}
        onChange={(e) => {
          e.stopPropagation();
          if (column.children && column.children.length > 0) {
            toggleParentColumnVisibility(column.path);
          } else if (column.dataIndex) {
            toggleColumnVisibility(column.dataIndex);
          }
        }}
        style={{
          marginRight: '8px',
        }}
      />
      <span
        onClick={(e) => {
          e.stopPropagation();
          if (column.children && column.children.length > 0) {
            toggleParentColumnVisibility(column.path);
          } else if (column.dataIndex) {
            toggleColumnVisibility(column.dataIndex);
          }
        }}
      >
        {column.title}
      </span>
    </div>
  );
};

export default ColumnManager;
