import BookingPlaybackView from "@/features/tracking/components/BookingPlaybackView";

/** Trang phát lại hành trình cho chủ xe — dùng chung view với khách thuê. */
export default function OwnerBookingPlaybackPage() {
  return <BookingPlaybackView backTo="/owner/bookings" />;
}
