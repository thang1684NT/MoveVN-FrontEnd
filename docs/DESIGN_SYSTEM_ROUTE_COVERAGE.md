# Route coverage — MoveVN web

Inventory: 164 literal route entries and 12 generated admin/staff report routes, including redirects and the fallback. The router and permissions are retained.

Every rendered route inherits the shared font, semantic palette, focus and form/table foundation. The table identifies its implementation module; redirects inherit the destination layout. “Smoke” means an isolated API-unavailable render and viewport check, not proof of every successful business action. Successful fixture scenarios and viewport-family checks are listed in `DESIGN_SYSTEM_VERIFICATION.md`.

| Route | Module | Presentation coverage | Browser check |
| --- | --- | --- | --- |
| `/` | `src/pages/public/HomePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/vehicle` | `src/pages/public/VehicleListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/vehicle/:id` | `src/pages/public/VehicleDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/users/:id` | `src/pages/public/PublicProfilePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/about` | `src/pages/public/AboutPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/how-it-works` | `src/pages/public/HowItWorksPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/for-owners` | `src/pages/public/ForOwnersPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/blog` | `src/pages/public/BlogListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/blog/:slug` | `src/pages/public/BlogDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/privacy` | `src/routes/AppRoutes.tsx` | Existing redirect retained | Smoke |
| `/terms` | `src/routes/AppRoutes.tsx` | Existing redirect retained | Smoke |
| `/policies/:slug` | `src/pages/public/PolicyPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/huong-dan/:slug` | `src/pages/public/GuidePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/faq` | `src/pages/public/FaqPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/faq/:slug` | `src/pages/public/FaqDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/booking/new` | `src/routes/AppRoutes.tsx` | Existing redirect retained | Smoke |
| `/booking/list` | `src/routes/AppRoutes.tsx` | Existing redirect retained | Smoke |
| `/booking/manage` | `src/routes/AppRoutes.tsx` | Existing redirect retained | Smoke |
| `/booking/:id` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/booking/:id/check-in` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/booking/:id/check-out` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/login` | `src/pages/auth/LoginPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/register` | `src/pages/auth/RegisterPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/register-owner` | `src/pages/auth/OwnerRegisterPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/verify-email` | `src/pages/auth/VerifyEmailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/forgot-password` | `src/pages/auth/ForgotPasswordPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/reset-password` | `src/pages/auth/ResetPasswordPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account` | `src/pages/account/AccountPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/my-violations` | `src/features/violations/ViolationListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/my-violations/:id` | `src/features/violations/ViolationDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/profile` | `src/pages/account/ProfilePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/bank` | `src/pages/customer/BankInfoPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/verification` | `src/pages/account/VerificationOverviewPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/verification/cccd` | `src/pages/customer/CccdVerificationPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/verification/drivers-license` | `src/pages/customer/DriverLicenseVerificationPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/verification/national-id` | `src/routes/AppRoutes.tsx` | Existing redirect retained | Smoke |
| `/account/security/password` | `src/pages/account/ChangePasswordPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/wallet` | `src/pages/account/WalletPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/account/security/sessions` | `src/pages/account/LoginSessionsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/change-password` | `src/routes/AppRoutes.tsx` | Existing redirect retained | Smoke |
| `/logout` | `src/pages/account/LogoutPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/khong-co-quyen` | `src/pages/ForbiddenPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/moderation/violations/:id` | `src/features/violations/ViolationDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/support-tickets/:id` | `src/pages/staff/StaffSupportTicketDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/chat` | `src/pages/chat/ChatPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/chat/booking/:bookingId` | `src/pages/chat/ChatPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer` | `src/pages/customer/CustomerHomePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/bookings` | `src/pages/customer/CustomerBookingListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/bookings/new` | `src/pages/customer/CustomerCreateBookingPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/bookings/:id` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/bookings/:id/check-in` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/bookings/:id/check-out` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/favorites` | `src/pages/customer/CustomerFavoriteVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/disputes` | `src/pages/disputes/DisputePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/support-tickets` | `src/pages/customer/CustomerSupportTicketListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/support-tickets/:id` | `src/pages/customer/CustomerSupportTicketDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/promotions` | `src/pages/customer/CustomerPromotionsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/voucher-hunt` | `src/pages/customer/CustomerVoucherHuntPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/customer/voucher-wallet` | `src/pages/customer/CustomerVoucherWalletPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/become-owner` | `src/pages/customer/BecomeOwnerPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/become-owner/cccd` | `src/pages/customer/CccdVerificationPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/become-owner/bank` | `src/pages/customer/BankInfoPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/become-owner/pending` | `src/pages/customer/OwnerPendingPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner` | `src/pages/owner/OwnerHomePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/statistics` | `src/pages/owner/OwnerHomePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/calendar` | `src/features/ownerCalendar/OwnerCalendarPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/bookings` | `src/pages/owner/OwnerBookingListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/bookings/:id` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/bookings/:id/check-in` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/bookings/:id/check-out` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/support-tickets` | `src/pages/owner/OwnerSupportTicketListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/support-tickets/:id` | `src/pages/owner/OwnerSupportTicketDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/disputes` | `src/pages/disputes/DisputePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/vehicles` | `src/pages/owner/OwnerVehicleListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/vehicles/car` | `src/pages/owner/OwnerVehicleListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/vehicles/motorbike` | `src/pages/owner/OwnerVehicleListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/vehicles/add` | `src/pages/owner/OwnerVehicleAddPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/vehicles/:id` | `src/pages/owner/OwnerVehicleDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/vehicles/:id/edit` | `src/pages/owner/OwnerVehicleEditPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/owner/promotions` | `src/pages/owner/OwnerPromotionsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff` | `src/pages/staff/StaffHomePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/violations` | `src/features/violations/ViolationListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/violations/:id` | `src/features/violations/ViolationDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/users/customers` | `src/pages/staff/StaffCustomerListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/users/owners` | `src/pages/staff/StaffOwnerListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/users/:id` | `src/pages/staff/StaffUserDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/bookings` | `src/pages/staff/StaffBookingListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/bookings/:id` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/bookings/:id/check-in` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/bookings/:id/check-out` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/moderation` | `src/pages/staff/StaffModerationDashboardPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/vehicles` | `src/pages/staff/StaffVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/vehicles/:id` | `src/pages/staff/StaffVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/vehicle-documents` | `src/pages/staff/StaffVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/vehicle-documents/:id` | `src/pages/staff/StaffVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/vehicle-listings` | `src/pages/staff/StaffVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/vehicle-listings/:id` | `src/pages/staff/StaffVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/driver-license-verifications` | `src/pages/staff/StaffDriverLicenseVerificationsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/national-id-verifications` | `src/pages/staff/StaffNationalIdVerificationsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/disputes` | `src/pages/disputes/DisputePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/support-tickets` | `src/pages/staff/StaffSupportTicketListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/support-tickets/quality` | `src/pages/support/SupportQualityPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/support-tickets/:id` | `src/pages/staff/StaffSupportTicketDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/withdrawals` | `src/pages/admin/AdminWithdrawalsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/wallets` | `src/pages/admin/AdminWalletsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/finance` | `src/pages/admin/AdminFinancePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/staff/broadcast` | `src/pages/admin/AdminBroadcastNotificationPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin` | `src/pages/admin/AdminHomePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/support-tickets` | `src/pages/staff/StaffSupportTicketListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/support-tickets/quality` | `src/pages/support/SupportQualityPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/support-tickets/:id` | `src/pages/staff/StaffSupportTicketDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/moderation` | `src/pages/admin/AdminModerationDashboardPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/violations` | `src/features/violations/ViolationListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/violations/:id` | `src/features/violations/ViolationDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/users` | `src/pages/admin/AdminUsersPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/users/customers` | `src/pages/admin/AdminCustomerListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/users/owners` | `src/pages/admin/AdminOwnerListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/users/staffs` | `src/pages/admin/AdminStaffListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/users/:id` | `src/pages/admin/AdminUserDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/users/:id/ratings` | `src/pages/admin/AdminUserRatingsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/users/:id/bookings` | `src/pages/admin/AdminUserBookingsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicles` | `src/pages/admin/AdminVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicles/:id` | `src/pages/admin/AdminVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-documents` | `src/pages/admin/AdminVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-documents/:id` | `src/pages/admin/AdminVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-listings` | `src/pages/admin/AdminVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-listings/:id` | `src/pages/admin/AdminVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/cms-pages` | `src/pages/admin/AdminCmsPagesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/cms-pages/create` | `src/pages/admin/AdminCmsEditPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/cms-pages/:id/edit` | `src/pages/admin/AdminCmsEditPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/driver-license-verifications` | `src/pages/admin/AdminDriverLicenseVerificationsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/national-id-verifications` | `src/pages/admin/AdminNationalIdVerificationsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/disputes` | `src/pages/disputes/DisputePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/posts` | `src/pages/admin/AdminPostDashboardPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/posts/owners` | `src/pages/admin/AdminOwnerVehiclesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/posts/owners/:ownerId` | `src/pages/admin/AdminOwnerVehicleListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-catalog` | `src/pages/admin/AdminVehicleCatalogPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-brands` | `src/pages/admin/AdminVehicleBrandsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-models` | `src/pages/admin/AdminVehicleModelsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/car-variants` | `src/pages/admin/AdminCarVariantsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/motorbike-variants` | `src/pages/admin/AdminMotorbikeVariantsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/driver-license-classes` | `src/pages/admin/AdminDriverLicenseClassesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-features` | `src/pages/admin/AdminVehicleFeaturesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/pricing-regions` | `src/pages/admin/AdminPricingRegionsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/areas` | `src/pages/admin/AdminAreasPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/vehicle-model-pricings` | `src/pages/admin/AdminVehicleModelPricingsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/pricing-rules` | `src/pages/admin/AdminPricingRulesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/platform-fee-rules` | `src/pages/admin/AdminPlatformFeeRulesPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/promotions` | `src/pages/admin/AdminPromotionsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/banners` | `src/pages/admin/AdminBannersPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/system-config` | `src/pages/admin/AdminSystemConfigPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/audit-logs` | `src/pages/admin/AdminAuditLogPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/auth-activities` | `src/pages/admin/AdminAuthActivityPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/ai-system` | `src/pages/admin/AdminAiSystemPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/withdrawals` | `src/pages/admin/AdminWithdrawalsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/wallets` | `src/pages/admin/AdminWalletsPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/finance` | `src/pages/admin/AdminFinancePage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/bookings` | `src/pages/staff/StaffBookingListPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/bookings/:id` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/bookings/:id/check-in` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/bookings/:id/check-out` | `src/pages/booking/BookingDetailPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/broadcast` | `src/pages/admin/AdminBroadcastNotificationPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/notification-logs` | `src/pages/admin/AdminNotificationLogPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `*` | `src/pages/NotFoundPage.tsx` | Shared tokens/components and role/public shell | Smoke |
| `/admin/reports` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/admin/reports/bookings` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/admin/reports/vehicles` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/admin/reports/users` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/admin/reports/operations` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/admin/reports/exports` | `src/pages/reports/ReportCenterPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/staff/reports` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/staff/reports/bookings` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/staff/reports/vehicles` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/staff/reports/users` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/staff/reports/operations` | `src/pages/reports/StatisticalReportsPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |
| `/staff/reports/exports` | `src/pages/reports/ReportCenterPage.tsx` | Report components, filters, data charts and exports | Smoke + report regression |

The generated test inventory is `tests/fixtures/design-system-routes.json`. Parameter samples exercise handled error states; seeded success-flow tests use their own valid fixture IDs. Native mobile routes are outside this inventory.
