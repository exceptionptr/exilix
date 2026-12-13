import { passthrough } from "@/lib/Passthrough";
import { Errored, Loading, Show } from "solid-js";
import type { ParentComponent } from "solid-js";

export const Guard: ParentComponent<{
  name: string;
  show: boolean;
}> = (props) => {
  return (
    <Show when={props.show}>
      <Errored
        fallback={(error, reset) => (
          <Show when={!passthrough()}>
            <section class="ex-panel ex-window flex max-w-[40em] flex-col gap-2 p-3 select-none">
              <header class="flex items-center justify-between gap-4">
                <h3 class="text-ex-gold">{props.name}</h3>
                <span class="text-[#ff0000]">error</span>
              </header>
              <span class="min-w-0 font-mono text-[0.8em] wrap-break-word text-[#ff8000]">
                {String(error())}
              </span>
              <div>
                <button type="button" class="ex-button" onClick={() => reset()}>
                  restart
                </button>
              </div>
            </section>
          </Show>
        )}
      >
        <Loading>{props.children}</Loading>
      </Errored>
    </Show>
  );
};
