import { useState } from "react";
import { Scale } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { getMyDisputes, getStaffDisputes } from "@/features/disputes/disputeService";
import { getApiErrorMessage } from "@/services/apiClient";
import { showToast } from "@/components/common/toastStore";

export default function BookingDisputeButton({ bookingId, bookingCode, role }: { bookingId: number; bookingCode: string; role: string }) {
  const { t } = useTranslation("disputes");
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const operations = role === "Staff" || role === "Admin";
  async function openDisputes() {
    if (loading) return;
    setLoading(true);
    try {
      const getList = operations ? getStaffDisputes : getMyDisputes;
      const matches = [];
      let page = 1;
      let totalPages = 1;
      do {
        const result = await getList({ keyword: bookingCode, page, pageSize: 50 });
        matches.push(...result.items.filter(item => item.bookingId === bookingId && (operations || item.status !== "Resolved")));
        totalPages = result.totalPages;
        page++;
      } while (page <= totalPages && matches.length < 2);
      const root = `/${role.toLowerCase()}/disputes`;
      if (matches.length === 1) navigate(`${root}?disputeId=${matches[0].id}`);
      else if (matches.length > 1 || operations) navigate(`${root}?keyword=${encodeURIComponent(bookingCode)}`);
      else navigate(`${root}?bookingId=${bookingId}&reportType=Other`);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.loadDetailFailed")) });
    } finally {
      setLoading(false);
    }
  }
  return <Button type="button" variant="outline" size="sm" isLoading={loading} onClick={() => void openDisputes()}>
    <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />{t("bookingAction")}
  </Button>;
}
