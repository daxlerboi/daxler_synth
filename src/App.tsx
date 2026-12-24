import { useState } from "react";
import { Knob } from "./components/controls/Knob";
import { Select } from "./components/controls/Select";
import { Slider } from "./components/controls/Slider";
import { Toggle } from "./components/controls/Toggle";
import { WaveformDisplay, type WaveformType } from "./components/displays/WaveformDisplay";

type WorkspaceTab = "synth" | "mod" | "fx";

const waveformOptions = [
  { label: "Sine", value: "sine" },
  { label: "Saw", value: "saw" },
  { label: "Square", value: "square" },
  { label: "Triangle", value: "triangle" },
];

const presetOptions = [
  { label: "Init — Basic", value: "init" },
  { label: "Donk Starter", value: "donk" },
  { label: "Hard House Saw", value: "hard-house" },
  { label: "UKG Sub", value: "ukg-sub" },
];

const tabs: { id: WorkspaceTab; label: string; number: string }[] = [
  { id: "synth", label: "SYNTH", number: "01" },
  { id: "mod", label: "MOD", number: "02" },
  { id: "fx", label: "FX", number: "03" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("synth");
  const [preset, setPreset] = useState("init");
  const [waveform, setWaveform] = useState<WaveformType>("saw");
  const [level, setLevel] = useState(75);
  const [tune, setTune] = useState(0);
  const [cutoff, setCutoff] = useState(12000);
  const [resonance, setResonance] = useState(18);
  const [oscillatorEnabled, setOscillatorEnabled] = useState(true);

  const selectedPreset = presetOptions.find((option) => option.value === preset)?.label ?? "Init — Basic";

  return (
    <main className="app-shell">
      <header className="topbar synth-topbar">
        <a className="brand" href="/" aria-label="DAXLER SYNTH home">
          <span className="brand-mark">D</span>
          <span>DAXLER <b>SYNTH</b></span>
        </a>
        <div className="header-right">
          <span className="build-label">DEV BUILD · 0.1.0</span>
          <span className="engine-pill"><i /> AUDIO OFFLINE</span>
        </div>
      </header>

      <section className="workspace-intro">
        <div>
          <p className="eyebrow">DAXLER INSTRUMENT SERIES / 001</p>
          <h1 className="workspace-title">SYNTH<span>.</span></h1>
          <p className="workspace-subtitle">A sound-design playground for Hard House, Donk, Hard Dance and UK Garage.</p>
        </div>
        <div className="workspace-version">BROWSER INSTRUMENT<br />EARLY ACCESS BUILD</div>
      </section>

      <section className="synth-frame" aria-label="Synthesizer workspace">
        <div className="preset-bar">
          <div className="preset-identity">
            <span className="preset-caption">CURRENT PATCH</span>
            <strong>{selectedPreset}</strong>
          </div>
          <div className="preset-actions">
            <Select label="PRESET" value={preset} options={presetOptions} onChange={setPreset} />
            <span className="save-state">LOCAL UI STATE</span>
          </div>
        </div>

        <nav className="workspace-tabs" aria-label="Instrument sections">
          {tabs.map((tab) => (
            <button
              className={activeTab === tab.id ? "workspace-tab active" : "workspace-tab"}
              key={tab.id}
              type="button"
              aria-current={activeTab === tab.id ? "page" : undefined}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.number}</span>{tab.label}
            </button>
          ))}
          <span className="tabs-status">MODULES · UI PROTOTYPE</span>
        </nav>

        {activeTab === "synth" && (
          <div className="workspace-content">
            <div className="panel-heading workspace-panel-heading">
              <div><span className="panel-index">A / 01</span><h2>OSCILLATOR A</h2></div>
              <Toggle label="Enabled" checked={oscillatorEnabled} onChange={setOscillatorEnabled} />
            </div>
            <div className="workspace-grid">
              <section className="instrument-panel oscillator-panel">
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
                  <div><span className="panel-index">B / 02</span><h2>FILTER</h2></div>
                  <span className="module-status">PROTOTYPE</span>
                </div>
                <div className="filter-controls">
                  <Knob label="CUTOFF" value={cutoff} min={20} max={20000} step={10} unit=" Hz" size={68} onChange={setCutoff} />
                  <Knob label="RESONANCE" value={resonance} min={0} max={100} unit="%" size={68} onChange={setResonance} />
                </div>
                <Slider label="CUTOFF RANGE" value={cutoff} min={20} max={20000} step={10} unit=" Hz" onChange={setCutoff} />
                <p className="panel-note">Parameter controls are not yet connected to sound generation.</p>
              </section>
            </div>
            <div className="module-placeholder-row">
              <div><span className="panel-index">C / 03</span><strong>OSCILLATOR B</strong><small>SECOND SOURCE · COMING NEXT</small></div>
              <div><span className="panel-index">D / 04</span><strong>AMP ENVELOPE</strong><small>VOICE SHAPING · PLANNED</small></div>
            </div>
          </div>
        )}

        {activeTab === "mod" && (
          <div className="workspace-content tab-placeholder">
            <p className="eyebrow">MODULATION MATRIX</p>
            <h2>Give movement to your sound.</h2>
            <p>LFOs, envelopes and modulation routing will live here. This section is a layout placeholder; no modulation is active yet.</p>
            <div className="placeholder-grid">
              <article><span className="panel-index">MOD 01</span><strong>LFO 1</strong><small>RATE · SHAPE · DEPTH</small><span className="module-status">PLANNED</span></article>
              <article><span className="panel-index">MOD 02</span><strong>AMP ENVELOPE</strong><small>ATTACK · DECAY · SUSTAIN · RELEASE</small><span className="module-status">PLANNED</span></article>
              <article><span className="panel-index">MOD 03</span><strong>ROUTING</strong><small>SOURCE → DESTINATION</small><span className="module-status">PLANNED</span></article>
            </div>
          </div>
        )}

        {activeTab === "fx" && (
          <div className="workspace-content tab-placeholder">
            <p className="eyebrow">AUDIO PROCESSING</p>
            <h2>Build the weight. Add the space.</h2>
            <p>Effects will be implemented after the core voice engine. These are planned slots, not active processors.</p>
            <div className="placeholder-grid">
              <article><span className="panel-index">FX 01</span><strong>DISTORTION</strong><small>DRIVE · TONE · MIX</small><span className="module-status">PLANNED</span></article>
              <article><span className="panel-index">FX 02</span><strong>DELAY</strong><small>TIME · FEEDBACK · MIX</small><span className="module-status">PLANNED</span></article>
              <article><span className="panel-index">FX 03</span><strong>REVERB</strong><small>SIZE · DAMPING · MIX</small><span className="module-status">PLANNED</span></article>
            </div>
          </div>
        )}
      </section>

      <footer className="footer">
        <span>DAXLER SYNTH</span>
        <span>STAGE 1 · WORKSPACE FOUNDATION</span>
      </footer>
    </main>
  );
}
