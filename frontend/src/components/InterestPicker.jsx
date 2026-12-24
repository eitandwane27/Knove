import { useState } from "react";
import { useIsPresent } from "motion/react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { QuizChoice } from "./QuizMotion.jsx";
import "../interests.css";

const categories = {
  Sports: ["sports", "fitness", "soccer", "cycling", "yoga", "hiking"],
  Creative: ["photography", "fashion", "art", "design"],
  Lifestyle: ["personal-finance", "cooking", "travel", "pets", "gardening", "coffee"],
  "Science & tech": ["coding", "science", "cars", "space"],
  Entertainment: ["gaming", "music", "movies", "books"],
};

export default function InterestPicker({ options, value, onChange, disabled, htmlOnly }) {
  const present = useIsPresent();
  const [showDetails, setShowDetails] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const entries = Object.entries(options);
  const showMusicPreview = entries.length === 2 && !Object.hasOwn(options, "music");
  const groups = Object.keys(categories).filter(group => categories[group].some(id => Object.hasOwn(options, id)));
  const term = query.trim().toLowerCase();
  const results = entries.filter(([id, label]) =>
    (!category || categories[category].includes(id)) && label.toLowerCase().includes(term));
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
      {entries.length > 6 && (
        <div className="interest-filters">
          <label>
            <MagnifyingGlass weight="bold" aria-hidden="true" />
            <input type="search" disabled={disabled} onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} aria-label="Search interests" placeholder="Search interests…"
              value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          {groups.length > 1 && <label>
            <select disabled={disabled} aria-label="Filter by category" value={category} onChange={event => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {groups.map(group => <option key={group}>{group}</option>)}
            </select>
            <CaretDown weight="bold" aria-hidden="true" />
          </label>}
        </div>
      )}
      <fieldset disabled={disabled} className={showMusicPreview ? "interest-tiles" : "interest-list"} aria-labelledby="quiz-heading">
        {(showMusicPreview ? [...results, ["music", "Music", true]] : results).map(([id, label, locked = false]) => (
          <QuizChoice key={id} interest name="interest" value={id} disabled={locked} checked={!locked && value === id} onChange={onChange}>
            <img className={showMusicPreview ? "choice-art" : undefined} src={`/assets/interests/${id === "sports" ? "basketball" : id}.webp`} alt=""
              onError={event => { event.currentTarget.hidden = true; }} />
            {label}
          </QuizChoice>
        ))}
      </fieldset>
      <div role="status">
        {!results.length && <p>No interests found. <button className="reset-filters" type="button"
          onClick={() => { setQuery(""); setCategory(""); }}>Clear filters</button></p>}
        {hiddenChoice && <p>{options[value]} selected</p>}
      </div>
    </>
  );
}
