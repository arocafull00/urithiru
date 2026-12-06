import { formatNumber } from "@/lib/format";
import type { Acquisition } from "@/lib/types";

export function AcquisitionRow({ channel, label, rows, android }: {
  channel: Acquisition["rows"][number]["channel"];
  label: string;
  rows: Acquisition["rows"];
  android: boolean;
}) {
  const cell = (platform: "web" | "android") => {
    const row = rows.find((item) => item.channel === channel && item.platform === platform);
    return (
      <td className="text-right">
        <span className="font-medium">{formatNumber(row?.visitors ?? 0)}</span>
        <span className="block text-xs text-muted-foreground">{formatNumber(row?.pageviews ?? 0)} páginas vistas</span>
      </td>
    );
  };
  return (
    <tr>
      <th scope="row" className="border-b px-4 py-3 text-left text-sm font-normal text-foreground">{label}</th>
      {cell("web")}
      {android && cell("android")}
    </tr>
  );
}
