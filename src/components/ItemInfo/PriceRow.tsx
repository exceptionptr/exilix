import { Show } from "solid-js";
import { currentLeague, priceLists, priceUnit } from "@/lib/PoeNinja";
import type { Currency } from "@/lib/Prices";
import { CurrencyIcon } from "../ui/CurrencyIcon";
import { itemPrice, priceTypes } from "./itemPrice";
import { pricesBusy } from "./ItemInfoState";
import type { ItemInfo } from "./parse";

function Amount(props: { price: { text: string; currency: Currency } }) {
  return (
    <span class="inline-flex items-center gap-1">
      {props.price.text}
      <CurrencyIcon currency={props.price.currency} />
    </span>
  );
}

/** poe.ninja's price for a stackable or unique item. */
export function PriceRow(props: { item: ItemInfo }) {
  const price = () =>
    itemPrice(props.item, priceLists(), currentLeague(), priceUnit());
  return (
    <Show when={priceTypes(props.item).length > 0}>
      <div class="item-cell flex min-h-[1.9em] items-center justify-between gap-3 border-t-ex-gold px-2">
        <Show
          when={price()?.each}
          fallback={
            <span class="ex-hint">
              {pricesBusy() ? "loading prices" : "no price on poe.ninja"}
            </span>
          }
        >
          {(each) => <Amount price={each()} />}
        </Show>
        <Show when={price()?.stack}>
          {(stack) => (
            <span class="inline-flex items-center gap-1">
              {props.item.stack}x = <Amount price={stack()} />
            </span>
          )}
        </Show>
        <Show when={price()?.listings}>
          {(n) => <span class="ex-hint">{n()} listed</span>}
        </Show>
      </div>
    </Show>
  );
}
