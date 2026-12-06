import { formatNumber } from "@/lib/format";
import type { SignupSummary } from "@/lib/types";

export function SignupChannelRow({ channel, label, rows }: {
  channel: SignupSummary["rows"][number]["channel"];
  label: string;
  rows: SignupSummary["rows"];
}) {
  const matching = rows.filter((row) => row.channel === channel);
  const sum = (items: typeof matching) => formatNumber(items.reduce((total, row) => total + row.signups, 0));
  return (
    <tr>
      <th scope="row" className="border-b px-4 py-3 text-left text-sm font-normal text-foreground">{label}</th>
      <td className="text-right font-medium">{sum(matching)}</td>
      <td className="text-right">{sum(matching.filter((row) => row.platform === "web"))}</td>
      <td className="text-right">{sum(matching.filter((row) => row.platform === "android"))}</td>
      <td className="text-right">{sum(matching.filter((row) => row.landingHost))}</td>
    </tr>
  );
}
