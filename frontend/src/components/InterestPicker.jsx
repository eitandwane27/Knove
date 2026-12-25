import { useState } from "react";
import { useIsPresent } from "motion/react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { QuizChoice } from "./QuizMotion.jsx";
import "../interests.css";

import beginnerInterests from "../beginner.generated.js";
import { pilotEnabled } from "../pilot.js";

const metadata = new Map(beginnerInterests.map(item => [item.interest, item]));

export default function InterestPicker({ options, value, onChange, disabled, htmlOnly }) {
  const present = useIsPresent();
  const [showDetails, setShowDetails] = useState(false);
  const [query, setQuery] = useState("");
  const entries = Object.entries(options);
  const legacyPreview = !pilotEnabled && !Object.hasOwn(options, "music");
  const columns = entries.length <= 3 ? 3 : entries.length <= 10 ? 5 : 6;
  const term = query.trim().toLowerCase();
  const results = entries.filter(([, label]) => label.toLowerCase().includes(term));
  const hiddenChoice = value && !results.some(([id]) => id === value);

  return (
    <>
      <header>
        <h1 id={present ? "quiz-heading" : undefined} tabIndex={-1} aria-describedby="skill-count skill-example">{pilotEnabled ? "What are you interested in?" : "What are you into?"}</h1>
        <p className="skill-example" id={present ? "skill-example" : undefined}>
          Pick one interest for your {htmlOnly ? "HTML and CSS" : "web"} project.
          <button type="button" className="project-info" aria-label="About this project"
            aria-expanded={showDetails} aria-controls="project-details" onClick={() => setShowDetails(!showDetails)}>
            <Info aria-hidden="true" />
          </button>
        </p>
        <p id="project-details" hidden={!showDetails}>
          {htmlOnly && "No framework needed. "}We’re starting with web development. More roles are coming in future phases.
        </p>
      </header>
      {entries.length > 12 && (
        <div className="interest-filters">
          <label>
            <MagnifyingGlass weight="bold" aria-hidden="true" />
            <input type="search" disabled={disabled} onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} aria-label="Search interests" placeholder="Search interests…"
              value={query} onChange={event => setQuery(event.target.value)} />
          </label>
        </div>
      )}
      <fieldset disabled={disabled} className="interest-tiles" style={{ "--columns": columns }} aria-labelledby="quiz-heading">
        {(legacyPreview ? [...results, ["music", "Music", true]] : results).map(([id, label, locked = false]) => (
          <QuizChoice key={id} interest name="interest" value={id} disabled={locked} checked={!locked && value === id} onChange={onChange}>
            <img className="choice-art" src={`/assets/interests/${metadata.get(id)?.art ?? (id === "sports" ? "basketball" : id)}.webp`} alt=""
              onError={event => { event.currentTarget.hidden = true; }} />
            {label}
          </QuizChoice>
        ))}
      </fieldset>
      <div role="status">
        {!results.length && <p>No interests found. <button className="reset-filters" type="button"
          onClick={() => setQuery("")}>Clear search</button></p>}
        {hiddenChoice && <p>{options[value]} selected</p>}
      </div>
    </>
  );
}
