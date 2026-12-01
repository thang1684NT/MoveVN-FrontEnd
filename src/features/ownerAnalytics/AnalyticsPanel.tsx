import { useContext, type ComponentProps } from "react";
import SectionPanel from "@/components/dashboard/SectionPanel";
import ReportPanel from "@/features/reporting/components/ReportPanel";
import { AnalyticsReportPresentation } from "./analyticsPresentationContext";

export default function AnalyticsPanel({ tone, icon, ...props }: ComponentProps<typeof ReportPanel>) {
  const reportPresentation = useContext(AnalyticsReportPresentation);
  return reportPresentation ? <ReportPanel {...props} tone={tone} icon={icon} /> : <SectionPanel {...props} />;
}
