import { useLayoutEffect, useRef } from "react";
import { useMotionAllowed } from "../landingMotion.js";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { CodingBot } from "./HeroArt.jsx";
import { FlowButton } from "./FlowMotion.jsx";

export async function closeDialog(dialog, result = "") {
  if (!dialog?.open || dialog.hasAttribute("data-closing")) return;
  dialog.setAttribute("data-closing", "");
  dialog.querySelector(".dialog-body").inert = true;
  const exit = dialog.getAnimations().find(animation => ["dialog-out", "auth-out", "unsave-out"].includes(animation.animationName));
  // Reduced motion skips the animation and can also cancel it mid-close.
  if (exit) await Promise.allSettled([exit.finished]);
  if (dialog.open) dialog.close(result);
}

export default function FlowDialog({ className, busy = false, mascotCue, authStep, closing, children, ...props }) {
  const dialog = useRef(null);
  const moving = useMotionAllowed();
  const resize = moving && Boolean(authStep);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node.open) node.showModal();
  }, []);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (closing) {
      closeDialog(node);
      return;
    }
    if (!authStep) return;
    const body = node.querySelector(".dialog-body");
    body.scrollTop = 0;
    const target = body.querySelector("input:enabled:not([type=hidden])") || body.querySelector("h2");
    if (target?.tagName === "H2") target.tabIndex = -1;
    target?.focus({ preventScroll: true });
  }, [authStep, closing]);

  useLayoutEffect(() => {
    if (!resize) return;
    const node = dialog.current;
    const body = node.querySelector(".dialog-body");
    let height = body.offsetHeight;
    let animation;
    const observer = new ResizeObserver(() => {
      const next = body.offsetHeight;
      if (height === next || node.hasAttribute("data-closing")) return;
      const from = animation?.playState === "running" ? node.offsetHeight : height;
      height = next;
      animation?.cancel();
      animation = node.animate([{ height: from + "px" }, { height: next + "px" }],
        { duration: 240, easing: "cubic-bezier(.22,.8,.26,1)" });
    });
    observer.observe(body);
    return () => { observer.disconnect(); animation?.cancel(); };
  }, [resize]);

  return (
    <ReducedMotionConfig>
      <dialog
        {...props}
        ref={dialog}
        data-auth-step={authStep}
        onClose={event => {
          props.onClose?.(event);
          if (authStep && document.activeElement === document.body) {
            document.querySelector(".nav-member, .nav-profile, .nav-account, main")?.focus({ preventScroll: true });
          }
        }}
        className={`flow-dialog ${className}`}
        onCancel={event => {
          event.preventDefault();
          if (!busy) closeDialog(dialog.current);
        }}
      >
        <div className="dialog-body">
          <div key={mascotCue} data-mascot-cue={mascotCue} aria-hidden="true"><CodingBot greeting={authStep === "welcome"} /></div>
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
