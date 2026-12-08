"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/lib/i18n/client";
import { MAX_MONTHS_PER_PAYMENT } from "@/lib/months";

/** "How many months" for one payment (D-29). Short labels: the form names the range. */
export function MonthCountSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const t = useT();
  return (
    <NativeSelect id={id} name="count" value={String(value)} onChange={(e) => onChange(Number(e.target.value))}>
      {Array.from({ length: MAX_MONTHS_PER_PAYMENT }, (_, i) => i + 1).map((n) => (
        <option key={n} value={n}>
          {t.common.months(n)}
        </option>
      ))}
    </NativeSelect>
  );
}
