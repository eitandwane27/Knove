import FlowActions from "./FlowActions.jsx";

export default function ProjectBrief({ recommendation, saved, previous, headingRef, children }) {
  const { brief, source } = recommendation;

  return (
    <section className="flow-page" aria-labelledby="brief-heading">
      <div className="wrap flow-content">
        <header className="flow-intro">
          <h1 id="brief-heading" ref={headingRef} tabIndex={-1}>{saved ? "Saved project brief" : "Your project idea"}</h1>
          {source === "sample" && <p>Starter brief</p>}
          {previous && <p>This idea is based on your previous answers.</p>}
        </header>
        <article className="project-brief" aria-labelledby="brief-title">
          <h2 id="brief-title">{brief.title}</h2>
          <dl>
            <div><dt>Why it fits</dt><dd>{brief.whyItFits}</dd></div>
            {brief.realLifeExample && <div><dt>In real life</dt><dd>{brief.realLifeExample}</dd></div>}
            <div><dt>First version</dt><dd>{brief.firstVersion}</dd></div>
            {brief.firstTask && <div><dt>First task</dt><dd>{brief.firstTask}</dd></div>}
            {brief.demoTarget && <div><dt>Demo target</dt><dd>{brief.demoTarget}</dd></div>}
            {brief.portfolioProof && <div><dt>What to show employers</dt><dd>{brief.portfolioProof}</dd></div>}
            <div><dt>Practice next</dt><dd>{brief.practiceNext}</dd></div>
            <div><dt>Stretch feature</dt><dd>{brief.stretchFeature}</dd></div>
          </dl>
        </article>
      </div>
      <FlowActions>{children}</FlowActions>
    </section>
  );
}
