import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarCheck, ChevronRight, Headphones, Plus, RefreshCw, Search, Send } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import Pagination from "@/components/common/Pagination";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getBookingById } from "@/features/booking/bookingService";
import { getApiErrorMessage } from "@/services/apiClient";
import SupportTicketAttachmentInput from "./components/SupportTicketAttachmentInput";
import SupportTicketNumber from "./components/SupportTicketNumber";
import { serializeSupportTicketAttachmentUrls } from "./supportTicketAttachments";
import { formatSupportTicketDateTime, supportTicketCategoryOptions, supportTicketPriorityOptions, supportTicketStatusOptions, ticketCategory } from "./supportTicketConstants";
import { createSupportTicket, getMySupportTickets } from "./supportTicketService";
import { TicketError, TicketPriority, TicketStatus, ticketControl, ticketLabel } from "./UserTicketUi";
import type { TicketAudience } from "./supportTicketNavigation";
import type { PagedResult, SupportTicketListItem } from "./types";

const PAGE_SIZE = 10;

export default function UserSupportTicketListPage({ audience }: { audience: TicketAudience }) {
  const userId = useAuthStore(state => state.user?.userId);
  return <TicketList key={`${userId}:${audience}`} audience={audience} userId={userId} />;
}

function TicketList({ audience, userId }: { audience: TicketAudience; userId?: number }) {
  const { t } = useTranslation("support");
  const root = audience === "Owner" ? "/owner/support-tickets" : "/customer/support-tickets";
  const [params, setParams] = useSearchParams();
  const bookingParam = params.get("bookingId");
  const createOpen = bookingParam !== null || params.get("new") === "1";
  const [query, setQuery] = useState({ page: 1, status: "", keyword: "" });
  const [keywordDraft, setKeywordDraft] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<PagedResult<SupportTicketListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    void getMySupportTickets({ ...query, pageSize: PAGE_SIZE }, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        const last = Math.max(1, result.totalPages ?? Math.ceil(result.totalCount / PAGE_SIZE));
        if (query.page > last) { setQuery(value => ({ ...value, page: last })); return; }
        setData(result);
      })
      .catch(err => { if (!controller.signal.aborted) setError(getApiErrorMessage(err, t("list.loadFailed"))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, refresh, t]);

  function search(event: FormEvent) {
    event.preventDefault(); setQuery(value => ({ ...value, page: 1, keyword: keywordDraft.trim() }));
  }

  function toggleCreate(open: boolean) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (open) next.set("new", "1");
      else { next.delete("new"); next.delete("bookingId"); }
      return next;
    }, { replace: true });
  }

  const totalPages = data?.totalPages ?? Math.ceil((data?.totalCount ?? 0) / PAGE_SIZE);
  return <div className="support-page mx-auto w-full max-w-6xl space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100/75 text-[#7C3AED] dark:bg-brand-950 dark:text-brand-300"><Headphones size={21} aria-hidden="true" /></span>
        <h1 className="text-[21px] font-bold leading-tight text-text-primary sm:text-[24px]">{t("list.title")}</h1>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" aria-label={t("refresh")} title={t("refresh")} className="w-11 px-0 sm:w-9"
          disabled={loading} onClick={() => setRefresh(value => value + 1)}>
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
        </Button>
        <Button type="button" size="sm" onClick={() => toggleCreate(true)}><Plus size={16} />{t("form.sectionTitle")}</Button>
      </div>
    </header>

    <section aria-labelledby="support-list-title" aria-busy={loading} className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-ui-border px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="support-list-title" className="text-[15px] font-semibold text-text-primary">{t("list.sectionTitle")}</h2>
          {data && <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-medium text-brand-700 dark:bg-brand-950 dark:text-brand-200">{t("list.count", { count: data.totalCount })}</span>}
        </div>
        <form onSubmit={search} className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto">
          <div className="flex min-w-[10rem] flex-1 items-center rounded-full bg-surface-subtle pl-3 focus-within:ring-2 focus-within:ring-brand-500/25 sm:w-64">
            <input aria-label={t("list.searchAria")} placeholder={t("list.searchPlaceholder")} value={keywordDraft} onChange={event => setKeywordDraft(event.target.value)}
              className="w-full min-w-0 !min-h-0 border-0 !bg-transparent py-2 !text-base/5 !outline-none sm:!text-sm/5" />
            <button type="submit" aria-label={t("list.searchSubmit")} title={t("list.searchSubmit")} className="grid size-10 shrink-0 place-items-center rounded-full text-text-muted hover:text-brand-700 dark:hover:text-brand-200"><Search size={17} /></button>
          </div>
          <select aria-label={t("list.statusAria")} value={query.status} onChange={event => setQuery(value => ({ ...value, status: event.target.value, page: 1 }))}
            className={`${ticketControl} !min-h-10 !w-auto max-w-full !py-2 !text-sm`}>
            {supportTicketStatusOptions.map(option => <option key={option.value} value={option.value}>{option.value ? t(`status.${option.value.toLowerCase()}`, { defaultValue: option.label }) : t("list.allStatuses")}</option>)}
          </select>
        </form>
      </div>
      {error && <div className="p-3 sm:p-4"><TicketError message={error} retry={() => setRefresh(value => value + 1)} /></div>}
      {loading ? <div role="status" aria-label={t("loadingAria")} className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div>
        : !error && data && <>
          {data.items.length === 0 ? <div className="px-4 py-10 text-center">
            <Headphones className="mx-auto mb-2 size-7 text-brand-400" aria-hidden="true" />
            <p className="text-[15px] font-semibold text-text-primary">{query.status || query.keyword ? t("list.emptyFilteredTitle") : t("list.emptyNoneTitle")}</p>
            {query.status || query.keyword ? <p className="mt-1 text-[14px] text-text-secondary">{t("list.emptyFilteredText")}</p>
              : <Button type="button" variant="link" size="sm" onClick={() => toggleCreate(true)}>{t("form.sectionTitle")}</Button>}
          </div> : <ul className="divide-y divide-ui-border">
            {data.items.map(item => {
              const updatedAt = item.lastMessageAt ?? item.createdAt;
              return <li key={item.id}>
                <Link to={`${root}/${item.id}`} className="group flex min-w-0 items-start justify-between gap-2 px-3 py-3 transition-colors hover:bg-brand-50/60 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-brand-950/30 sm:items-center sm:gap-4 sm:px-4">
                  <div className="min-w-0 flex-1">
                    <h3 title={item.subject} className="line-clamp-2 break-words text-[15px] font-semibold leading-5 text-text-primary group-hover:text-brand-700 dark:group-hover:text-brand-200">{item.subject}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-text-secondary">
                      <span className="max-w-full rounded bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-200"><SupportTicketNumber value={item.ticketNumber} /></span>
                      <span>{ticketCategory(item.category)}</span>
                      <TicketPriority priority={item.priority} />
                      <span>{t("list.messageCount", { count: item.messageCount })}</span>
                      <time dateTime={updatedAt} className="sm:hidden">{formatSupportTicketDateTime(updatedAt)}</time>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
                    <div className="flex flex-col items-end gap-1">
                      <TicketStatus status={item.status} />
                      <time dateTime={updatedAt} className="hidden whitespace-nowrap text-[12px] text-text-secondary sm:block">{formatSupportTicketDateTime(updatedAt)}</time>
                    </div>
                    <ChevronRight size={16} aria-hidden="true" className="hidden shrink-0 text-text-muted group-hover:text-brand-700 sm:block" />
                  </div>
                </Link>
              </li>;
            })}
          </ul>}
          <Pagination page={query.page} totalPages={totalPages} onPageChange={page => setQuery(value => ({ ...value, page }))} />
        </>}
    </section>
    <CreateTicket key={bookingParam ?? "general"} root={root} audience={audience} userId={userId} bookingParam={bookingParam} open={createOpen} onClose={() => toggleCreate(false)} />
  </div>;
}

function CreateTicket({ root, audience, userId, bookingParam, open, onClose }: { root: string; audience: TicketAudience; userId?: number; bookingParam: string | null; open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { t } = useTranslation("support");
  const [form, setForm] = useState({ category: "Booking", subject: "", message: "", priority: "Normal" });
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ id: number; code: string } | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);
  const [contextLoading, setContextLoading] = useState(bookingParam !== null);
  const [refresh, setRefresh] = useState(0);
  const busy = useRef(false);
  const alive = useRef(false);
  const submitErrorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (open && error) submitErrorRef.current?.focus(); }, [open, error]);
  useEffect(() => {
    if (bookingParam === null) return;
    let cancelled = false; setContextLoading(true); setContextError(null); setBooking(null);
    const id = Number(bookingParam);
    if (!/^\d+$/.test(bookingParam) || !Number.isSafeInteger(id) || id <= 0) {
      setContextError(t("form.invalidBooking")); setContextLoading(false); return;
    }
    void getBookingById(id).then(value => {
      if (cancelled) return;
      const participant = audience === "Owner" ? value.ownerId : value.customerId;
      if (participant !== userId) throw new Error(t("form.bookingNotOwned"));
      setBooking({ id: value.id, code: value.bookingCode });
    }).catch(err => { if (!cancelled) setContextError(getApiErrorMessage(err, t("form.verifyBookingFailed"))); })
      .finally(() => { if (!cancelled) setContextLoading(false); });
    return () => { cancelled = true; };
  }, [bookingParam, audience, userId, refresh, t]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || uploading || contextLoading || contextError) return;
    if (!form.subject.trim() || !form.message.trim()) { setError(t("form.validationFields")); return; }
    busy.current = true; setSending(true); setError(null);
    try {
      const ticket = await createSupportTicket({ ...form, subject: form.subject.trim(), message: form.message.trim(),
        ...(booking ? { bookingId: booking.id, category: "Booking" } : {}), attachmentUrls: serializeSupportTicketAttachmentUrls(attachments) });
      if (!alive.current || useAuthStore.getState().user?.userId !== userId) return;
      showToast({ type: "success", title: t("form.successTitle"), message: t("form.successMessage") });
      navigate(`${root}/${ticket.id}`);
    } catch (err) {
      if (alive.current) setError(getApiErrorMessage(err, t("form.submitUnknown")));
    } finally { busy.current = false; if (alive.current) setSending(false); }
  }

  return <Modal isOpen={open} title={t("form.sectionTitle")} onClose={() => { if (!sending && !uploading) onClose(); }} backdropBlur={false}>
    <form aria-label={t("form.formAria")} onSubmit={submit} className="space-y-3">
      {bookingParam !== null && <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/40 p-3 dark:border-brand-800 dark:bg-brand-950/30">
        <p className="flex items-center gap-2 text-sm font-semibold text-text-primary"><CalendarCheck className="h-4 w-4" />{contextLoading ? t("form.verifyingBooking") : booking ? t("form.bookingTitle", { code: booking.code }) : t("form.bookingRelated")}</p>
        {booking && <p className="text-xs leading-5 text-text-secondary">{t("form.bookingLinkedHint")}</p>}
        {contextError && <TicketError message={contextError} retry={() => setRefresh(value => value + 1)} />}
        <Link to={`${root}?new=1`} replace className="inline-block text-xs font-medium text-brand-700 underline dark:text-brand-300">{t("form.switchToGeneral")}</Link>
      </div>}
      {error && <div tabIndex={-1} ref={submitErrorRef}><TicketError message={error} /></div>}
      <fieldset disabled={sending || contextLoading || !!contextError} className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <label className={ticketLabel}><span>{t("form.category")}</span><select value={form.category} disabled={!!booking} onChange={event => setForm(value => ({ ...value, category: event.target.value }))} className={ticketControl}>{supportTicketCategoryOptions.map(option => <option key={option.value} value={option.value}>{t(`category.${option.value.toLowerCase()}`, { defaultValue: option.label })}</option>)}</select></label>
          <label className={ticketLabel}><span>{t("form.priority")}</span><select value={form.priority} onChange={event => setForm(value => ({ ...value, priority: event.target.value }))} className={ticketControl}>{supportTicketPriorityOptions.map(option => <option key={option.value} value={option.value}>{t(`priority.${option.value.toLowerCase()}`, { defaultValue: option.label })}</option>)}</select></label>
        </div>
        <label className={ticketLabel}><span>{t("form.subject")}</span><input required maxLength={booking ? 170 : 200} value={form.subject} onChange={event => setForm(value => ({ ...value, subject: event.target.value }))} placeholder={t("form.subjectPlaceholder")} className={ticketControl} /></label>
        <label className={ticketLabel}><span>{t("form.message")}</span><textarea aria-label={t("form.message")} required maxLength={4000} rows={4} value={form.message} onChange={event => setForm(value => ({ ...value, message: event.target.value }))} placeholder={t("form.messagePlaceholder")} className={`${ticketControl} block resize-y`} />
          {form.message.length > 3500 && <span className="block text-right text-xs font-normal text-text-secondary">{form.message.length}/4.000</span>}</label>
        <SupportTicketAttachmentInput compact value={attachments} onChange={setAttachments} disabled={sending} onUploadingChange={setUploading} />
        <div className="flex justify-end border-t border-ui-border pt-3">
          <Button type="submit" size="sm" isLoading={sending} disabled={uploading}><Send className="h-4 w-4" />{t("form.submit")}</Button>
        </div>
      </fieldset>
    </form>
  </Modal>;
}
