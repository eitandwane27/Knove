import { useEffect, useState } from "react";

function Preview({ title, children }) {
  return <>
    <div className="preview-title">{title}</div>
    <div className="preview-center beginner-example">{children}</div>
  </>;
}

function Bar({ plates = 0 }) {
  return <svg className="sample-bar" viewBox="0 0 160 40" aria-hidden="true">
    <rect x="1" y="17" width="158" height="6" rx="3" fill="#8698ac" />
    {[false, true].map(flip => (
      <g key={String(flip)} transform={flip ? "translate(160 0) scale(-1 1)" : undefined}>
        {plates ? Array.from({ length: plates }, (_, i) =>
          <rect key={i} x={33 - i * 12} width="10" height="38" y="1" rx="4"
            fill={i === 1 ? "#ff9157" : "currentColor"} />
        ) : <>
          <rect x="27" width="12" height="40" rx="4" fill="currentColor" />
          <rect x="16" y="5" width="9" height="30" rx="4" fill="currentColor" />
        </>}
      </g>
    ))}
  </svg>;
}

function Gym(props) {
  const passes = useProgress(props, 2, 2300, 0) + 1;
  return <Preview title="Gym day pass">
    <div className="day-ticket"><Bar /><b key={passes}>₱{passes * 150}</b></div>
    <span>{passes} day {passes === 1 ? "pass" : "passes"} × ₱150</span>
  </Preview>;
}

function Bills(props) {
  const paid = useProgress(props, 2, 2150, 0);
  return <Preview title="Monthly bills">
    <div className="sample-row" data-paid={paid >= 1}><b>May 10</b> Internet <strong>₱1,200</strong></div>
    <div className="sample-row" data-paid={paid >= 2}><b>May 14</b> Power <strong>₱800</strong></div>
    <span key={paid}>{["₱2,000 left to pay", "₱800 left to pay", "All paid ✓"][paid]}</span>
  </Preview>;
}

function Schedule(props) {
  const week = useProgress(props, 3, 2450, 0);
  return <Preview title="Weekly workout">
    <div className="sample-row"><b>Mon</b> Squats <strong key={week}>3×{8 + week}</strong></div>
    <div className="sample-row"><b>Thu</b> Rows <strong key={week}>3×{10 + week}</strong></div>
    <span>Week {week + 1} of 4</span>
  </Preview>;
}

function useProgress({ playing, paused }, total, interval, fallback) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!playing || paused) return;
    const done = count === total;
    const timer = setTimeout(() => setCount(done ? 0 : count + 1), done ? 2900 : interval);
    return () => clearTimeout(timer);
  }, [playing, paused, count, total, interval]);
  return playing ? count : fallback;
}

function Subscriptions(props) {
  const months = useProgress(props, 12, 850, 12);
  return <Preview title="Subscription cost">
    <strong key={months}>₱{(249 * months).toLocaleString("en-PH")}</strong>
    <div className="sample-months" aria-hidden="true">{Array.from({ length: 12 }, (_, i) =>
      <i key={i} data-filled={i < months} />)}</div>
    <span>₱249 per month × {months}</span>
  </Preview>;
}

function Sets(props) {
  const sets = useProgress(props, 4, 1750, 2);
  return <Preview title="Workout set tracker">
    <strong key={sets}>{sets} of 4</strong>
    <div className="sample-sets" aria-hidden="true">
      {[1, 2, 3, 4].map(n => <i key={n} data-filled={n <= sets}>{n <= sets ? "✓" : n}</i>)}
    </div>
    <span>Squat sets complete</span>
  </Preview>;
}

function Split(props) {
  const friends = useProgress(props, 3, 1950, 3) + 2;
  const share = (1850 / friends).toLocaleString("en-PH", {
    minimumFractionDigits: 1850 % friends ? 2 : 0, maximumFractionDigits: 2,
  });
  return <Preview title="Bill splitter">
    <div className="sample-friends" aria-hidden="true" style={{ "--friends": friends }}>
      {["#eca679", "#77c9b5", "#99bfff", "#c7afff", "#ffcd60"].slice(0, friends).map(color =>
        <svg key={color}
          viewBox="0 0 32 32" fill={color} stroke="#181d27" strokeWidth="1.5">
          <circle cx="16" cy="16" r="15" />
          <path d="M11 12v3m10-3v3m-10 4q5 6 10 0" fill="none" strokeLinecap="round" />
        </svg>)}
    </div>
    <strong key={friends}>₱{share} each</strong>
    <span>₱1,850 ÷ {friends} friends</span>
  </Preview>;
}

function Barbell(props) {
  const plates = useProgress(props, 2, 1850, 2) + 1;
  return <Preview title="Barbell calculator">
    <Bar plates={plates} />
    <strong key={plates}>{plates * 10} kg per side</strong>
    <span>{20 + plates * 20} kg total · 20 kg bar</span>
  </Preview>;
}

function Allowance(props) {
  const days = [7, 10, 14][useProgress(props, 2, 2600, 2)];
  return <Preview title="Daily allowance">
    <div key={days} className="sample-calendar"><b>₱{3500 / days}</b>per day</div>
    <span>₱3,500 ÷ {days} days</span>
  </Preview>;
}

function Budget(props) {
  const step = useProgress(props, 2, 2750, 2);
  const bills = 60 - step * 5;
  const food = 35 - step * 2.5;
  return <Preview title="Monthly budget">
    <div className="sample-budget">
      <b style={{ "--bills": bills + "%", "--expenses": bills + food + "%" }}>₱30,000</b>
      <div key={step}><span>Bills {bills}%</span><span>Food {food}%</span><span>Savings {100 - bills - food}%</span></div>
    </div>
  </Preview>;
}

export const beginnerFaces = {
  gym: Gym, bills: Bills, schedule: Schedule, subscriptions: Subscriptions, sets: Sets,
  split: Split, barbell: Barbell, allowance: Allowance, budget: Budget,
};
