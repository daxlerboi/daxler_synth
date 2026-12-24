const modules = [
  { name: "OSC A", detail: "Oscillator A", status: "NEXT" },
  { name: "OSC B", detail: "Oscillator B", status: "PLANNED" },
  { name: "FILTER", detail: "Filter engine", status: "PLANNED" },
  { name: "ENV", detail: "Amplitude envelope", status: "PLANNED" },
];

export default function App() {
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="DAXLER SYNTH home">
          <span className="brand-mark">D</span>
          <span>DAXLER <b>SYNTH</b></span>
        </a>
        <span className="build-label">DEVELOPMENT BUILD · 0.1.0</span>
      </header>

      <section className="welcome">
        <p className="eyebrow">BROWSER-BASED INSTRUMENT</p>
        <h1>Make sound.<br /><span>Shape your own.</span></h1>
        <p className="intro">
          A sound-design instrument for Hard House, Donk, Hard Dance,
          UK Garage and everything in between.
        </p>
        <div className="engine-status">
          <span className="status-dot" />
          AUDIO ENGINE NOT INITIALIZED
        </div>
      </section>

      <section className="module-section" aria-labelledby="modules-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">INSTRUMENT ARCHITECTURE</p>
            <h2 id="modules-heading">Signal modules</h2>
          </div>
          <span className="module-count">00 / 04 ACTIVE</span>
        </div>

        <div className="module-grid">
          {modules.map((module, index) => (
            <article className="module-card" key={module.name}>
              <div className="module-index">0{index + 1}</div>
              <div>
                <h3>{module.name}</h3>
                <p>{module.detail}</p>
              </div>
              <span className={index === 0 ? "module-status next" : "module-status"}>
                {module.status}
              </span>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>DAXLER SYNTH</span>
        <span>STAGE 1 · APPLICATION FOUNDATION</span>
      </footer>
    </main>
  );
}