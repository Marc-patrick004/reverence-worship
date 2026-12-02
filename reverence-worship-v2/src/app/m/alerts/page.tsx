import { MobileAlertsList } from "@/components/mobile-alerts";

export const metadata = { title: "Alerts" };

export default function MobileAlertsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Alerts</h1>
      <MobileAlertsList showMarkAll />
    </div>
  );
}
