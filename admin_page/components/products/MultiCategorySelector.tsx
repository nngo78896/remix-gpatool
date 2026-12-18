/**
 * @file admin_page/components/products/MultiCategorySelector.tsx
 * @description Bộ chọn danh mục nhiều cấp tối giản, trực quan:
 * - Chọn danh mục cháu/con tự động liên kết với danh mục con & danh mục cha trong cùng nhánh.
 * - Cho phép chọn thêm nhiều danh mục cha khác (đa nhánh) trên cùng một cây.
 * - Hiển thị tóm tắt theo chuỗi nhánh gọn gàng, hỗ trợ chọn danh mục chính & tạo nhanh danh mục mới.
 */

import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Search,
  Star,
  X,
} from 'lucide-react';
import { AdminCategory } from '../../types/admin';
import { normalizeTextVN } from '../../utils/formatters';

interface MultiCategorySelectorProps {
  categories: AdminCategory[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  primaryCategoryId?: string;
  onPrimaryChange?: (nextPrimaryId: string) => void;
  onSelectionChange?: (nextIds: string[], nextPrimaryId: string) => void;
  canonicalUrlPreview?: string;
  onQuickCreateCategory?: (
    name: string,
    parentId: string | null
  ) => Promise<AdminCategory | null>;
  productCounts?: Map<string, number>;
  label?: string;
  helperText?: string;
  maxHeightClass?: string;
  autoIncludeAncestors?: boolean;
}

interface TreeNode {
  category: AdminCategory;
  children: TreeNode[];
}

interface FlatTreeItem {
  category: AdminCategory;
  depth: number;
  path: string;
}

export const MultiCategorySelector: React.FC<MultiCategorySelectorProps> = ({
  categories,
  selectedIds,
  onChange,
  primaryCategoryId,
  onPrimaryChange,
  onSelectionChange,
  canonicalUrlPreview,
  onQuickCreateCategory,
  productCounts,
  label = 'Danh mục hiển thị *',
  helperText = 'Chọn danh mục cháu/con sẽ tự liên kết cấp cha trong cùng nhánh; có thể tick thêm nhiều danh mục cha khác và bấm ngôi sao để chọn danh mục chính.',
  maxHeightClass = 'max-h-60',
  autoIncludeAncestors = true,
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

  const childrenByParentId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const c of categories) {
      if (!c.parentId) continue;
      map.set(c.parentId, [...(map.get(c.parentId) ?? []), c.id]);
    }
    return map;
  }, [categories]);

  const getAncestorIds = (catId: string): string[] => {
    const ancestors: string[] = [];
    const visited = new Set<string>([catId]);
    let curr = categoryById.get(catId);
    while (curr?.parentId) {
      if (visited.has(curr.parentId)) break;
      visited.add(curr.parentId);
      if (categoryById.has(curr.parentId)) {
        ancestors.unshift(curr.parentId);
      }
      curr = categoryById.get(curr.parentId);
    }
    return ancestors;
  };

  const getDescendantIds = (catId: string): string[] => {
    const descendants: string[] = [];
    const stack = [...(childrenByParentId.get(catId) ?? [])];
    const visited = new Set<string>([catId]);
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (visited.has(current)) continue;
      visited.add(current);
      descendants.push(current);
      for (const childId of childrenByParentId.get(current) ?? []) {
        if (!visited.has(childId)) stack.push(childId);
      }
    }
    return descendants;
  };

  const getPathLabel = (catId: string): string => {
    const names: string[] = [];
    const visited = new Set<string>();
    let curr = categoryById.get(catId);
    while (curr && !visited.has(curr.id)) {
      visited.add(curr.id);
      names.unshift(curr.name);
      curr = curr.parentId ? categoryById.get(curr.parentId) : undefined;
    }
    return names.join(' › ') || catId;
  };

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

  const orderedFlatTree = useMemo<FlatTreeItem[]>(() => {
    const list: FlatTreeItem[] = [];
    const walk = (nodes: TreeNode[], depth: number) => {
      for (const node of nodes) {
        list.push({
          category: node.category,
          depth,
          path: getPathLabel(node.category.id),
        });
        walk(node.children, depth + 1);
      }
    };
    walk(treeRoots, 0);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeRoots, categoryById]);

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
          children:
            selfMatches && filteredChildren.length === 0 ? node.children : filteredChildren,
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

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const branchHasSelected = (node: TreeNode): boolean => {
    if (selectedSet.has(node.category.id)) return true;
    return node.children.some(branchHasSelected);
  };

  const hasSelectedDescendant = (catId: string): boolean => {
    const directChildren = childrenByParentId.get(catId) ?? [];
    for (const childId of directChildren) {
      if (selectedSet.has(childId) || hasSelectedDescendant(childId)) {
        return true;
      }
    }
    return false;
  };

  const resolveSmartPrimary = (nextIds: string[], newlyAddedId?: string): string => {
    if (nextIds.length === 0) return '';
    // Giữ nguyên danh mục chính mà người dùng đã chọn nếu vẫn còn trong danh sách
    if (primaryCategoryId && nextIds.includes(primaryCategoryId)) {
      return primaryCategoryId;
    }
    if (newlyAddedId && nextIds.includes(newlyAddedId)) {
      return newlyAddedId;
    }
    const deepest = nextIds
      .map((id) => categoryById.get(id))
      .filter((c): c is AdminCategory => Boolean(c))
      .sort((a, b) => b.level - a.level)[0];
    return deepest?.id ?? nextIds[0];
  };

  const emitSelection = (nextIds: string[], nextPrimary: string) => {
    if (onSelectionChange) {
      onSelectionChange(nextIds, nextPrimary);
      return;
    }
    onChange(nextIds);
    if (onPrimaryChange && nextPrimary !== (primaryCategoryId ?? '')) {
      onPrimaryChange(nextPrimary);
    }
  };

  const emitPrimaryOnly = (nextPrimary: string) => {
    if (onSelectionChange) {
      const mergedIds =
        nextPrimary && !selectedSet.has(nextPrimary)
          ? [...selectedIds, nextPrimary]
          : selectedIds;
      onSelectionChange(mergedIds, nextPrimary);
      return;
    }
    onPrimaryChange?.(nextPrimary);
  };

  const toggleId = (id: string) => {
    if (selectedSet.has(id)) {
      // Bỏ chọn danh mục cha sẽ bỏ luôn các danh mục con/cháu nằm trong nhánh đó
      const descendantSet = new Set(getDescendantIds(id));
      const nextIds = selectedIds.filter((item) => item !== id && !descendantSet.has(item));
      const nextPrimary =
        primaryCategoryId === id ||
        descendantSet.has(primaryCategoryId ?? '') ||
        !nextIds.includes(primaryCategoryId ?? '')
          ? resolveSmartPrimary(nextIds)
          : (primaryCategoryId ?? '');
      emitSelection(nextIds, nextPrimary);
    } else {
      const ancestors = autoIncludeAncestors ? getAncestorIds(id) : [];
      const nextIds = Array.from(new Set([...selectedIds, ...ancestors, id]));
      const nextPrimary = resolveSmartPrimary(nextIds, id);
      emitSelection(nextIds, nextPrimary);
      if (ancestors.length > 0) {
        setExpandedIds((prev) => {
          const updated = { ...prev };
          for (const aid of ancestors) updated[aid] = true;
          return updated;
        });
      }
    }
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
        const ancestors =
          autoIncludeAncestors && quickParentId
            ? [...getAncestorIds(quickParentId), quickParentId]
            : [];
        const nextIds = Array.from(new Set([...selectedIds, ...ancestors, created.id]));
        const nextPrimary =
          primaryCategoryId && nextIds.includes(primaryCategoryId)
            ? primaryCategoryId
            : created.id;
        emitSelection(nextIds, nextPrimary);
        if (ancestors.length > 0) {
          setExpandedIds((prev) => {
            const updated = { ...prev };
            for (const aid of ancestors) updated[aid] = true;
            return updated;
          });
        }
        setQuickName('');
        setQuickAddOpen(false);
      }
    } finally {
      setCreating(false);
    }
  };

  // Chỉ hiển thị các nhánh đích (danh mục sâu nhất đã chọn trên từng nhánh + mục chính nếu là cấp cha)
  // giúp người dùng thấy ngay chuỗi "Cha › Con › Cháu" và các "Danh mục cha khác" mà không bị rối.
  const selectedBranchEndpoints = useMemo(() => {
    const endpoints = selectedIds.filter(
      (id) => !hasSelectedDescendant(id) || id === primaryCategoryId
    );
    return endpoints
      .map((id) => ({
        id,
        cat: categoryById.get(id),
        path: getPathLabel(id),
      }))
      .sort((a, b) => {
        if (a.id === primaryCategoryId) return -1;
        if (b.id === primaryCategoryId) return 1;
        return (b.cat?.level ?? 1) - (a.cat?.level ?? 1);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, primaryCategoryId, categoryById, childrenByParentId]);

  const renderNode = (node: TreeNode, depth: number) => {
    const { category, children } = node;
    const isChecked = selectedSet.has(category.id);
    const isPrimary = primaryCategoryId === category.id;
    const isAutoLinkedAncestor = isChecked && hasSelectedDescendant(category.id);
    const hasChildren = children.length > 0;
    const isExpanded =
      Boolean(normalizedQuery) ||
      (expandedIds[category.id] !== undefined
        ? expandedIds[category.id]
        : branchHasSelected(node));
    const indentPx = Math.min(4, depth) * 18 + 6;

    return (
      <div key={category.id} className="select-none">
        <div
          style={{ paddingLeft: `${indentPx}px` }}
          className={`flex items-center gap-1.5 rounded-lg pr-2.5 py-1.5 transition-colors ${
            isChecked ? 'bg-[#FEF2F2]/70' : 'hover:bg-[#F8FAFC]'
          }`}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() =>
                setExpandedIds((prev) => ({ ...prev, [category.id]: !isExpanded }))
              }
              aria-label={isExpanded ? 'Thu gọn nhánh' : 'Mở rộng nhánh'}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#64748B] hover:bg-white hover:text-[#0F172A] cursor-pointer"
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
              className="h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#DC2626] cursor-pointer"
            />
            <span
              className={`truncate text-xs ${
                isPrimary
                  ? 'font-semibold text-[#B91C1C]'
                  : category.level === 1
                    ? 'font-semibold text-[#0F172A]'
                    : isChecked
                      ? 'font-medium text-[#0F172A]'
                      : 'text-[#334155]'
              }`}
            >
              {category.name}
            </span>
            {isAutoLinkedAncestor && !isPrimary && (
              <span className="shrink-0 text-[10px] font-normal text-[#64748B]">
                · Tự liên kết
              </span>
            )}
          </label>

          {isChecked && (onPrimaryChange || onSelectionChange) && (
            <button
              type="button"
              onClick={() => emitPrimaryOnly(category.id)}
              title={isPrimary ? 'Đang là danh mục chính' : 'Đặt làm danh mục chính'}
              className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                isPrimary
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#64748B] hover:bg-white hover:text-[#DC2626]'
              }`}
            >
              <Star className={`h-2.5 w-2.5 ${isPrimary ? 'fill-white' : ''}`} />
              <span>{isPrimary ? 'Chính' : 'Đặt chính'}</span>
            </button>
          )}

          {productCounts && (
            <span className="shrink-0 text-[11px] text-[#94A3B8] tabular-nums">
              {productCounts.get(category.id) ?? 0}
            </span>
          )}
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
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[#0F172A]">{label}</span>
        {onQuickCreateCategory && (
          <button
            type="button"
            onClick={() => {
              const preferredParent =
                primaryCategoryId ||
                selectedIds.find((id) => (categoryById.get(id)?.level ?? 1) >= 1) ||
                '';
              setQuickParentId(preferredParent);
              setQuickAddOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>{quickAddOpen ? 'Đóng tạo nhanh' : '+ Tạo nhanh danh mục'}</span>
          </button>
        )}
      </div>

      {/* Form tạo nhanh gọn 1 dòng */}
      {quickAddOpen && onQuickCreateCategory && (
        <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 sm:grid-cols-12">
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleQuickCreate();
              }
            }}
            placeholder="Tên danh mục mới (VD: Máy hàn MIG không dây)..."
            className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs sm:col-span-5 focus:border-[#DC2626] focus:outline-none"
          />
          <select
            value={quickParentId}
            onChange={(e) => setQuickParentId(e.target.value)}
            className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs sm:col-span-5"
          >
            <option value="">Cấp 1 (Danh mục cha gốc)</option>
            {orderedFlatTree.map(({ category: c, depth }) => (
              <option key={c.id} value={c.id}>
                {`${'\u00A0\u00A0'.repeat(depth * 2)}${depth > 0 ? '↳ ' : ''}${c.name} (Cấp ${c.level})`}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={creating || !quickName.trim()}
            onClick={handleQuickCreate}
            className="h-8 rounded-lg bg-[#DC2626] px-3 text-xs font-medium text-white hover:bg-[#B91C1C] disabled:opacity-50 sm:col-span-2 cursor-pointer"
          >
            {creating ? 'Đang tạo...' : 'Tạo & chọn'}
          </button>
        </div>
      )}

      {/* Khối chính: Thanh tìm + Tóm tắt chuỗi đã chọn + Cây danh mục */}
      <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
        {/* Tìm kiếm */}
        <div className="relative border-b border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2">
          <Search className="pointer-events-none absolute top-1/2 left-5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm nhanh danh mục (VD: máy hàn mig, dùng pin, 20v...)"
            className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-white pr-3 pl-8 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#DC2626] focus:outline-none"
          />
        </div>

        {/* Danh mục & Nhánh đã liên kết */}
        {selectedBranchEndpoints.length > 0 && (
          <div className="border-b border-[#E2E8F0] bg-white px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
              <span>
                Đã chọn <strong className="text-[#0F172A]">{selectedIds.length}</strong> danh mục
                {selectedBranchEndpoints.length > 1
                  ? ` (${selectedBranchEndpoints.length} nhánh hiển thị)`
                  : ' (tự liên kết đầy đủ cấp cha)'}
              </span>
              <button
                type="button"
                onClick={() => emitSelection([], '')}
                className="font-medium text-[#64748B] hover:text-[#DC2626] cursor-pointer"
              >
                Bỏ chọn tất cả
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedBranchEndpoints.map(({ id, cat, path }) => {
                const isPrimary = primaryCategoryId === id;
                return (
                  <span
                    key={id}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] ${
                      isPrimary
                        ? 'border-[#FECACA] bg-[#FEF2F2] font-semibold text-[#B91C1C]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] font-medium text-[#334155]'
                    }`}
                    title={path}
                  >
                    {(onPrimaryChange || onSelectionChange) && (
                      <button
                        type="button"
                        onClick={() => emitPrimaryOnly(id)}
                        title={isPrimary ? 'Danh mục chính' : 'Đặt làm danh mục chính'}
                        className="inline-flex items-center cursor-pointer"
                      >
                        <Star
                          className={`h-3 w-3 ${
                            isPrimary ? 'fill-[#DC2626] text-[#DC2626]' : 'text-[#94A3B8] hover:text-[#DC2626]'
                          }`}
                        />
                      </button>
                    )}
                    <span className="max-w-[320px] truncate">{path}</span>
                    <button
                      type="button"
                      onClick={() => toggleId(id)}
                      aria-label={`Bỏ chọn ${cat?.name ?? id}`}
                      className="rounded p-0.5 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Cây danh mục */}
        <div className={`${maxHeightClass} overflow-y-auto p-1.5 space-y-0.5`}>
          {visibleRoots.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#64748B]">
              Không tìm thấy danh mục phù hợp với “{searchTerm}”.
            </div>
          ) : (
            visibleRoots.map((root) => renderNode(root, 0))
          )}
        </div>
      </div>

      {/* Đường dẫn & Hướng dẫn ngắn bên dưới */}
      {canonicalUrlPreview && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
          <span>URL chuẩn:</span>
          <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[#0F172A]">
            {canonicalUrlPreview}
          </code>
        </div>
      )}
      {helperText && <p className="text-[11px] leading-snug text-[#64748B]">{helperText}</p>}
    </div>
  );
};
