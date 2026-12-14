import chaos from "@/assets/exile-ui/currency/chaos2.png";
import divine from "@/assets/exile-ui/currency/divine2.png";
import exalted from "@/assets/exile-ui/currency/exalted2.png";
import type { Currency } from "@/lib/Prices";

/** Exile UI's currency icons (img/GUI/currency, MIT). */
const ICONS: Record<Currency, string> = { exalted, chaos, divine };

export function CurrencyIcon(props: { currency: Currency }) {
  return (
    <img
      class="inline-block h-[1.15em]"
      src={ICONS[props.currency]}
      alt={props.currency}
    />
  );
}
