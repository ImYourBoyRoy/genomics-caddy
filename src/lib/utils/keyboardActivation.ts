// ./src/lib/utils/keyboardActivation.ts
/*
Module Docstring:
Purpose: Make a click-only element (such as a selectable table row) work from the keyboard.
Responsibilities:
- Turn Enter and Space on the element itself into the same action as a click.
- Ignore key presses that bubble up from controls inside the element.
Key Inputs: the action to run.
Key Outputs: a keydown handler for `onkeydown={...}`.
Operational Notes: pair it with `tabindex="0"`; the global focus ring in theme.css draws the ring.
*/

export function isActivationKey(key: string): boolean {
  return key === 'Enter' || key === ' ' || key === 'Spacebar';
}

export function activateOnKey(action: () => void): (event: KeyboardEvent) => void {
  return (event) => {
    if (event.target !== event.currentTarget) return;
    if (!isActivationKey(event.key)) return;
    event.preventDefault();
    action();
  };
}
