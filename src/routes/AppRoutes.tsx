import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams, type Location } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AuthModalContext } from "@/features/auth/components/AuthModalContext";
import MainLayout from "@/components/layout/MainLayout";
import { reportSections } from "@/features/reporting/reportNavigation";
import PublicLayout from "@/components/layout/PublicLayout";
import HomePage from "@/pages/public/HomePage";
import GuestRoute from "@/routes/GuestRoute";
import ProtectedRoute from "@/routes/ProtectedRoute";
import RoleRoute from "@/routes/RoleRoute";

const StatisticalReportsPage = lazy(() => import("@/pages/reports/StatisticalReportsPage"));
const AdminDesignPage = lazy(() => import("@/pages/design/AdminDesignPage"));
const AvailabilityAlertsPage = lazy(() => import("@/features/availabilityAlerts/AvailabilityAlertsPage"));
const ReportCenterPage = lazy(() => import("@/pages/reports/ReportCenterPage"));
const ViolationListPage = lazy(() => import("@/features/violations/ViolationListPage"));
const ViolationDetailPage = lazy(() => import("@/features/violations/ViolationDetailPage"));
const SupportQualityPage = lazy(() => import("@/pages/support/SupportQualityPage"));
const AccountPage = lazy(() => import("@/pages/account/AccountPage"));
const NotificationsPage = lazy(() => import("@/pages/account/NotificationsPage"));
const ProfilePage = lazy(() => import("@/pages/account/ProfilePage"));
const AccountReviewsPage = lazy(() => import("@/pages/account/AccountReviewsPage"));
const VerificationOverviewPage = lazy(() => import("@/pages/account/VerificationOverviewPage"));
const ChangePasswordPage = lazy(() => import("@/pages/account/ChangePasswordPage"));
const LogoutPage = lazy(() => import("@/pages/account/LogoutPage"));
const LoginSessionsPage = lazy(() => import("@/pages/account/LoginSessionsPage"));
const AdminHomePage = lazy(() => import("@/pages/admin/AdminHomePage"));
const AdminUsersPage = lazy(() => import("@/pages/admin/AdminUsersPage"));
const AdminCustomerListPage = lazy(() => import("@/pages/admin/AdminCustomerListPage"));
const AdminOwnerListPage = lazy(() => import("@/pages/admin/AdminOwnerListPage"));
const AdminStaffListPage = lazy(() => import("@/pages/admin/AdminStaffListPage"));
const AdminUserDetailPage = lazy(() => import("@/pages/admin/AdminUserDetailPage"));
const AdminUserRatingsPage = lazy(() => import("@/pages/admin/AdminUserRatingsPage"));
const AdminUserBookingsPage = lazy(() => import("@/pages/admin/AdminUserBookingsPage"));
const AdminModerationDashboardPage = lazy(() => import("@/pages/admin/AdminModerationDashboardPage"));
const AdminVehicleCatalogPage = lazy(() => import("@/pages/admin/AdminVehicleCatalogPage"));
const AdminVehicleBrandsPage = lazy(() => import("@/pages/admin/AdminVehicleBrandsPage"));
const AdminVehicleModelsPage = lazy(() => import("@/pages/admin/AdminVehicleModelsPage"));
const AdminCarVariantsPage = lazy(() => import("@/pages/admin/AdminCarVariantsPage"));
const AdminMotorbikeVariantsPage = lazy(() => import("@/pages/admin/AdminMotorbikeVariantsPage"));
const AdminDriverLicenseClassesPage = lazy(() => import("@/pages/admin/AdminDriverLicenseClassesPage"));
const AdminDriverLicenseVerificationsPage = lazy(() => import("@/pages/admin/AdminDriverLicenseVerificationsPage"));
const AdminNationalIdVerificationsPage = lazy(() => import("@/pages/admin/AdminNationalIdVerificationsPage"));
const AdminCmsPagesPage = lazy(() => import("@/pages/admin/AdminCmsPagesPage"));
const AdminCmsEditPage = lazy(() => import("@/pages/admin/AdminCmsEditPage"));
const AdminVehicleFeaturesPage = lazy(() => import("@/pages/admin/AdminVehicleFeaturesPage"));
const AdminPricingRegionsPage = lazy(() => import("@/pages/admin/AdminPricingRegionsPage"));
const AdminAreasPage = lazy(() => import("@/pages/admin/AdminAreasPage"));
const AdminVehicleModelPricingsPage = lazy(() => import("@/pages/admin/AdminVehicleModelPricingsPage"));
const AdminPricingRulesPage = lazy(() => import("@/pages/admin/AdminPricingRulesPage"));
const AdminPlatformFeeRulesPage = lazy(() => import("@/pages/admin/AdminPlatformFeeRulesPage"));
const AdminPromotionsPage = lazy(() => import("@/pages/admin/AdminPromotionsPage"));
const AdminBannersPage = lazy(() => import("@/pages/admin/AdminBannersPage"));
const AdminSystemConfigPage = lazy(() => import("@/pages/admin/AdminSystemConfigPage"));
const AdminAiSystemPage = lazy(() => import("@/pages/admin/AdminAiSystemPage"));
const AdminVehiclesPage = lazy(() => import("@/pages/admin/AdminVehiclesPage"));
const AdminWithdrawalsPage = lazy(() => import("@/pages/admin/AdminWithdrawalsPage"));
const AdminWalletsPage = lazy(() => import("@/pages/admin/AdminWalletsPage"));
const AdminFinancePage = lazy(() => import("@/pages/admin/AdminFinancePage"));
const AdminAuditLogPage = lazy(() => import("@/pages/admin/AdminAuditLogPage"));
const AdminAuthActivityPage = lazy(() => import("@/pages/admin/AdminAuthActivityPage"));
const AdminPostDashboardPage = lazy(() => import("@/pages/admin/AdminPostDashboardPage"));
const AdminDashboardAnalyticsPage = lazy(() => import("@/pages/admin/AdminDashboardAnalyticsPage"));
const AdminOwnerVehiclesPage = lazy(() => import("@/pages/admin/AdminOwnerVehiclesPage"));
const AdminOwnerVehicleListPage = lazy(() => import("@/pages/admin/AdminOwnerVehicleListPage"));
const AdminBroadcastNotificationPage = lazy(() => import("@/pages/admin/AdminBroadcastNotificationPage"));
const AdminNotificationLogPage = lazy(() => import("@/pages/admin/AdminNotificationLogPage"));
const AdminEmailAccountsPage = lazy(() => import("@/pages/admin/AdminEmailAccountsPage"));
const ForgotPasswordPage = lazy(() => import("@/pages/auth/ForgotPasswordPage"));
const LoginPage = lazy(() => import("@/pages/auth/LoginPage"));
const OwnerRegisterPage = lazy(() => import("@/pages/auth/OwnerRegisterPage"));
const RegisterPage = lazy(() => import("@/pages/auth/RegisterPage"));
const ResetPasswordPage = lazy(() => import("@/pages/auth/ResetPasswordPage"));
const VerifyEmailPage = lazy(() => import("@/pages/auth/VerifyEmailPage"));
const BankInfoPage = lazy(() => import("@/pages/customer/BankInfoPage"));
const WalletPage = lazy(() => import("@/pages/account/WalletPage"));
const BecomeOwnerPage = lazy(() => import("@/pages/customer/BecomeOwnerPage"));
const CccdVerificationPage = lazy(() => import("@/pages/customer/CccdVerificationPage"));
const DriverLicenseVerificationPage = lazy(() => import("@/pages/customer/DriverLicenseVerificationPage"));
const OwnerPendingPage = lazy(() => import("@/pages/customer/OwnerPendingPage"));
const BookingDetailPage = lazy(() => import("@/pages/booking/BookingDetailPage"));
const ChatPage = lazy(() => import("@/pages/chat/ChatPage"));
const CustomerHomePage = lazy(() => import("@/pages/customer/CustomerHomePage"));
const CustomerBookingListPage = lazy(() => import("@/pages/customer/CustomerBookingListPage"));
const CustomerBookingPlaybackPage = lazy(() => import("@/pages/customer/CustomerBookingPlaybackPage"));
const CustomerCreateBookingPage = lazy(() => import("@/pages/customer/CustomerCreateBookingPage"));
const CustomerVoucherHuntPage = lazy(() => import("@/pages/customer/CustomerVoucherHuntPage"));
const CustomerVoucherWalletPage = lazy(() => import("@/pages/customer/CustomerVoucherWalletPage"));
const CustomerVoucherHistoryPage = lazy(() => import("@/pages/customer/CustomerVoucherHistoryPage"));
const CustomerSupportTicketDetailPage = lazy(() => import("@/pages/customer/CustomerSupportTicketDetailPage"));
const CustomerSupportTicketListPage = lazy(() => import("@/pages/customer/CustomerSupportTicketListPage"));
const CustomerFavoriteVehiclesPage = lazy(() => import("@/pages/customer/CustomerFavoriteVehiclesPage"));
const DisputePage = lazy(() => import("@/pages/disputes/DisputePage"));
const ForbiddenPage = lazy(() => import("@/pages/ForbiddenPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const OwnerHomePage = lazy(() => import("@/pages/owner/OwnerHomePage"));
const OwnerAnalyticsPage = lazy(() => import("@/features/ownerAnalytics/OwnerAnalyticsPage"));
const OwnerBookingListPage = lazy(() => import("@/pages/owner/OwnerBookingListPage"));
const OwnerSupportTicketListPage = lazy(() => import("@/pages/owner/OwnerSupportTicketListPage"));
const OwnerCalendarPage = lazy(() => import("@/features/ownerCalendar/OwnerCalendarPage"));
const OwnerSupportTicketDetailPage = lazy(() => import("@/pages/owner/OwnerSupportTicketDetailPage"));
const OwnerVehicleListPage = lazy(() => import("@/pages/owner/OwnerVehicleListPage"));
const OwnerBookingTrackingPage = lazy(() => import("@/pages/owner/OwnerBookingTrackingPage"));
const OwnerFleetTrackingPage = lazy(() => import("@/pages/owner/OwnerFleetTrackingPage"));
const OwnerBookingPlaybackPage = lazy(() => import("@/pages/owner/OwnerBookingPlaybackPage"));
const OwnerVehicleDetailPage = lazy(() => import("@/pages/owner/OwnerVehicleDetailPage"));
const OwnerVehicleAddPage = lazy(() => import("@/pages/owner/OwnerVehicleAddPage"));
const OwnerVehicleEditPage = lazy(() => import("@/pages/owner/OwnerVehicleEditPage"));
const OwnerPromotionApprovalsPage = lazy(() => import("@/pages/owner/OwnerPromotionsPage"));
const AboutPage = lazy(() => import("@/pages/public/AboutPage"));
const BlogDetailPage = lazy(() => import("@/pages/public/BlogDetailPage"));
const BlogListPage = lazy(() => import("@/pages/public/BlogListPage"));
const ForOwnersPage = lazy(() => import("@/pages/public/ForOwnersPage"));
const FaqDetailPage = lazy(() => import("@/pages/public/FaqDetailPage"));
const FaqPage = lazy(() => import("@/pages/public/FaqPage"));
const GuidePage = lazy(() => import("@/pages/public/GuidePage"));
const HowItWorksPage = lazy(() => import("@/pages/public/HowItWorksPage"));
const PolicyPage = lazy(() => import("@/pages/public/PolicyPage"));
const VehicleListPage = lazy(() => import("@/pages/public/VehicleListPage"));
const VehicleDetailPage = lazy(() => import("@/pages/public/VehicleDetailPage"));
const PublicProfilePage = lazy(() => import("@/pages/public/PublicProfilePage"));
const StaffHomePage = lazy(() => import("@/pages/staff/StaffHomePage"));
const StaffDriverLicenseVerificationsPage = lazy(() => import("@/pages/staff/StaffDriverLicenseVerificationsPage"));
const StaffNationalIdVerificationsPage = lazy(() => import("@/pages/staff/StaffNationalIdVerificationsPage"));
const StaffSupportTicketDetailPage = lazy(() => import("@/pages/staff/StaffSupportTicketDetailPage"));
const StaffSupportTicketListPage = lazy(() => import("@/pages/staff/StaffSupportTicketListPage"));
const StaffVehiclesPage = lazy(() => import("@/pages/staff/StaffVehiclesPage"));
const StaffBookingListPage = lazy(() => import("@/pages/staff/StaffBookingListPage"));
const StaffModerationDashboardPage = lazy(() => import("@/pages/staff/StaffModerationDashboardPage"));
const StaffCustomerListPage = lazy(() => import("@/pages/staff/StaffCustomerListPage"));
const StaffOwnerListPage = lazy(() => import("@/pages/staff/StaffOwnerListPage"));
const StaffUserDetailPage = lazy(() => import("@/pages/staff/StaffUserDetailPage"));

function BookingNewRedirect() {
  const [searchParams] = useSearchParams();
  const vehicleId = searchParams.get("vehicleId");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  if (vehicleId) {
    const qs = new URLSearchParams();
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);
    const q = qs.toString();
    return <Navigate to={`/vehicle/${vehicleId}${q ? `?${q}` : ""}`} replace />;
  }
  return <Navigate to="/vehicle" replace />;
}

export default function AppRoutes() {
  const { t } = useTranslation("common");
  const location = useLocation();
  const navigate = useNavigate();
  const authOpen = /^\/(login|register|register-owner|verify-email|forgot-password|reset-password)\/?$/.test(location.pathname);
  const publicPage = location.pathname === "/" || /^\/(vehicle|how-it-works|for-owners|faq|about|blog|policies|huong-dan|users)(\/|$)/.test(location.pathname);
  const [background, setBackground] = useState<Location | null>(publicPage ? location : null);
  useEffect(() => { if (!authOpen && publicPage) setBackground(location); }, [authOpen, publicPage, location]);
  const returnTo = background ? background.pathname + background.search + background.hash : null;
  return (
    <Suspense fallback={<div role="status" className="flex min-h-[40vh] items-center justify-center text-sm text-text-muted">{t("loading")}</div>}>
    <div {...(authOpen ? { inert: "" } : {})}>
    <Routes location={authOpen ? background ?? "/" : location}>
      <Route path="/design" element={<AdminDesignPage />} />
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/vehicle" element={<VehicleListPage />} />
        <Route path="/vehicle/:id" element={<VehicleDetailPage />} />
        <Route path="/users/:id" element={<PublicProfilePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/for-owners" element={<ForOwnersPage />} />
        <Route path="/blog" element={<BlogListPage />} />
        <Route path="/blog/:slug" element={<BlogDetailPage />} />
        <Route path="/privacy" element={<Navigate to="/policies/privacy-policy" replace />} />
        <Route path="/terms" element={<Navigate to="/policies/terms-of-service" replace />} />
        <Route path="/policies/:slug" element={<PolicyPage />} />
        <Route path="/huong-dan/:slug" element={<GuidePage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/faq/:slug" element={<FaqDetailPage />} />
        <Route path="/booking/new" element={<BookingNewRedirect />} />
        <Route path="/booking/list" element={<Navigate to="/customer/bookings" replace />} />
        <Route path="/booking/manage" element={<Navigate to="/owner/bookings" replace />} />
        <Route path="/booking/:id" element={<BookingDetailPage />} />
            <Route path="/booking/:id/check-in" element={<BookingDetailPage />} />
            <Route path="/booking/:id/check-out" element={<BookingDetailPage />} />
      </Route>

      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/register-owner" element={<OwnerRegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          {/* Account - all roles */}
          <Route path="/account" element={<AccountPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/my-violations" element={<ViolationListPage />} />
          <Route path="/my-violations/:id" element={<ViolationDetailPage />} />
          <Route path="/account/profile" element={<ProfilePage />} />
          <Route path="/account/reviews" element={<AccountReviewsPage />} />
          <Route path="/account/bank" element={<BankInfoPage />} />
          <Route path="/account/verification" element={<VerificationOverviewPage />} />
          <Route path="/account/verification/cccd" element={<CccdVerificationPage />} />
          <Route path="/account/verification/drivers-license" element={<DriverLicenseVerificationPage />} />
          <Route path="/account/verification/national-id" element={<Navigate to="/account/verification/cccd" replace />} />
          <Route path="/account/security/password" element={<ChangePasswordPage />} />
          <Route path="/account/wallet" element={<WalletPage />} />
          <Route path="/account/security/sessions" element={<LoginSessionsPage />} />
          <Route path="/change-password" element={<Navigate to="/account/security/password" replace />} />
          <Route path="/logout" element={<LogoutPage />} />
          <Route path="/khong-co-quyen" element={<ForbiddenPage />} />

          <Route element={<RoleRoute roles={["Staff", "Admin"]} />}>
            <Route path="/moderation/violations/:id" element={<ViolationDetailPage staff />} />
            <Route path="/support-tickets/:id" element={<StaffSupportTicketDetailPage />} />
          </Route>

          <Route element={<RoleRoute roles={["Customer", "Owner"]} />}>
            <Route path="/availability-alerts" element={<AvailabilityAlertsPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/chat/booking/:bookingId" element={<ChatPage />} />
          </Route>

          <Route element={<RoleRoute roles={["Customer"]} />}>
            <Route path="/customer" element={<CustomerHomePage />} />
            <Route path="/customer/bookings" element={<CustomerBookingListPage />} />
            <Route path="/customer/bookings/new" element={<CustomerCreateBookingPage />} />
            <Route path="/customer/bookings/:id" element={<BookingDetailPage />} />
            <Route path="/customer/bookings/:id/playback" element={<CustomerBookingPlaybackPage />} />
            <Route path="/customer/bookings/:id/check-in" element={<BookingDetailPage />} />
            <Route path="/customer/bookings/:id/check-out" element={<BookingDetailPage />} />
            <Route path="/customer/favorites" element={<CustomerFavoriteVehiclesPage />} />
            <Route path="/customer/disputes" element={<DisputePage />} />
            <Route path="/customer/support-tickets" element={<CustomerSupportTicketListPage />} />
            <Route path="/customer/support-tickets/:id" element={<CustomerSupportTicketDetailPage />} />
            <Route path="/customer/promotions" element={<Navigate to="/customer/voucher-hunt" replace />} />
            <Route path="/customer/voucher-hunt" element={<CustomerVoucherHuntPage />} />
            <Route path="/customer/voucher-wallet" element={<CustomerVoucherWalletPage />} />
            <Route path="/customer/voucher-history" element={<CustomerVoucherHistoryPage />} />
            <Route path="/become-owner" element={<BecomeOwnerPage />} />
            <Route path="/become-owner/cccd" element={<CccdVerificationPage />} />
            <Route path="/become-owner/bank" element={<BankInfoPage />} />
            <Route path="/become-owner/pending" element={<OwnerPendingPage />} />
          </Route>

          <Route element={<RoleRoute roles={["Owner"]} />}>
            <Route path="/owner" element={<OwnerHomePage />} />
            <Route path="/owner/statistics" element={<OwnerAnalyticsPage />} />
            <Route path="/owner/calendar" element={<OwnerCalendarPage />} />
            <Route path="/owner/tracking" element={<OwnerFleetTrackingPage />} />
            <Route path="/owner/bookings" element={<OwnerBookingListPage />} />
            <Route path="/owner/bookings/:id" element={<BookingDetailPage />} />
            <Route path="/owner/bookings/:id/tracking" element={<OwnerBookingTrackingPage />} />
            <Route path="/owner/bookings/:id/playback" element={<OwnerBookingPlaybackPage />} />
            <Route path="/owner/bookings/:id/check-in" element={<BookingDetailPage />} />
            <Route path="/owner/bookings/:id/check-out" element={<BookingDetailPage />} />
            <Route path="/owner/support-tickets" element={<OwnerSupportTicketListPage />} />
            <Route path="/owner/support-tickets/:id" element={<OwnerSupportTicketDetailPage />} />
            <Route path="/owner/disputes" element={<DisputePage />} />
            <Route path="/owner/vehicles" element={<OwnerVehicleListPage />} />
            <Route path="/owner/vehicles/car" element={<OwnerVehicleListPage />} />
            <Route path="/owner/vehicles/motorbike" element={<OwnerVehicleListPage />} />
            <Route path="/owner/vehicles/add" element={<OwnerVehicleAddPage />} />
            <Route path="/owner/vehicles/:id" element={<OwnerVehicleDetailPage />} />
            <Route path="/owner/vehicles/:id/edit" element={<OwnerVehicleEditPage />} />
            <Route path="/owner/promotions" element={<OwnerPromotionApprovalsPage />} />
          </Route>

          <Route element={<RoleRoute roles={["Staff"]} />}>
            <Route path="/staff" element={<StaffHomePage />} />
            <Route path="/staff/posts" element={<AdminPostDashboardPage role="Staff" />} />
            <Route path="/staff/violations" element={<ViolationListPage staff />} />
            <Route path="/staff/violations/:id" element={<ViolationDetailPage staff />} />
            {reportSections.map(section => <Route key={section.id} path={`/staff/reports${section.path}`} element={section.id === "exports" ? <ReportCenterPage /> : section.id === "vehicleDetails" ? <OwnerAnalyticsPage system /> : <StatisticalReportsPage section={section.id} />} />)}
            <Route path="/staff/users/customers" element={<StaffCustomerListPage />} />
            <Route path="/staff/users/owners" element={<StaffOwnerListPage />} />
            <Route path="/staff/users/:id" element={<StaffUserDetailPage />} />
            <Route path="/staff/bookings" element={<StaffBookingListPage />} />
            <Route path="/staff/bookings/:id" element={<BookingDetailPage />} />
            <Route path="/staff/bookings/:id/check-in" element={<BookingDetailPage />} />
            <Route path="/staff/bookings/:id/check-out" element={<BookingDetailPage />} />
            <Route path="/staff/moderation" element={<StaffModerationDashboardPage />} />
            <Route path="/staff/vehicles" element={<StaffVehiclesPage />} />
            <Route path="/staff/vehicles/:id" element={<StaffVehiclesPage />} />
            <Route path="/staff/vehicle-documents" element={<StaffVehiclesPage />} />
            <Route path="/staff/vehicle-documents/:id" element={<StaffVehiclesPage />} />
            <Route path="/staff/vehicle-listings" element={<StaffVehiclesPage />} />
            <Route path="/staff/vehicle-listings/:id" element={<StaffVehiclesPage />} />
            <Route path="/staff/driver-license-verifications" element={<StaffDriverLicenseVerificationsPage />} />
            <Route path="/staff/national-id-verifications" element={<StaffNationalIdVerificationsPage />} />
            <Route path="/staff/disputes" element={<DisputePage />} />
            <Route path="/staff/support-tickets" element={<StaffSupportTicketListPage />} />
            <Route path="/staff/support-tickets/quality" element={<SupportQualityPage />} />
            <Route path="/staff/support-tickets/:id" element={<StaffSupportTicketDetailPage />} />
            <Route path="/staff/withdrawals" element={<AdminWithdrawalsPage />} />
            <Route path="/staff/wallets" element={<AdminWalletsPage />} />
            <Route path="/staff/finance" element={<AdminFinancePage />} />
            <Route path="/staff/broadcast" element={<AdminBroadcastNotificationPage />} />
          </Route>

          <Route element={<RoleRoute roles={["Admin"]} />}>
            <Route path="/admin" element={<AdminHomePage />} />
            <Route path="/admin/dashboard/analytics" element={<AdminDashboardAnalyticsPage />} />
            {reportSections.map(section => <Route key={section.id} path={`/admin/reports${section.path}`} element={section.id === "exports" ? <ReportCenterPage /> : section.id === "vehicleDetails" ? <OwnerAnalyticsPage system /> : <StatisticalReportsPage section={section.id} />} />)}
            <Route path="/admin/support-tickets" element={<StaffSupportTicketListPage />} />
            <Route path="/admin/support-tickets/quality" element={<SupportQualityPage />} />
            <Route path="/admin/support-tickets/:id" element={<StaffSupportTicketDetailPage />} />
            <Route path="/admin/moderation" element={<AdminModerationDashboardPage />} />
            <Route path="/admin/violations" element={<ViolationListPage staff />} />
            <Route path="/admin/violations/:id" element={<ViolationDetailPage staff />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/users/customers" element={<AdminCustomerListPage />} />
            <Route path="/admin/users/owners" element={<AdminOwnerListPage />} />
            <Route path="/admin/users/staffs" element={<AdminStaffListPage />} />
            <Route path="/admin/users/:id" element={<AdminUserDetailPage />} />
            <Route path="/admin/users/:id/ratings" element={<AdminUserRatingsPage />} />
            <Route path="/admin/users/:id/bookings" element={<AdminUserBookingsPage />} />
            <Route path="/admin/vehicles" element={<AdminVehiclesPage />} />
            <Route path="/admin/vehicles/:id" element={<AdminVehiclesPage />} />
            <Route path="/admin/vehicle-documents" element={<AdminVehiclesPage />} />
            <Route path="/admin/vehicle-documents/:id" element={<AdminVehiclesPage />} />
            <Route path="/admin/vehicle-listings" element={<AdminVehiclesPage />} />
            <Route path="/admin/vehicle-listings/:id" element={<AdminVehiclesPage />} />
            <Route path="/admin/cms-pages" element={<AdminCmsPagesPage />} />
            <Route path="/admin/cms-pages/create" element={<AdminCmsEditPage />} />
            <Route path="/admin/cms-pages/:id/edit" element={<AdminCmsEditPage />} />
            <Route path="/admin/driver-license-verifications" element={<AdminDriverLicenseVerificationsPage />} />
            <Route path="/admin/national-id-verifications" element={<AdminNationalIdVerificationsPage />} />
            <Route path="/admin/disputes" element={<DisputePage />} />
            <Route path="/admin/posts" element={<AdminPostDashboardPage />} />
            <Route path="/admin/posts/owners" element={<AdminOwnerVehiclesPage />} />
            <Route path="/admin/posts/owners/:ownerId" element={<AdminOwnerVehicleListPage />} />
            <Route path="/admin/vehicle-catalog" element={<AdminVehicleCatalogPage />} />
            <Route path="/admin/vehicle-brands" element={<AdminVehicleBrandsPage />} />
            <Route path="/admin/vehicle-models" element={<AdminVehicleModelsPage />} />
            <Route path="/admin/car-variants" element={<AdminCarVariantsPage />} />
            <Route path="/admin/motorbike-variants" element={<AdminMotorbikeVariantsPage />} />
            <Route path="/admin/driver-license-classes" element={<AdminDriverLicenseClassesPage />} />
            <Route path="/admin/vehicle-features" element={<AdminVehicleFeaturesPage />} />
            <Route path="/admin/pricing-regions" element={<AdminPricingRegionsPage />} />
            <Route path="/admin/areas" element={<AdminAreasPage />} />
            <Route path="/admin/vehicle-model-pricings" element={<AdminVehicleModelPricingsPage />} />
            <Route path="/admin/pricing-rules" element={<AdminPricingRulesPage />} />
            <Route path="/admin/platform-fee-rules" element={<AdminPlatformFeeRulesPage />} />
            <Route path="/admin/promotions" element={<AdminPromotionsPage />} />
            <Route path="/admin/banners" element={<AdminBannersPage />} />
            <Route path="/admin/system-config" element={<AdminSystemConfigPage />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogPage />} />
            <Route path="/admin/auth-activities" element={<AdminAuthActivityPage />} />
            <Route path="/admin/ai-system" element={<AdminAiSystemPage />} />
            <Route path="/admin/withdrawals" element={<AdminWithdrawalsPage />} />
            <Route path="/admin/wallets" element={<AdminWalletsPage />} />
            <Route path="/admin/finance" element={<AdminFinancePage />} />
            <Route path="/admin/bookings" element={<StaffBookingListPage />} />
            <Route path="/admin/bookings/:id" element={<BookingDetailPage />} />
            <Route path="/admin/bookings/:id/check-in" element={<BookingDetailPage />} />
            <Route path="/admin/bookings/:id/check-out" element={<BookingDetailPage />} />
            <Route path="/admin/broadcast" element={<AdminBroadcastNotificationPage />} />
            <Route path="/admin/notification-logs" element={<AdminNotificationLogPage />} />
            <Route path="/admin/email-accounts" element={<AdminEmailAccountsPage />} />
          </Route>
        </Route>

      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </div>
    {authOpen && <AuthModalContext.Provider value={{ onClose: () => navigate(returnTo ?? "/", { replace: true }), returnTo }}>
      <Suspense fallback={<div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/45 backdrop-blur-sm" role="status"><span className="rounded-xl bg-surface-card px-6 py-4 text-sm text-text-primary">{t("opening")}</span></div>}>
        <Routes location={location}>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/register-owner" element={<OwnerRegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>
        </Routes>
      </Suspense>
    </AuthModalContext.Provider>}
    </Suspense>
  );
}
