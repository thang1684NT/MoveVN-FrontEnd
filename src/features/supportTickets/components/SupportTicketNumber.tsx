export default function SupportTicketNumber({ value }: { value: string }) {
  const label = /^AI-[a-f\d]{32}$/i.test(value) ? value.slice(0, 11) : value;

  return <span title={value}>{label}</span>;
}
