import BookingPlaybackView from "@/features/tracking/components/BookingPlaybackView";

/** Trang phát lại hành trình cho khách thuê — dùng chung view với chủ xe. */
export default function CustomerBookingPlaybackPage() {
  return <BookingPlaybackView backTo="/customer/bookings" />;
}
