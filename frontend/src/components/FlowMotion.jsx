import { motion } from "motion/react";
import { Button } from "@animate-ui/react/primitives/buttons/button";
import { useMotionTokens } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";

export function FlowButton({ disabled, ...props }) {
  const moving = useMotionAllowed();
  return <Button disabled={disabled} {...props}
    {...(!moving || disabled ? { initial: false, whileTap: undefined } : {})} />;
}

export function FlowLabel({ children }) {
  const moving = useMotionAllowed();
  const { transition } = useMotionTokens();
  return (
    <motion.span key={children} className="flow-label"
      initial={moving ? { opacity: 0.65, y: 5 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={moving ? transition.swap : transition.instant}>
      {children}
    </motion.span>
  );
}

export function FlowNotice({ children, ...props }) {
  const moving = useMotionAllowed();
  const { transition } = useMotionTokens();
  return <motion.p {...props}
    initial={moving ? { opacity: 0.6, y: 4 } : false}
    animate={{ opacity: 1, y: 0 }}
    transition={moving ? transition.reveal : transition.instant}>{children}</motion.p>;
}
