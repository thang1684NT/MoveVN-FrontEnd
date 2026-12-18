import { calcPricePreview } from "@/features/booking/bookingPricing";
import RentalPeriodPicker from "@/components/vehicles/RentalPeriodPicker";
import { rentalAvailabilityError } from "@/features/vehicles/rentalAvailability";
import { ArrowLeft, CalendarDays, Car, MapPin, TicketPercent, DollarSign, Tag, Loader2, X, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Card from "@/components/ui/Card";
import { createBooking } from "@/features/booking/bookingService";
import { createPricingQuote, getPublicVehicleById, getVehicleAvailability } from "@/features/vehicles/services/publicVehicleService";
import type { PricingQuoteResponse, BusyPeriod } from "@/features/vehicles/types";
import { getVoucherWallet, getEligibleVouchersForBooking } from "@/features/voucherClaims/services/voucherClaimService";
import { validatePromotion } from "@/features/promotions/services/promotionService";
import type { VoucherClaimResponse, EligibleVoucherForBooking } from "@/features/voucherClaims/types";
import { isBookingPickerVisibleVoucher, voucherPickerBlockReason } from "@/features/voucherClaims/utils/voucherWalletStatus";
import { showToast } from "@/components/common/toastStore";
import AddressAutocomplete from "@/features/locations/components/AddressAutocomplete";
import { getDeliveryConfig } from "@/features/systemConfig/configService";
import { calcDeliveryPreview, effectiveDeliveryConfig, type DeliveryCoords } from "@/features/locations/utils/delivery";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getMyDriverLicense } from "@/features/driverLicenses/services/driverLicenseService";
import type { DriverLicenseStatusResponse } from "@/features/driverLicenses/types";
import { formatLicenseDate, getLicenseBookingExpiryCheck, type LicenseExpiryInfo } from "@/features/driverLicenses/driverLicenseExpiry";
import LicenseExpiryNotice from "@/features/driverLicenses/components/LicenseExpiryNotice";

function formatCurrency(n: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(n) + "đ";
}

export default function CustomerCreateBookingPage() {
  const { t } = useTranslation("booking");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const vehicleId = Number(searchParams.get("vehicleId"));

  const [vehicle, setVehicle] = useState<{ pricePerDay: number; vehicleType: string; depositPercent: number; platformFeeType?: string; platformFeeValue?: number; platformFeeMinFee?: number; platformFeeMaxFee?: number; securityRequiresDeposit?: boolean; securityDepositAmount?: number; latitude: number | null; longitude: number | null; address: string; deliveryFreeRadiusKm: number | null; deliveryFeePerKm: number | null; deliveryMaxRadiusKm: number | null } | null>(null);
  const [vehicleName, setVehicleName] = useState("");
  const [loadingVehicle, setLoadingVehicle] = useState(true);
  const [driverLicense, setDriverLicense] = useState<DriverLicenseStatusResponse | null>(null);
  const [serverLicenseFailure, setServerLicenseFailure] = useState<LicenseExpiryInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => { void getMyDriverLicense().then(data => {
      if (!cancelled) { setDriverLicense(data); setServerLicenseFailure(null); }
    }).catch(() => {}); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { cancelled = true; window.removeEventListener("focus", refresh); };
  }, []);
  const [pricingQuote, setPricingQuote] = useState<PricingQuoteResponse | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const bookingLicense = serverLicenseFailure ?? driverLicense?.licenses.find(item => item.vehicleType === vehicle?.vehicleType);
  const licenseBookingCheck = getLicenseBookingExpiryCheck(bookingLicense, endDate);
  const licenseExpired = licenseBookingCheck.blocked;
  const licenseBookingError = t(`accountVerification:licenseExpiry.${licenseExpired && licenseBookingCheck.state !== "Expired" ? "bookingEndBlocked" : "bookingBlocked"}`, {
    type: t(vehicle?.vehicleType === "Car" ? "accountVerification:driverLicense.vehicleCar" : "accountVerification:driverLicense.vehicleMotorbike"),
    date: formatLicenseDate(licenseBookingCheck.expiryDate),
    rentalEndDate: formatLicenseDate(licenseBookingCheck.rentalEndDate),
  });
  const [pickupAddress, setPickupAddress] = useState("");
  const [returnAddress, setReturnAddress] = useState("");
  const [pickupCoords, setPickupCoords] = useState<DeliveryCoords | null>(null);
  const [returnCoords, setReturnCoords] = useState<DeliveryCoords | null>(null);
  const [deliveryConfig, setDeliveryConfig] = useState({ freeKm: 5, perKm: 10000, maxKm: 50 });
  const [customerNote, setCustomerNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextAvailableDate, setNextAvailableDate] = useState<string | null>(null);
  const [busyPeriods, setBusyPeriods] = useState<BusyPeriod[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState(false);
  const scheduleError = rentalAvailabilityError(startDate, endDate, busyPeriods);

  useEffect(() => {
    if (!vehicleId) return;
    let cancelled = false;
    setAvailabilityLoading(true); setAvailabilityError(false);
    getVehicleAvailability(vehicleId).then(data => {
      if (!data) throw new Error("Missing availability");
      if (!cancelled) setBusyPeriods(data.busyPeriods);
    }).catch(() => { if (!cancelled) setAvailabilityError(true); })
      .finally(() => { if (!cancelled) setAvailabilityLoading(false); });
    return () => { cancelled = true; };
  }, [vehicleId]);

  const [promoCode, setPromoCode] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoResult, setPromoResult] = useState<{ discountAmount: number; code: string; rentalAmount?: number; message?: string } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [selectedVoucherClaimId, setSelectedVoucherClaimId] = useState<number | null>(null);

  // A validated voucher is priced for a specific rental window (tier discount,
  // min order, percent value). Changing the dates invalidates that preview, so
  // drop it instead of showing a discount the backend will not apply.
  useEffect(() => {
    setPromoResult(null);
    setPromoError(null);
    setSelectedVoucherClaimId(null);
  }, [startDate, endDate]);

  const [walletVouchers, setWalletVouchers] = useState<EligibleVoucherForBooking[]>([]);
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletLoading, setWalletLoading] = useState(false);

  useEffect(() => {
    setWalletVouchers([]);
  }, [vehicleId, startDate, endDate]);

  useEffect(() => {
    const qStart = searchParams.get("startDate");
    const qEnd = searchParams.get("endDate");
    const qPromo = searchParams.get("promoCode");
    if (qStart) setStartDate(qStart.includes("T") ? qStart : qStart + "T00:00");
    if (qEnd) setEndDate(qEnd.includes("T") ? qEnd : qEnd + "T00:00");
    if (qPromo) setPromoCode(qPromo.trim().toUpperCase());
  }, [searchParams]);

  useEffect(() => {
    if (!vehicleId) { setLoadingVehicle(false); return; }
    getPublicVehicleById(vehicleId)
      .then((v) => {
        setVehicle({ pricePerDay: v.currentPricePerDay ?? v.pricePerDay, vehicleType: v.vehicleType, depositPercent: v.depositPercent, platformFeeType: v.platformFeeType, platformFeeValue: v.platformFeeValue, platformFeeMinFee: v.platformFeeMinFee, platformFeeMaxFee: v.platformFeeMaxFee, securityRequiresDeposit: v.securityRequiresDeposit, securityDepositAmount: v.securityDepositAmount, latitude: v.latitude ?? null, longitude: v.longitude ?? null, address: v.address ?? "", deliveryFreeRadiusKm: v.deliveryFreeRadiusKm ?? null, deliveryFeePerKm: v.deliveryFeePerKm ?? null, deliveryMaxRadiusKm: v.deliveryMaxRadiusKm ?? null });
        setVehicleName(`${v.brandName} ${v.modelName}`);
      })
      .catch(() => setError(t("create.vehicleLoadError")))
      .finally(() => setLoadingVehicle(false));
  }, [vehicleId]);

  const totalDays = useMemo(() => {
    if (!startDate || !endDate) return 0;
    const s = new Date(startDate);
    const e = new Date(endDate);
    const diffMs = e.getTime() - s.getTime();
    if (diffMs <= 0) return 0;
    return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }, [startDate, endDate]);

  useEffect(() => {
    if (!vehicleId || !startDate || !endDate || scheduleError || availabilityLoading || availabilityError) {
      setPricingQuote(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      createPricingQuote(vehicleId, startDate, endDate)
        .then((quote) => { if (!cancelled) setPricingQuote(quote); })
        .catch(() => { if (!cancelled) setPricingQuote(null); });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [vehicleId, startDate, endDate, scheduleError, availabilityLoading, availabilityError]);

  useEffect(() => {
    void getDeliveryConfig().then(setDeliveryConfig).catch(() => {});
  }, []);

  const effectiveConfig = useMemo(() => effectiveDeliveryConfig(vehicle, deliveryConfig), [vehicle, deliveryConfig]);

  const deliveryPreview = useMemo(() => {
    return calcDeliveryPreview(vehicle?.latitude, vehicle?.longitude, pickupCoords, effectiveConfig);
  }, [vehicle, pickupCoords, effectiveConfig]);

  const pricePreview = useMemo(() => {
    if (!vehicle || totalDays <= 0) return null;
    return calcPricePreview(vehicle, totalDays, pricingQuote, promoResult?.discountAmount ?? 0, deliveryPreview && !deliveryPreview.overMax ? deliveryPreview.fee : 0);
  }, [vehicle, totalDays, promoResult, pricingQuote, deliveryPreview]);

  const handleValidatePromo = useCallback(async () => {
    if (!promoCode.trim() || !vehicleId || totalDays <= 0) return;
    setPromoLoading(true);
    setPromoError(null);
    setPromoResult(null);
    try {
      // One shared preview wrapper: the backend prices the order itself from the
      // vehicle and rental window, so no client amount is sent.
      const result = await validatePromotion(promoCode.trim(), vehicleId, startDate, endDate);
      if (result.success) {
        setPromoResult({
          discountAmount: result.discountAmount,
          code: result.code,
          rentalAmount: result.rentalAmount,
        });
      } else {
        setPromoError(result.message || t("create.invalidCode"));
      }
    } catch (err: any) {
      console.error("Promo validate error:", err);
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || t("create.checkCodeError");
      setPromoError(msg);
    } finally {
      setPromoLoading(false);
    }
  }, [promoCode, vehicleId, totalDays, startDate, endDate]);

  const handleLoadWallet = useCallback(async () => {
    if (walletOpen) { setWalletOpen(false); return; }
    setWalletOpen(true);
    if (walletVouchers.length > 0) return;
    if (!vehicleId || !startDate || !endDate || totalDays <= 0) return;
    setWalletLoading(true);
    try {
      // Use server-side eligibility check with discount preview
      const data = await getEligibleVouchersForBooking(
        vehicleId,
        startDate,
        endDate
      );
      setWalletVouchers(data);
    } catch {
      showToast({ type: "error", title: t("create.errorTitle"), message: t("create.walletLoadError") });
    } finally {
      setWalletLoading(false);
    }
  }, [walletOpen, walletVouchers.length, vehicleId, startDate, endDate, totalDays]);

  function handleSelectVoucher(v: EligibleVoucherForBooking) {
    if (!v.isEligible) {
      // Show ineligibility reason
      showToast({
        type: "info",
        title: t("create.voucherIneligibleTitle"),
        message: v.ineligibilityReason || t("create.voucherIneligibleMessage"),
      });
      return;
    }
    setPromoCode(v.code);
    setSelectedVoucherClaimId(v.id);
    setPromoResult({
      discountAmount: v.previewDiscount,
      code: v.code,
      rentalAmount: v.previewFinalAmount,
    });
    setPromoError(null);
    setWalletOpen(false);
  }

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (licenseExpired) { setError(licenseBookingError); return; }
    const currentError = rentalAvailabilityError(startDate, endDate, busyPeriods);
    if (availabilityLoading || availabilityError || currentError) {
      setError(currentError || t("create.validationInvalidSchedule"));
      return;
    }
    if (!vehicleId || !startDate || !endDate || !pickupAddress.trim()) {
      setError(t("create.validationFillAllFields"));
      return;
    }
    if (!pickupCoords) {
      setError(t("create.validationPickupSuggestion"));
      return;
    }
    if (deliveryPreview?.overMax) {
      setError(t("create.validationDeliveryTooFar", { max: effectiveConfig.maxKm }));
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      setError(t("create.validationReturnAfterPickup"));
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await createBooking({
        quoteId: pricingQuote?.quoteId,
        vehicleId,
        startDate,
        endDate,
        pickupAddress: pickupAddress.trim(),
        returnAddress: returnAddress.trim() || undefined,
        pickupLatitude: pickupCoords.lat,
        pickupLongitude: pickupCoords.lng,
        returnLatitude: returnCoords?.lat ?? undefined,
        returnLongitude: returnCoords?.lng ?? undefined,
        customerNote: customerNote.trim() || undefined,
        promotionCode: promoResult ? promoCode.trim() : undefined,
        voucherClaimId: selectedVoucherClaimId ?? undefined,
      });
      const followUp = result.status === "Approved"
        ? t("create.followUpApproved")
        : t("create.followUpPending");
      showToast({ type: "success", title: t("create.submitSuccessTitle"), message: t("create.submitSuccessMessage", { code: result.bookingCode, followUp }) });
      navigate(`/customer/bookings/${result.id}`);
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.code === "LICENSE_8312") {
        // Backend luôn trả expiryDate khi chặn theo hạn. Giữ reason chỉ để
        // fallback khi thiếu ngày, tránh khóa vĩnh viễn với trạng thái Expired.
        const expiryDate = data.data?.expiryDate;
        setServerLicenseFailure(expiryDate ? {
          licenseExpiryDate: expiryDate,
          expiryState: data.data?.reason === "ExpiresBeforeReturn" ? "ExpiringSoon" : "Expired",
        } : null);
      }
      const nextAvail = data?.data?.nextAvailable;
      var msg = data?.errors?.length ? data.errors.join(", ") : data?.message || err?.message || t("create.validationCreateError");
      if (nextAvail && data?.code === "BOOK_10003") {
        const fmtStart = new Date(startDate).toLocaleDateString(getFormatLocale());
        const fmtEnd = new Date(endDate).toLocaleDateString(getFormatLocale());
        msg = t("create.validationRangeUnavailable", { start: fmtStart, end: fmtEnd });
      }
      setError(msg);
      if (nextAvail) {
        setNextAvailableDate(nextAvail);
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [licenseExpired, licenseBookingError, availabilityLoading, busyPeriods, availabilityError, vehicleId, startDate, endDate, pickupAddress, pickupCoords, returnAddress, returnCoords, customerNote, promoResult, promoCode, pricingQuote, deliveryPreview, effectiveConfig, navigate, selectedVoucherClaimId, t]);

  if (!vehicleId) {
    return (
      <div className="mx-auto max-w-lg pt-10">
        <Alert variant="error" title={t("create.missingInfoTitle")}>
          {t("create.missingVehicle")} <Link to="/vehicle" className="underline">{t("create.backToVehicles")}</Link>
        </Alert>
      </div>
    );
  }

  if (loadingVehicle) return <LoadingSpinner />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/customer/bookings">
          <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /> {t("create.back")}</Button>
        </Link>
      </div>

      <section className="member-page-banner member-page-banner--stacked">
        <h1 className="mt-2 text-3xl font-bold text-text-primary">{t("create.title")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-text-secondary">{t("create.subtitle")}</p>
      </section>

      {error && (
        <Alert variant="error" title={t("create.errorTitle")}>
          {error}
          {nextAvailableDate && (
            <div className="mt-2 text-sm">
              {t("create.availableFrom")} <strong>{new Date(nextAvailableDate).toLocaleDateString(getFormatLocale())}</strong>.
              <button type="button" onClick={() => {
                setStartDate(nextAvailableDate + "T00:00");
                setEndDate("");
                setNextAvailableDate(null);
                setError(null);
              }} className="ml-2 font-medium text-brand-700 underline hover:text-brand-800">{t("create.pickThisDate")}</button>
            </div>
          )}
        </Alert>
      )}

      {vehicle && bookingLicense ? <LicenseExpiryNotice license={bookingLicense} vehicleType={vehicle.vehicleType} rentalEndDate={endDate} /> : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="space-y-4 rounded-md p-5">
          <div className="flex items-center gap-2">
            <Car className="h-5 w-5 text-brand-700" />
            <div>
              <span className="font-medium text-text-primary">{vehicleName || t("create.vehicleFallback", { id: vehicleId })}</span>
              {vehicle && (
                <p className="text-xs text-text-muted">{t("create.perDay", { amount: formatCurrency(vehicle.pricePerDay) })}</p>
              )}
            </div>
          </div>

          {availabilityLoading ? <p className="text-sm">{t("create.loadingSchedule")}</p> : <RentalPeriodPicker startDate={startDate} endDate={endDate} busyPeriods={busyPeriods} onStartDateChange={setStartDate} onEndDateChange={setEndDate} />}
          <p className="text-xs text-text-muted">{t("create.cleaningNote")}</p>
          {(scheduleError || availabilityError) && <p className="text-sm text-red-600">{availabilityError ? t("create.scheduleLoadError") : scheduleError}</p>}

          <AddressAutocomplete
            value={pickupAddress}
            onChange={setPickupAddress}
            onManualChange={() => setPickupCoords(null)}
            onSelect={(addr) => {
              setPickupAddress(addr.address);
              setPickupCoords(addr.latitude !== null && addr.longitude !== null ? { lat: addr.latitude, lng: addr.longitude } : null);
            }}
            label={t("create.pickupAddress")}
            placeholder={t("create.pickupPlaceholder")}
          />

          {pickupAddress.trim() && !pickupCoords && (
            <p className="text-xs font-medium text-amber-600">{t("create.pickupPickSuggestion")}</p>
          )}

          {vehicle && (vehicle.latitude == null || vehicle.longitude == null) && (
            <p className="rounded-md bg-surface-base px-3 py-2 text-sm text-text-muted ring-1 ring-inset ring-slate-200">
              {t("create.noCoordinates")}
            </p>
          )}

          {vehicle?.latitude != null && vehicle?.longitude != null && pickupCoords && deliveryPreview && (
            deliveryPreview.overMax ? (
              <Alert variant="error" title={t("create.deliveryOutOfRangeTitle")}>
                {t("create.deliveryOutOfRangeBody", { distance: deliveryPreview.distanceKm, max: effectiveConfig.maxKm })}
              </Alert>
            ) : (
              <p className="rounded-md bg-surface-base px-3 py-2 text-sm text-text-secondary ring-1 ring-inset ring-slate-200">
                {t("create.distanceFromVehicle")} <strong>{deliveryPreview.distanceKm} km</strong>
                {deliveryPreview.fee > 0 ? (
                  <> · {t("create.deliveryFee")} <strong className="text-text-primary">{formatCurrency(deliveryPreview.fee)}</strong></>
                ) : (
                  <> · <span className="font-medium text-emerald-700">{t("create.deliveryFree", { km: effectiveConfig.freeKm })}</span></>
                )}
              </p>
            )
          )}

          <AddressAutocomplete
            value={returnAddress}
            onChange={setReturnAddress}
            onManualChange={() => setReturnCoords(null)}
            onSelect={(addr) => {
              setReturnAddress(addr.address);
              setReturnCoords(addr.latitude !== null && addr.longitude !== null ? { lat: addr.latitude, lng: addr.longitude } : null);
            }}
            label={t("create.returnAddress")}
            placeholder={t("create.returnPlaceholder")}
          />

          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">{t("create.note")} <span className="text-text-muted">{t("create.optional")}</span></label>
            <textarea
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              placeholder={t("create.notePlaceholder")}
              rows={3}
              className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm"
            />
          </div>
        </Card>

        <Card className="space-y-3 rounded-md p-5">
          <h2 className="text-sm font-bold text-text-primary">{t("create.promoTitle")}</h2>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
              <input
                type="text"
                value={promoCode}
                onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setSelectedVoucherClaimId(null); setPromoResult(null); setPromoError(null); }}
                placeholder={t("create.promoPlaceholder")}
                className="w-full rounded-md border border-ui-border-strong pl-9 pr-3 py-2 text-sm uppercase"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              isLoading={promoLoading}
              disabled={!promoCode.trim() || totalDays <= 0}
              onClick={handleValidatePromo}
              className="px-4"
            >
              {t("create.apply")}
            </Button>
          </div>
          {promoError && <p className="text-xs text-red-500">{promoError}</p>}
          <button
            type="button"
            onClick={handleLoadWallet}
            className="flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700 transition-colors"
          >
            <Wallet className="h-3.5 w-3.5" />
            {t("create.chooseFromWallet")}
          </button>
          {walletOpen && (
            <div className="rounded-md border border-ui-border bg-surface-base p-3 space-y-2 max-h-48 overflow-y-auto">
              {walletLoading ? (
                <LoadingSpinner />
              ) : walletVouchers.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-2">{t("create.walletEmpty")} <Link to="/customer/voucher-hunt" className="text-brand-600 font-medium">{t("create.voucherHunt")}</Link></p>
              ) : (
                walletVouchers.map(v => {
                  const blocked = !v.isEligible;
                  const discountPreview = v.isEligible ? v.previewDiscount : 0;
                  const discountType = v.snapshotDiscountType ?? v.discountType;
                  const discountValue = v.snapshotDiscountValue ?? v.discountValue;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={blocked}
                      onClick={() => handleSelectVoucher(v)}
                      className={
                        blocked
                          ? "w-full flex items-center justify-between rounded-md border border-ui-border bg-surface-subtle px-3 py-2 text-left opacity-60 cursor-not-allowed"
                          : "w-full flex items-center justify-between rounded-md border border-ui-border bg-surface-card px-3 py-2 text-left hover:border-brand-300 hover:bg-brand-50 transition-colors"
                      }
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TicketPercent className={blocked ? "h-4 w-4 shrink-0 text-text-muted" : "h-4 w-4 shrink-0 text-brand-600"} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-text-primary">{v.code}</span>
                            <span className="text-xs text-text-muted truncate">{v.name}</span>
                          </div>
                          {blocked && v.ineligibilityReason && (
                            <span className="block text-[11px] text-red-500">
                              {v.ineligibilityReason}
                            </span>
                          )}
                          {!blocked && v.isUsableNow === false && (
                            <span className="block text-[11px] text-amber-600">
                              {t("create.pickerUpcomingHint")}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={blocked ? "text-xs font-bold text-text-muted shrink-0" : "text-xs font-bold text-brand-700 shrink-0"}>
                        {discountType === "Fixed" ? formatCurrency(discountPreview || discountValue) : `-${discountValue}%`}
                        {v.isEligible && (
                          <span className="text-[10px] text-emerald-600 ml-1">({formatCurrency(discountPreview)})</span>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
          {promoResult && (
            <div className="flex items-center justify-between rounded-md bg-green-50 border border-green-200 px-3 py-2 text-sm">
              <span className="flex items-center gap-1 text-green-700 font-medium">
                <TicketPercent className="h-4 w-4" />
                {promoResult.code}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-green-700">-{formatCurrency(promoResult.discountAmount)}</span>
                <button type="button" onClick={() => { setPromoResult(null); setPromoCode(""); setSelectedVoucherClaimId(null); }} className="text-text-muted hover:text-red-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </Card>

        {pricePreview && (
          <Card className="space-y-3 rounded-md p-5">
            <h2 className="text-sm font-bold text-text-primary">{t("create.priceEstimate")}</h2>
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">{vehicleName && `${vehicleName} · `}{t("create.days", { count: totalDays })}</span>
                <span className="font-medium text-text-primary">{formatCurrency(pricePreview.base)}</span>
              </div>
              {pricingQuote?.dailyPrices.map((day) => (
                <div key={day.rentalDate} className="flex items-center justify-between text-xs text-text-muted">
                  <span>{new Date(`${day.rentalDate}T00:00:00`).toLocaleDateString(getFormatLocale())} · {day.appliedRuleNames.join(", ")}</span>
                  <span>{formatCurrency(day.finalDailyPrice)}</span>
                </div>
              ))}
              {pricePreview.discPct > 0 && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-text-secondary">
                    <TicketPercent className="h-3.5 w-3.5 text-green-600" />
                    {t("create.discount", { percent: pricePreview.discPct })}
                  </span>
                  <span className="font-medium text-green-600">-{formatCurrency(pricePreview.discAmt)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">{t("create.platformFee", { value: vehicle?.platformFeeType === "Fixed" ? formatCurrency(vehicle.platformFeeValue ?? 0) : (vehicle?.platformFeeValue ?? 10) + "%" })}</span>
                <span className="font-medium text-text-primary">{formatCurrency(pricePreview.fee)}</span>
              </div>
              {promoResult && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-green-600">
                    <Tag className="h-3.5 w-3.5" />
                    {t("create.promoApplied", { code: promoResult.code })}
                  </span>
                  <span className="font-medium text-green-600">-{formatCurrency(promoResult.discountAmount)}</span>
                </div>
              )}
              {pricePreview.deliveryFee > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">{t("create.deliveryFeeWithKm", { km: deliveryPreview?.distanceKm ?? "-" })}</span>
                  <span className="font-medium text-text-primary">+{formatCurrency(pricePreview.deliveryFee)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-ui-border pt-1.5">
                <span className="flex items-center gap-1 font-semibold text-text-primary">
                  <DollarSign className="h-4 w-4 text-brand-700" />
                  {t("create.total")}
                </span>
                <span className="text-lg font-bold text-brand-700">{formatCurrency(pricePreview.total)}</span>
              </div>
            </div>

            <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 space-y-2">
              <h3 className="text-xs font-bold text-brand-800">{t("create.paymentSchedule")}</h3>
              <div className="flex items-center justify-between text-sm">
                <span className="text-brand-700">{t("create.payNow", { percent: pricePreview.depositPercent })}</span>
                <span className="font-bold text-brand-900">{formatCurrency(pricePreview.deposit)}</span>
              </div>
              {pricePreview.remaining > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-brand-700">{t("create.payOnPickup")}</span>
                  <span className="font-bold text-brand-900">{formatCurrency(pricePreview.remaining)}</span>
                </div>
              )}
              <p className="text-xs text-brand-600">
                {t("create.depositNote")}
              </p>
            </div>

            {vehicle?.securityRequiresDeposit && (vehicle.securityDepositAmount ?? 0) > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-1">
                <h3 className="text-xs font-bold text-amber-800">{t("create.securityTitle")}</h3>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-amber-700">{t("create.securityAtPickup")}</span>
                  <span className="font-bold text-amber-900">{formatCurrency(vehicle.securityDepositAmount!)}</span>
                </div>
                <p className="text-xs text-amber-600">
                  {t("create.securityNote")}
                </p>
              </div>
            )}
          </Card>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={licenseExpired || availabilityLoading || availabilityError || Boolean(scheduleError) || !startDate || !endDate}>
            {t("create.submit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
