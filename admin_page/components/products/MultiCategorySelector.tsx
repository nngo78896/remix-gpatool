/**
 * @file admin_page/components/products/MultiCategorySelector.tsx
 * @description Bộ chọn nhiều danh mục dạng cây phân cấp có ô tick checkbox, tìm kiếm nhanh
 * và tạo danh mục con ngay trong form thêm/sửa hoặc màn hình upload sản phẩm.
 */

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FolderPlus, Search, X } from 'lucide-react';
import { AdminCategory } from '../../types/admin';
import { normalizeTextVN } from '../../utils/formatters';

interface MultiCategorySelectorProps {
  categories: AdminCategory[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  onQuickCreateCategory?: (name: string, parentId: string | null) => Promise<AdminCategory | null>;
  productCounts?: Map<string, number>;
  label?: string;
  helperText?: string;
  maxHeightClass?: string;
}

interface TreeNode {
  category: AdminCategory;
  children: TreeNode[];
}

export const MultiCategorySelector: React.FC<MultiCategorySelectorProps> = ({
  categories,
  selectedIds,
  onChange,
  onQuickCreateCategory,
  productCounts,
  label = 'Danh mục sản phẩm (tick chọn một hoặc nhiều vị trí hiển thị)',
  helperText = 'Ví dụ: Tick chọn cả danh mục gốc "Dụng cụ dùng pin" và danh mục con "Máy khoan pin 12V" để sản phẩm xuất hiện ở nhiều nơi.',
  maxHeightClass = 'max-h-64',
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickParentId, setQuickParentId] = useState<string>('');
  const [creating, setCreating] = useState(false);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const treeRoots = useMemo<TreeNode[]>(() => {
    const byParent = new Map<string | null, AdminCategory[]>();
    for (const c of categories) {
      const key = c.parentId ?? null;
      byParent.set(key, [...(byParent.get(key) ?? []), c]);
    }
    for (const list of byParent.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    }

    const visited = new Set<string>();
    const buildNodes = (parentId: string | null): TreeNode[] => {
      const list = byParent.get(parentId) ?? [];
      return list
        .filter((c) => {
          if (visited.has(c.id)) return false;
          visited.add(c.id);
          return true;
        })
        .map((c) => ({
          category: c,
          children: buildNodes(c.id),
        }));
    };

    const roots = buildNodes(null);
    const orphans = categories
      .filter((c) => !visited.has(c.id))
      .map((c) => ({ category: c, children: [] }));
    return [...roots, ...orphans];
  }, [categories]);

  const normalizedQuery = normalizeTextVN(searchTerm);

  const filterTree = (nodes: TreeNode[]): TreeNode[] => {
    if (!normalizedQuery) return nodes;
    const result: TreeNode[] = [];
    for (const node of nodes) {
      const filteredChildren = filterTree(node.children);
      const selfMatches = normalizeTextVN(
        `${node.category.name} ${node.category.slug}`
      ).includes(normalizedQuery);
      if (selfMatches || filteredChildren.length > 0) {
        result.push({
          category: node.category,
          children: selfMatches && filteredChildren.length === 0 ? node.children : filteredChildren,
        });
      }
    }
    return result;
  };

  const visibleRoots = useMemo(
    () => filterTree(treeRoots),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [treeRoots, normalizedQuery]
  );

  const branchHasSelected = (node: TreeNode): boolean => {
    if (selectedIds.includes(node.category.id)) return true;
    return node.children.some(branchHasSelected);
  };

  const toggleId = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const missingAncestorIds = useMemo(() => {
    const missing = new Set<string>();
    const selectedSet = new Set(selectedIds);
    for (const id of selectedIds) {
      let curr = categoryById.get(id);
      const visited = new Set<string>();
      while (curr?.parentId) {
        if (visited.has(curr.parentId)) break;
        visited.add(curr.parentId);
        if (!selectedSet.has(curr.parentId) && categoryById.has(curr.parentId)) {
          missing.add(curr.parentId);
        }
        curr = categoryById.get(curr.parentId);
      }
    }
    return Array.from(missing);
  }, [selectedIds, categoryById]);

  const handleIncludeAncestors = () => {
    if (missingAncestorIds.length === 0) return;
    onChange(Array.from(new Set([...selectedIds, ...missingAncestorIds])));
  };

  const handleExpandAll = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    for (const c of categories) {
      next[c.id] = expand;
    }
    setExpandedIds(next);
  };

  const handleQuickCreate = async () => {
    if (!onQuickCreateCategory || !quickName.trim()) return;
    setCreating(true);
    try {
      const created = await onQuickCreateCategory(
        quickName.trim(),
        quickParentId || null
      );
      if (created) {
        onChange(Array.from(new Set([...selectedIds, created.id])));
        if (quickParentId) {
          setExpandedIds((prev) => ({ ...prev, [quickParentId]: true }));
        }
        setQuickName('');
        setQuickAddOpen(false);
      }
    } finally {
      setCreating(false);
    }
  };

  const renderNode = (node: TreeNode, depth: number) => {
    const { category, children } = node;
    const isChecked = selectedIds.includes(category.id);
    const hasChildren = children.length > 0;
    const isExpanded =
      Boolean(normalizedQuery) ||
      (expandedIds[category.id] !== undefined
        ? expandedIds[category.id]
        : depth === 0 && branchHasSelected(node));
    const indentClass =
      depth === 0
        ? 'pl-1.5 sm:pl-2'
        : depth === 1
          ? 'pl-4 sm:pl-6'
          : depth === 2
            ? 'pl-7 sm:pl-10'
            : 'pl-10 sm:pl-14';

    return (
      <div key={category.id} className="select-none">
        <div
          className={`flex items-center gap-1.5 rounded-lg pr-2 py-1.5 transition-colors ${indentClass} ${
            isChecked ? 'bg-[#FEF2F2]/80' : 'hover:bg-[#F4F4F5]'
          }`}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() =>
                setExpandedIds((prev) => ({ ...prev, [category.id]: !isExpanded }))
              }
              aria-label={isExpanded ? 'Thu gọn nhánh' : 'Mở rộng nhánh'}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#71717A] hover:bg-white hover:text-[#0A0A0A] cursor-pointer"
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span className="inline-block h-5 w-5 shrink-0" />
          )}

          <label className="flex flex-1 cursor-pointer items-center gap-2 min-w-0">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={() => toggleId(category.id)}
              className="h-4 w-4 shrink-0 rounded accent-[#DC2626] cursor-pointer"
            />
            <span
              className={`truncate text-xs ${
                category.level === 1
                  ? 'font-semibold text-[#0A0A0A]'
                  : isChecked
                    ? 'font-semibold text-[#B91C1C]'
                    : 'font-medium text-[#3F3F46]'
              }`}
            >
              {category.name}
            </span>
            {category.level === 1 && (
              <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#52525B]">
                Danh mục gốc
              </span>
            )}
            {hasChildren && (
              <span className="shrink-0 text-[10px] text-[#A1A1AA]">
                ({children.length})
              </span>
            )}
            {productCounts && (
              <span className="ml-auto shrink-0 text-[10px] text-[#71717A] tabular-nums">
                {productCounts.get(category.id) ?? 0} SP
              </span>
            )}
          </label>
        </div>

        {hasChildren && isExpanded && (
          <div className="space-y-0.5">
            {children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 sm:p-3.5 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-[#0A0A0A]">{label}</div>
          {helperText && (
            <p className="mt-0.5 text-[11px] text-[#71717A]">{helperText}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {missingAncestorIds.length > 0 && (
            <button
              type="button"
              onClick={handleIncludeAncestors}
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2 py-1 text-[11px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
            >
              + Chọn kèm danh mục cha ({missingAncestorIds.length})
            </button>
          )}
          {onQuickCreateCategory && (
            <button
              type="button"
              onClick={() => {
                setQuickParentId(
                  selectedIds.find((id) => categoryById.get(id)?.level === 1) ??
                    categories.find((c) => c.level === 1)?.id ??
                    ''
                );
                setQuickAddOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D8] bg-white px-2 py-1 text-[11px] font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5 text-[#DC2626]" />
              <span>Thêm danh mục</span>
            </button>
          )}
        </div>
      </div>

      {/* Các thẻ danh mục đã tick */}
      <div className="flex flex-wrap items-center gap-1.5">
        {selectedIds.length === 0 ? (
          <span className="text-[11px] italic text-[#A1A1AA]">
            Chưa chọn danh mục nào — hãy tick vào một hoặc nhiều ô bên dưới.
          </span>
        ) : (
          selectedIds.map((id) => {
            const cat = categoryById.get(id);
            const displayName = cat?.name ?? id;
            const isRoot = cat?.level === 1;
            return (
              <span
                key={id}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  isRoot
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                    : 'border-[#E4E4E7] bg-white text-[#0A0A0A]'
                }`}
              >
                <span>{displayName}</span>
                <button
                  type="button"
                  onClick={() => toggleId(id)}
                  aria-label={`Bỏ chọn ${displayName}`}
                  className="rounded p-0.5 hover:bg-black/5 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })
        )}
      </div>

      {/* Form tạo nhanh danh mục con */}
      {quickAddOpen && onQuickCreateCategory && (
        <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#D4D4D8] bg-white p-2.5 sm:grid-cols-12">
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder="Tên danh mục mới (VD: Máy khoan pin 12V)..."
            className="h-8 rounded-md border border-[#D4D4D8] px-2.5 text-xs sm:col-span-5"
          />
          <select
            value={quickParentId}
            onChange={(e) => setQuickParentId(e.target.value)}
            className="h-8 rounded-md border border-[#D4D4D8] px-2 text-xs sm:col-span-5"
          >
            <option value="">Cấp 1 (Danh mục gốc)</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.level > 1 ? `${'— '.repeat(Math.min(5, c.level - 1))}${c.name}` : c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={creating || !quickName.trim()}
            onClick={handleQuickCreate}
            className="h-8 rounded-md bg-[#DC2626] px-3 text-xs font-medium text-white hover:bg-[#B91C1C] disabled:opacity-50 sm:col-span-2 cursor-pointer"
          >
            {creating ? 'Đang tạo...' : 'Tạo & chọn'}
          </button>
        </div>
      )}

      {/* Thanh tìm kiếm & nút mở rộng/thu gọn */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full min-w-0 sm:flex-1 sm:min-w-[180px]">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm danh mục (VD: dụng cụ dùng pin, 12v, máy mài...)"
            className="h-8 w-full rounded-lg border border-[#D4D4D8] bg-white pr-2.5 pl-8 text-xs focus:border-[#DC2626] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => handleExpandAll(true)}
          className="h-8 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-[11px] font-medium text-[#52525B] hover:text-[#0A0A0A] cursor-pointer"
        >
          Mở hết
        </button>
        <button
          type="button"
          onClick={() => handleExpandAll(false)}
          className="h-8 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-[11px] font-medium text-[#52525B] hover:text-[#0A0A0A] cursor-pointer"
        >
          Thu gọn
        </button>
      </div>

      {/* Cây checkbox danh mục */}
      <div
        className={`${maxHeightClass} overflow-y-auto rounded-lg border border-[#E4E4E7] bg-white p-1.5 space-y-0.5`}
      >
        {visibleRoots.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#71717A]">
            Không tìm thấy danh mục phù hợp với từ khóa “{searchTerm}”.
          </div>
        ) : (
          visibleRoots.map((root) => renderNode(root, 0))
        )}
      </div>
    </div>
  );
};
