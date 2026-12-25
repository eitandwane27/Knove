import {useState} from "react";
import {createRoot} from "react-dom/client";
import {ReducedMotionConfig} from "@animate-ui/react/utils/motion";
import {FlowButton} from "../src/components/FlowMotion";
import {Wordmark} from "../src/components/LandingIntro";
import LandingHero from "../src/components/LandingHero";
import {Compass,BookmarkSimple,StarFour} from "@phosphor-icons/react";
import "@fontsource-variable/gabarito";
import "../src/styles.css";
import "./navbar.css";
function SceneSwitch({ scene, onChange }) {
  return (
    <div className="scene-switch" role="group" aria-label="Project background" data-scene={scene}>
      <button type="button" aria-pressed={scene === "sky"} onClick={() => onChange("sky")}>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M20 2v3m10 7h-3M10 12H7m6-7 2 2m12-2-2 2" fill="none" stroke="#ff9823" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="20" cy="13" r="7.5" fill="#ffbf32" />
          <path d="M8 28a5.5 5.5 0 0 1-1-11 8 8 0 0 1 15.5 1A5 5 0 0 1 23 28Z" fill="white" stroke="#52a8f5" strokeWidth="2.2" />
          <path d="M8 25h15" stroke="#c8eaff" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        Sky
      </button>
      <button type="button" aria-pressed={scene === "space"} onClick={() => onChange("space")}>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path fill="#ffca52" stroke="#ee9d29" strokeWidth="1.2" d="M16 3A13 13 0 1 0 29 20 12 12 0 0 1 16 3Z" />
          <path fill="#9893ff" d="M23 2Q24 8 29 8Q24 9 23 14Q22 9 17 8Q22 7 23 2M29 12l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" />
        </svg>
        Space
      </button>
    </div>
  );
}


function Preview(){
  const [mode,select]=useState(0);
  const [space,setSpace]=useState(false);
  const [open,toggle]=useState("");
  function change(scene){
    setSpace(scene==="space");
    document.querySelectorAll("main .scene-switch button")[Number(scene==="space")]?.click();
  }
  function show(label){toggle(open===label?"":label)}
  return <div data-mode={mode} data-night={space} onKeyDown={e=>{if(e.key==="Escape")toggle("")}}>
    <header className="app-heading"><div className="app-heading-inner">
      <a className="wordmark" href="#" aria-label="Knove home"><Wordmark/></a>
      <nav className="app-nav">
        {mode===1 ? <>
          <FlowButton className="explore" onClick={()=>document.querySelector(".landing-actions button").click()}><Compass/>Explore</FlowButton>
          <FlowButton className="explore" onClick={()=>show("Saved projects")}><BookmarkSimple/>Saved</FlowButton>
        </> : <SceneSwitch scene={space?"space":"sky"} onChange={change}/>}
        <FlowButton className="nav-member" aria-label="My profile" onClick={()=>show("My profile")}>
          <span className="nav-avatar">H</span><span className="orbit"><StarFour weight="fill"/></span>
          <span className="hint">My profile</span>
        </FlowButton>
        {open && <div className="sample"><b>{open}</b><br/>{open==="My profile"?"HiNa · Preview account":"Your saved projects will appear here."}</div>}
      </nav>
    </div></header>
    <main className="flow-main landing" onClick={e=>{
      toggle("");
      const btn=e.target.closest(".scene-switch button");
      if(btn)setSpace(!!btn.previousElementSibling);
    }}><LandingHero/></main>
    <aside aria-label="Navbar preview">{["A · Playful","B · Explorer","C · Minimal"].map((name,i)=>
      <button key={name} aria-pressed={mode===i} onClick={()=>{select(i);toggle("");window.scrollTo(0,0)}}>{name}</button>)}</aside>
  </div>
}
createRoot(document.querySelector("#root")).render(<ReducedMotionConfig><Preview/></ReducedMotionConfig>);
