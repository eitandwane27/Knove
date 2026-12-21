import { useLayoutEffect, useRef } from "react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { CodingBot } from "./HeroArt.jsx";
import { FlowButton } from "./FlowMotion.jsx";

export async function closeDialog(dialog, result = "") {
  if (!dialog?.open || dialog.hasAttribute("data-closing")) return;
  dialog.setAttribute("data-closing", "");
  dialog.querySelector(".dialog-body").inert = true;
  const exit = dialog.getAnimations().find(animation => animation.animationName === "dialog-out");
  // Reduced motion skips the animation and can also cancel it mid-close.
  if (exit) await Promise.allSettled([exit.finished]);
  if (dialog.open) dialog.close(result);
}

export default function FlowDialog({ className, busy = false, mascotCue, children, ...props }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <ReducedMotionConfig>
      <dialog
        {...props}
        ref={dialog}
        className={`flow-dialog ${className}`}
        onCancel={event => {
          event.preventDefault();
          if (!busy) closeDialog(dialog.current);
        }}
      >
        <div className="dialog-body">
          <div key={mascotCue} data-mascot-cue={mascotCue} aria-hidden="true"><CodingBot /></div>
          {children}
          <FlowButton className="dialog-close" type="button" aria-label="Close"
            disabled={busy} onClick={() => closeDialog(dialog.current)}>
            <X size={20} weight="bold" aria-hidden="true" />
          </FlowButton>
        </div>
      </dialog>
    </ReducedMotionConfig>
  );
}
