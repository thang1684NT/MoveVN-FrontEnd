import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import ActiveToggle from "@/components/common/ActiveToggle";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import Modal from "@/components/common/Modal";
import { getPricingRegions } from "@/features/pricingRegions/services/pricingRegionService";
import type { PricingRegionResponse } from "@/features/pricingRegions/types";
import { createPricingRule, getPricingRules, updatePricingRule } from "@/features/pricingRules/services/pricingRuleService";
import type { PricingRuleResponse } from "@/features/pricingRules/types";

const PAGE_SIZE = 10;

export default function AdminPricingRulesPage() {
  const [items, setItems] = useState<PricingRuleResponse[]>([]);
  const [regions, setRegions] = useState<PricingRegionResponse[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<PricingRuleResponse | null>(null);
  const [name, setName] = useState("");
  const [formRegionId, setFormRegionId] = useState("");
  const [category, setCategory] = useState<"Holiday" | "Tet" | "SpecialEvent">("Holiday");
  const [adjustmentPercent, setAdjustmentPercent] = useState("10");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPricingRegions({ pageSize: 500, isActive: true }).then((r) => setRegions(r.items)).catch(() => {});
  }, []);

  const load = useCallback(async (nextPage = page) => {
    try {
      const result = await getPricingRules({ page: nextPage, pageSize: PAGE_SIZE, keyword: keyword || undefined });
      setItems(result.items);
      setPage(result.page);
      setTotalPages(result.totalPages || 1);
    } catch {
      setError("Không thể tải quy tắc giá.");
    }
  }, [keyword, page]);

  useEffect(() => { void load(1); }, []);

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage);
  }

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  function openCreate() {
    setEditItem(null);
    setName("");
    setFormRegionId("");
    setCategory("Holiday");
    setAdjustmentPercent("10");
    setStartDate("");
    setEndDate("");
    setIsActive(true);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: PricingRuleResponse) {
    setEditItem(item);
    setName(item.name);
    setFormRegionId(String(item.pricingRegionId ?? ""));
    setCategory(item.category);
    setAdjustmentPercent(String(item.adjustmentPercent));
    setStartDate(item.startDate ?? "");
    setEndDate(item.endDate ?? "");
    setIsActive(item.isActive);
    setFormError("");
    setModalOpen(true);
  }

  async function handleToggleActive(item: PricingRuleResponse) {
    await updatePricingRule(item.id, {
      name: item.name,
      category: item.category,
      adjustmentPercent: item.adjustmentPercent,
      pricingRegionId: item.pricingRegionId,
      startDate: item.startDate ?? "",
      endDate: item.endDate ?? "",
      isActive: !item.isActive,
    });
    void load(page);
  }

  async function handleSave() {
    const adjustment = Number(adjustmentPercent);
    if (!name.trim() || !startDate || !endDate || startDate > endDate || !Number.isFinite(adjustment) || adjustment < -100 || adjustment > 100) {
      setFormError("Vui lòng nhập rule hợp lệ.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const data = {
        name: name.trim(),
        category,
        adjustmentPercent: adjustment,
        pricingRegionId: formRegionId ? Number(formRegionId) : null,
        startDate,
        endDate,
      };
      if (editItem) await updatePricingRule(editItem.id, { ...data, isActive });
      else await createPricingRule(data);
      setModalOpen(false);
      void load(page);
    } catch {
      setFormError("Lưu quy tắc giá thất bại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex flex-wrap items-center gap-4">
        <div><h1 className="text-2xl font-semibold text-text-primary">Quy tắc giá động</h1><p className="mt-1 text-sm text-text-muted">Cấu hình ngày lễ, Tết và sự kiện đặc biệt theo khoảng ngày.</p></div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> Thêm rule</Button>
      </div>
      </OperationsHero>
      {error && <Alert variant="error">{error}</Alert>}
      <>
      <OperationsFilterPanel title="Bộ lọc danh sách">
<div className="flex gap-2  p-4"><OperationsFilterField label="Từ khóa"><input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm tên rule..." className="h-9 flex-1 rounded-md border border-ui-border-strong px-3 text-sm" /></OperationsFilterField><Button onClick={() => void load(1)}><Search className="h-4 w-4" /> Tìm</Button></div>
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">

        <div className="ops-table-scroll" role="region" aria-label="Bảng dữ liệu" tabIndex={0}><table className="min-w-[640px] ops-data-table min-w-full divide-y divide-ui-border text-sm">
          <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted"><tr><th className="px-4 py-3">Tên rule</th><th className="px-4 py-3">Nhóm ngày</th><th className="px-4 py-3">Vùng giá</th><th className="px-4 py-3">Điều chỉnh</th><th className="px-4 py-3">Khoảng ngày</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3 text-center">Thao tác</th></tr></thead>
          <tbody className="divide-y divide-ui-border">{items.map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.name}</td><td className="px-4 py-3">{{ Holiday: "Ngày lễ", Tet: "Tết", SpecialEvent: "Sự kiện" }[item.category]}</td><td className="px-4 py-3">{item.pricingRegionCode ?? "Toàn hệ thống"}</td><td className="px-4 py-3 font-semibold text-brand-700">{item.adjustmentPercent > 0 ? "+" : ""}{item.adjustmentPercent}%</td><td className="px-4 py-3">{item.startDate} - {item.endDate}</td><td className="px-4 py-3"><ActiveToggle isActive={item.isActive} itemName={item.name} onToggle={() => handleToggleActive(item)} /></td><td className="px-4 py-3 text-center"><button aria-label="Chỉnh sửa" onClick={() => openEdit(item)} className="text-brand-700"><Pencil className="h-4 w-4" /></button></td></tr>)}</tbody>
        </table></div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">Trang {page} / {totalPages}</div>
            <div className="flex items-center gap-1">
              <button aria-label="Trang trước" type="button" disabled={page <= 1} onClick={() => goToPage(page - 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
              {pageNumbers.map((p, i) => p === "..." ? <span key={`e-${i}`} className="flex h-8 w-8 items-center justify-center text-sm text-text-muted">...</span> : (
                <button key={p} type="button" onClick={() => goToPage(p as number)} className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors ${p === page ? "bg-brand-700 text-white" : "text-text-secondary hover:bg-surface-subtle"}`}>{p}</button>
              ))}
              <button aria-label="Trang sau" type="button" disabled={page >= totalPages} onClick={() => goToPage(page + 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </div>
      </>
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editItem ? "Sửa rule giá" : "Thêm rule giá"}>
        <div className="hide-scrollbar max-h-[70vh] space-y-4 overflow-y-auto">
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">Tên rule</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">Vùng giá</label>
            <FormDropdown value={formRegionId} onChange={setFormRegionId} placeholder="Tất cả vùng giá"
              options={[{ value: "", label: "Tất cả vùng giá" }, ...regions.map((r) => ({ value: String(r.id), label: r.code }))]} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">Nhóm ngày đặc biệt</label>
            <FormDropdown value={category} onChange={(v) => setCategory(v as "Holiday" | "Tet" | "SpecialEvent")} placeholder="Chọn nhóm ngày" options={[{ value: "Holiday", label: "Ngày lễ (+10% mặc định)" }, { value: "Tet", label: "Tết (+20% mặc định)" }, { value: "SpecialEvent", label: "Sự kiện đặc biệt (+10% mặc định)" }]} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">Mức điều chỉnh (%)</label>
            <input type="number" step="0.1" min="-100" max="100" value={adjustmentPercent} onChange={(e) => setAdjustmentPercent(e.target.value)} placeholder="Ví dụ: 10" className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            <span className="mt-1 block text-xs text-text-muted">Khi nhiều rule trùng ngày, hệ thống dùng mức điều chỉnh cao nhất.</span>
          </OperationsField>
          <div className="grid grid-cols-2 gap-4">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">Từ ngày</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">Đến ngày</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
          </div>
          {editItem && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Hoạt động</label>}
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setModalOpen(false)}>Hủy</Button><Button onClick={handleSave} isLoading={saving}>{editItem ? "Cập nhật" : "Thêm mới"}</Button></div>
        </div>
      </Modal>
    </div>
  );
}
