import { useState } from "react";
import { Knob } from "./components/controls/Knob";
import { Select } from "./components/controls/Select";
import { Slider } from "./components/controls/Slider";
import { Toggle } from "./components/controls/Toggle";
import { WaveformDisplay, type WaveformType } from "./components/displays/WaveformDisplay";

const waveformOptions = [
  { label: "Sine", value: "sine" },
  { label: "Saw", value: "saw" },
  { label: "Square", value: "square" },
  { label: "Triangle", value: "triangle" },
];

export default function App() {
  const [waveform, setWaveform] = useState<WaveformType>("saw");
  const [level, setLevel] = useState(75);
  const [tune, setTune] = useState(0);
  const [cutoff, setCutoff] = useState(12000);
  const [resonance, setResonance] = useState(18);
  const [oscillatorEnabled, setOscillatorEnabled] = useState(true);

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

      <section className="synth-workspace" aria-labelledby="workspace-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">STAGE 1 · UI COMPONENT LAB</p>
            <h2 id="workspace-heading">Control prototypes</h2>
          </div>
          <span className="module-count">INTERACTIVE · NO AUDIO YET</span>
        </div>

        <div className="workspace-grid">
          <section className="instrument-panel oscillator-panel">
            <div className="panel-heading">
              <div><span className="panel-index">01</span><h3>OSCILLATOR A</h3></div>
              <Toggle label="Enabled" checked={oscillatorEnabled} onChange={setOscillatorEnabled} />
            </div>
            <WaveformDisplay type={waveform} />
            <div className="selector-row">
              <Select label="WAVEFORM" value={waveform} options={waveformOptions}
                onChange={(value) => setWaveform(value as WaveformType)} />
              <div className="knob-row">
                <Knob label="LEVEL" value={level} min={0} max={100} unit="%" onChange={setLevel} />
                <Knob label="TUNE" value={tune} min={-24} max={24} unit=" st" onChange={setTune} />
              </div>
            </div>
          </section>

          <section className="instrument-panel filter-panel">
            <div className="panel-heading">
              <div><span className="panel-index">02</span><h3>FILTER</h3></div>
              <span className="module-status">UI PROTOTYPE</span>
            </div>
            <div className="filter-controls">
              <Knob label="CUTOFF" value={cutoff} min={20} max={20000} step={10} unit=" Hz" size={68} onChange={setCutoff} />
              <Knob label="RESONANCE" value={resonance} min={0} max={100} unit="%" size={68} onChange={setResonance} />
            </div>
            <Slider label="CUTOFF RANGE" value={cutoff} min={20} max={20000} step={10} unit=" Hz" onChange={setCutoff} />
            <p className="panel-note">Controls are interactive prototypes. Audio connection comes in Stage 2.</p>
          </section>
        </div>
      </section>

      <section className="module-section" aria-labelledby="modules-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">INSTRUMENT ARCHITECTURE</p>
            <h2 id="modules-heading">Signal modules</h2>
          </div>
          <span className="module-count">01 / 04 PROTOTYPED</span>
        </div>
        <div className="module-grid">
          {[
            { name: "OSC A", detail: "Oscillator controls", status: "UI BUILT" },
            { name: "OSC B", detail: "Second oscillator", status: "PLANNED" },
            { name: "FILTER", detail: "Filter engine", status: "UI BUILT" },
            { name: "ENV", detail: "Amplitude envelope", status: "PLANNED" },
          ].map((module, index) => (
            <article className="module-card" key={module.name}>
              <div className="module-index">0{index + 1}</div>
              <div><h3>{module.name}</h3><p>{module.detail}</p></div>
              <span className={module.status === "UI BUILT" ? "module-status next" : "module-status"}>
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
