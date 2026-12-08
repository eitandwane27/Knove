import { FRAMEWORKS, LEVELS, SKILLS } from "../quizOptions.js";
import { PREFERENCES_STEP, RECAP_STEP, quizRoute } from "../routes.js";
import FlowActions from "./FlowActions.jsx";

const CHALLENGE_PREFERENCES = {
  "use-what-i-know": "Use what I know",
  "learn-one-skill": "Learn one new skill",
  "bigger-challenge": "Take on a bigger challenge",
};
const INTERESTS = {
  sports: "Sports",
  gaming: "Gaming",
  music: "Music",
  "movies-tv": "Movies & TV",
  "food-drink": "Food & drink",
  psychology: "Health & fitness",
  travel: "Travel",
  "campus-life": "Education",
  shopping: "Shopping",
  "personal-finance": "Personal finance",
  "art-design": "Art & design",
  "civic-tech": "Community",
  "surprise-me": "Surprise me",
};
const TIME_BUDGETS = {
  weekend: "One weekend",
  "few-weeks": "A few weeks",
  "month-or-more": "A month or more",
};

function RadioChoices({ name, options, value, onChange, className = "" }) {
  return (
    <div className={`choices ${className}`}>
      {Object.entries(options).map(([id, label]) => (
        <label className="choice" key={id}>
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} required />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}

export default function QuizForm({
  profile, path, step, ideaHref, previousIdea, onChange, onStepChange, onStartOver, onSubmit, submitting, error,
}) {
  const showPreferences = step === PREFERENCES_STEP;
  const showRecap = step === RECAP_STEP;
  const guidedSkill = path === "guided" && SKILLS[step];
  const skillsComplete = SKILLS.every(skill => Object.hasOwn(LEVELS, profile.skills[skill.id]));
  const canAdvance = showPreferences
    ? Object.hasOwn(FRAMEWORKS, profile.framework) && Object.hasOwn(CHALLENGE_PREFERENCES, profile.challengePreference)
      && Boolean(profile.interest && profile.timeBudget)
    : guidedSkill ? Boolean(profile.skills[guidedSkill.id]) : skillsComplete;

  function rateSkill(id, level) {
    onChange({ ...profile, skills: { ...profile.skills, [id]: level } });
  }

  function advance(event) {
    if (showPreferences) {
      onSubmit(event);
      return;
    }

    event.preventDefault();
    if (!canAdvance) return;
    if (showRecap) onStepChange(PREFERENCES_STEP);
    else if (guidedSkill && step < SKILLS.length - 1) onStepChange(step + 1);
    else onStepChange(RECAP_STEP);
  }

  const backRoute = showPreferences ? quizRoute(path, RECAP_STEP) :
    showRecap ? quizRoute(path, path === "guided" ? SKILLS.length - 1 : 0) :
    step === 0 ? quizRoute(null) : quizRoute(path, step - 1);
  const backLabel = showPreferences ? "Back to skills recap" :
    showRecap && path === "checklist" ? "Edit skill ratings" :
    step === 0 ? "Change quiz format" :
    `Back to question ${showRecap ? SKILLS.length : step}`;

  return (
    <section className="flow-page" aria-labelledby="quiz-heading">
      <form className="flow-page" onSubmit={advance} aria-busy={submitting || undefined}>
        <div className="wrap flow-content">
          <header className="flow-intro">
            {guidedSkill && <p className="question-progress">Question {step + 1} of {SKILLS.length}</p>}
            <h1 id="quiz-heading" tabIndex={-1}>
              {showRecap ? "Your skills recap" :
                showPreferences ? "What would you like to build around?" :
                guidedSkill ? guidedSkill.question : "What have you built before?"}
            </h1>
            <p>
              {showRecap ? "These answers help set the scope of your project and suggest what to practice next." :
                showPreferences ? "We’ll suggest a project that fits your skills, goals, and time." :
                guidedSkill ? guidedSkill.example : "Choose the answer that best matches your experience with each task."}
            </p>
          </header>

          {showRecap ? (
            <div className="recap">
              {Object.entries(LEVELS).map(([id, label]) => {
                const skills = SKILLS.filter(skill => profile.skills[skill.id] === id);
                return (
                  <div key={id} className={`recap-group recap-group--${id}`}>
                    <h2>{label}</h2>
                    {skills.length > 0 ? (
                      <ul>{skills.map(skill => <li key={skill.id}>{skill.label}</li>)}</ul>
                    ) : <p>No skills at this level.</p>}
                  </div>
                );
              })}
            </div>
          ) : showPreferences ? (
            <div className="preferences">
              <fieldset disabled={submitting}>
                <legend><label htmlFor="framework">Which framework have you built with?</label></legend>
                <div className="field">
                  <select id="framework" name="framework" value={profile.framework} required
                    onChange={event => onChange({ ...profile, framework: event.target.value })}>
                    <option value="" disabled>Select a framework or None yet</option>
                    {Object.entries(FRAMEWORKS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </div>
              </fieldset>
              <fieldset disabled={submitting}>
                <legend>How much of a challenge do you want?</legend>
                <RadioChoices name="challengePreference" options={CHALLENGE_PREFERENCES} value={profile.challengePreference}
                  onChange={challengePreference => onChange({ ...profile, challengePreference })} />
              </fieldset>
              <fieldset disabled={submitting}>
                <legend>What are you into?</legend>
                <RadioChoices name="interest" options={INTERESTS} value={profile.interest}
                  onChange={interest => onChange({ ...profile, interest })} />
              </fieldset>
              <fieldset disabled={submitting}>
                <legend>How much time do you have?</legend>
                <RadioChoices name="timeBudget" options={TIME_BUDGETS} value={profile.timeBudget}
                  onChange={timeBudget => onChange({ ...profile, timeBudget })} />
              </fieldset>
            </div>
          ) : guidedSkill ? (
            <fieldset className="guided" aria-labelledby="quiz-heading">
              <img src="/assets/robot.png" width="220" height="149" alt="" />
              <RadioChoices className="choices--levels" name={guidedSkill.id} options={LEVELS}
                value={profile.skills[guidedSkill.id]} onChange={level => rateSkill(guidedSkill.id, level)} />
            </fieldset>
          ) : (
            <div className="checklist">
              {SKILLS.map(skill => (
                <div className="skill-row" key={skill.id}>
                  <span id={`label-${skill.id}`}>{skill.label}</span>
                  <fieldset aria-labelledby={`label-${skill.id}`}>
                    <RadioChoices className="choices--levels" name={skill.id} options={LEVELS}
                      value={profile.skills[skill.id]} onChange={level => rateSkill(skill.id, level)} />
                  </fieldset>
                </div>
              ))}
            </div>
          )}
          {error && <p className="flow-message" role="alert">{error}</p>}
        </div>
        <FlowActions>
          <a className="btn btn--secondary" href={`#${backRoute}`}>{backLabel}</a>
          <button className="btn btn--quiet" type="button" disabled={submitting} onClick={onStartOver}>Start over</button>
          <div className="flow-forward-actions">
            {ideaHref && <a className="btn btn--quiet" href={ideaHref}>{previousIdea ? "View previous idea" : "View project idea"}</a>}
            <button className="btn btn--primary" type="submit" disabled={!canAdvance || submitting}>
              {submitting ? "Getting your project idea…" :
                showPreferences ? (ideaHref ? "Get a new idea" : "See a project idea") :
                showRecap ? "Continue to interests" :
                guidedSkill && step < SKILLS.length - 1 ? "Next question" : "Review my skills"}
            </button>
          </div>
          {submitting && <span className="visually-hidden" role="status">Getting your project idea…</span>}
        </FlowActions>
      </form>
    </section>
  );
}
