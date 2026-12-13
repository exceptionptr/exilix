// Shared Exile UI-style controls. Classes are in App.css (.ex-*); use these
// for settings pages and widgets instead of daisyUI widgets.
import type { JSX } from "@solidjs/web/jsx-runtime";
import { createSignal, Show } from "solid-js";

export function Section(props: { title: string; children: JSX.Element }) {
  return (
    <section class="flex flex-col gap-2">
      <h3 class="ex-heading">{props.title}</h3>
      <div class="flex flex-col gap-2 px-1">{props.children}</div>
    </section>
  );
}

function Label(props: { label: string; description?: string }) {
  return (
    <div class="flex min-w-0 flex-col">
      <span>{props.label}</span>
      <Show when={props.description}>
        <span class="ex-hint">{props.description}</span>
      </Show>
    </div>
  );
}

/** A label on the left, controls on the right. */
export function Row(props: {
  label: string;
  description?: string;
  children?: JSX.Element;
}) {
  return (
    <div class="flex items-center justify-between gap-4">
      <Label label={props.label} description={props.description} />
      <div class="flex shrink-0 items-center gap-2">{props.children}</div>
    </div>
  );
}

export function Toggle(props: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label class="flex cursor-pointer items-center justify-between gap-4">
      <Label label={props.label} description={props.description} />
      <input
        type="checkbox"
        class="ex-check"
        checked={props.checked}
        onChange={(e) => props.onChange(e.currentTarget.checked)}
      />
    </label>
  );
}

export function Slider(props: {
  label: string;
  description?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  onInput: (value: number) => void;
}) {
  return (
    <div class="flex flex-col gap-1">
      <div class="flex items-end justify-between gap-4">
        <Label label={props.label} description={props.description} />
        <span class="tabular-nums">
          {props.format ? props.format(props.value) : props.value}
        </span>
      </div>
      <input
        type="range"
        class="ex-range w-full"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onInput={(e) => props.onInput(Number(e.currentTarget.value))}
      />
    </div>
  );
}

/** A button that asks once more before a destructive action. */
export function ConfirmButton(props: {
  label: string;
  question: string;
  confirm: string;
  onConfirm: () => void | Promise<void>;
}) {
  const [asking, setAsking] = createSignal(false);
  return (
    <Show
      when={asking()}
      fallback={
        <button
          type="button"
          class="ex-button ex-danger"
          onClick={() => setAsking(true)}
        >
          {props.label}
        </button>
      }
    >
      <div class="flex items-center gap-2">
        <span>{props.question}</span>
        <button
          type="button"
          class="ex-button ex-danger"
          onClick={async () => {
            await props.onConfirm();
            setAsking(false);
          }}
        >
          {props.confirm}
        </button>
        <button
          type="button"
          class="ex-button"
          onClick={() => setAsking(false)}
        >
          cancel
        </button>
      </div>
    </Show>
  );
}
