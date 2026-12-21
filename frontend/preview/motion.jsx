import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { ReducedMotionConfig, useMotionTokens, toCssTiming } from "@animate-ui/react/utils/motion";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { Wordmark } from "../src/components/LandingIntro";
import LandingHero from "../src/components/LandingHero";
import { CodingBot, Planet, LaunchIcon } from "../src/components/HeroArt";
import { FlowButton } from "../src/components/FlowMotion";
import { useMotionAllowed } from "../src/landingMotion";
import "@fontsource-variable/gabarito";
import "../src/styles.css";

function Account({ initial, dismiss }) {
  const [signup, setSignup] = useState(initial === "signup");
  const [closing, setClosing] = useState(false);
  const [content, animate] = useAnimate();
  const dialog = useRef(null);
  const moving = useMotionAllowed();
  const { transition, shift, spring } = useMotionTokens();
  const timing = t => {
    const { duration, easing } = toCssTiming(moving ? t : transition.instant);
    return duration + "ms " + easing;
  };
  useLayoutEffect(() => { dialog.current.showModal() }, []);
  const switching = useRef(false);
  async function swap() {
    if (switching.current || closing) return;
    const x = signup ? -shift.step : shift.step;
    switching.current = true;
    if (moving) await animate(content.current, { x: -x, opacity: 0 }, transition.panelOut);
    if (!content.current) return;
    setSignup(!signup);
    if (moving) await animate(content.current, { x: [x, 0], opacity: [0, 1] }, transition.panelIn);
    switching.current = false;
  }
  function finish() {
    dialog.current.close();
    dismiss();
  }
  const close = () => moving ? setClosing(true) : finish();
  const tucked = { opacity: 0, scale: 0.965 };
  return (
    <motion.dialog className="auth-dialog" ref={dialog} aria-labelledby="title"
      data-closing={closing || undefined}
      style={{ "--auth-overlay": timing(transition.panelIn), "--auth-dismiss": timing(transition.panelOut),
        transformOrigin: "50% 65%", overflowX: "hidden" }}
      initial={moving ? tucked : false}
      animate={closing ? tucked : { opacity: 1, scale: 1 }}
      transition={!moving ? transition.instant : closing ? transition.panelOut :
        { ...spring.entrance, opacity: transition.panelIn }}
      onAnimationComplete={() => { if (closing) finish() }}
      onCancel={event => { event.preventDefault(); close() }}>
      <div aria-hidden="true"><CodingBot /></div>
      <motion.div ref={content}
        initial={moving ? { opacity: 0, x: shift.step / 2 } : false}
        animate={{ opacity: 1, x: 0 }} transition={moving ? transition.panelIn : transition.instant}>
        <header>
          <h2 id="title" aria-live="polite">{signup ? "Create an account" : "Sign in"}</h2>
          <p>Motion preview · No credentials needed</p>
        </header>
        <form onSubmit={event => { event.preventDefault(); close() }}>
          <fieldset>
            <label className="field">Username<input readOnly value="mochi" /></label>
            <label className="field">Password<input readOnly value="••••••••" /></label>
          </fieldset>
          <FlowButton className="btn btn--primary" type="submit">{signup ? "Create account" : "Sign in"}</FlowButton>
        </form>
        <FlowButton className="auth-switch" onClick={swap}>
          {signup ? "Already have an account? " : "New to Knove? "}
          <strong>{signup ? "Sign in" : "Create an account"}</strong>
        </FlowButton>
      </motion.div>
      <FlowButton className="auth-close" aria-label="Close" onClick={close}><X size={20} weight="bold" /></FlowButton>
    </motion.dialog>
  );
}

function Guest() {
  const [mode, setMode] = useState(null);
  return (
    <section className="wrap profile profile-guest">
      <div className="profile-art" aria-hidden="true"><Planet /><CodingBot greeting /><LaunchIcon /></div>
      <header className="profile-overview"><h1>My profile</h1></header>
      <p>Sign in to reopen your saved projects and update their status.</p>
      <div className="profile-access">
        <FlowButton className="btn btn--primary" onClick={() => setMode("login")}>Sign in</FlowButton>
        <FlowButton className="btn btn--secondary" onClick={() => setMode("signup")}>Create an account</FlowButton>
      </div>
      {mode && <Account initial={mode} dismiss={() => setMode(null)} />}
    </section>
  );
}

function Home() {
  const [page, animate] = useAnimate();
  const moving = useMotionAllowed();
  const { transition, shift, spring } = useMotionTokens();
  useLayoutEffect(() => {
    page.current.querySelectorAll('a[href^="#"]').forEach(a => a.href = "/" + a.hash);
    if (!moving) return;
    [".hero-content h1", ".hero-content p", ".hero-content .landing-actions"].forEach((selector, i) => {
      animate(selector, { opacity: [0, 1], x: [-shift.step, 0] }, { ...transition.panelIn, delay: i * .055 });
    });
    animate(".hero-sky", { opacity: [0, 1] }, transition.panelIn);
    animate(".workbench", { scale: [.9, 1], opacity: [0, 1] },
      { ...spring.entrance, delay: .14, opacity: { ...transition.panelIn, delay: .14 } });
  }, [moving]);
  return <div ref={page}><LandingHero /></div>;
}

function Preview() {
  const [home, setHome] = useState(false);
  const [logo, animate] = useAnimate();
  const moving = useMotionAllowed();
  const { transition, shift, spring } = useMotionTokens();
  function navigate(event, next) {
    event.preventDefault();
    if (moving && next) animate("[data-character]", { rotate: [-10, 0], scale: [.87, 1] }, spring.pop);
    window.scrollTo({ top: 0, behavior: "instant" });
    setHome(next);
  }
  return <>
    <style>{`
      body { overflow-x: clip }
      [data-character] { transform-box: fill-box; transform-origin: center }
      .auth-dialog h2 { font-size: clamp(1.25rem, 6vw, 2rem) }
      .auth-dialog header p { font-size: .9rem }
    `}</style>
    <header className="app-heading">
      <div className="app-heading-inner">
        <a ref={logo} className="wordmark" href="#home" aria-label="Knove home" onClick={e => navigate(e, true)}><Wordmark /></a>
        <nav className="app-nav">
          <a className="nav-button" href="#home" aria-current={home ? "page" : undefined} onClick={e => navigate(e, true)}>Project finder</a>
          <a className="nav-button nav-profile" href="#profile" aria-current={!home ? "page" : undefined} onClick={e => navigate(e, false)}>My profile</a>
        </nav>
      </div>
    </header>
    <AnimatePresence mode="wait" initial={false}>
      <motion.main key={String(home)} className={home ? "flow-main landing" : "flow-main"}
        initial={moving && !home ? { opacity: 0, x: shift.step } : false}
        animate={{ opacity: 1, x: 0, transition: moving ? transition.panelIn : transition.instant }}
        exit={{ opacity: 0, x: moving ? (home ? -shift.step : shift.step) : 0,
          transition: moving ? transition.panelOut : transition.instant }}>
        {home ? <Home /> : <Guest />}
      </motion.main>
    </AnimatePresence>
  </>;
}

createRoot(document.getElementById("root")).render(<ReducedMotionConfig><Preview /></ReducedMotionConfig>);
