import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { AudioEngine, type FilterMode } from "./audio/AudioEngine";
import { isPatchSettings } from "./audio/patchValidation";
import { Knob } from "./components/controls/Knob";
import { Select } from "./components/controls/Select";
import { Slider } from "./components/controls/Slider";
import { Toggle } from "./components/controls/Toggle";
import { WaveformDisplay, type WaveformType } from "./components/displays/WaveformDisplay";

type MidiMessageLike = { data: Uint8Array };
type MidiInputLike = { id: string; onmidimessage: ((event: MidiMessageLike) => void) | null };
type MidiAccessLike = { inputs: { values(): IterableIterator<MidiInputLike> }; onstatechange: (() => void) | null };

type WorkspaceTab = "synth" | "mod" | "fx";

const filterModeOptions = [
  { label: "Low-pass", value: "lowpass" },
  { label: "High-pass", value: "highpass" },
  { label: "Band-pass", value: "bandpass" },
];

const phaseModeOptions = [
  { label: "Reset", value: "reset" },
  { label: "Random", value: "random" },
];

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

const computerKeys: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 };
const noteNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const pianoOffsets = Array.from({ length: 60 }, (_, offset) => offset);
const makeNoteName = (midi: number) => `${noteNames[midi % 12]}${Math.floor(midi / 12) - 1}`;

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
  const [oscillatorBEnabled, setOscillatorBEnabled] = useState(false);
  const [waveformB, setWaveformB] = useState<WaveformType>("sine");
  const [levelB, setLevelB] = useState(50);
  const [tuneB, setTuneB] = useState(0);
  const [fineTuneB, setFineTuneB] = useState(0);
  const [hardSyncEnabled, setHardSyncEnabled] = useState(false);
  const [hardSyncRatio, setHardSyncRatio] = useState(2);
  const [subEnabled, setSubEnabled] = useState(false);
  const [subLevel, setSubLevel] = useState(35);
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [noiseLevel, setNoiseLevel] = useState(20);
  const [tune, setTune] = useState(0);
  const [fineTune, setFineTune] = useState(0);
  const [pitchBend, setPitchBend] = useState(0);
  const [pan, setPan] = useState(0);
  const [distortion, setDistortion] = useState(0);
  const [glideTime, setGlideTime] = useState(0);
  const [legatoOnly, setLegatoOnly] = useState(true);
  const [delayTime, setDelayTime] = useState(320);
  const [delayFeedback, setDelayFeedback] = useState(28);
  const [delayMix, setDelayMix] = useState(0);
  const [reverbMix, setReverbMix] = useState(0);
  const [lfoRate, setLfoRate] = useState(2);
  const [lfoDepth, setLfoDepth] = useState(0);
  const [unisonVoices, setUnisonVoices] = useState(1);
  const [unisonDetune, setUnisonDetune] = useState(18);
  const [unisonWidth, setUnisonWidth] = useState(65);
  const [phaseMode, setPhaseMode] = useState<"reset" | "random">("reset");
  const [unisonPhaseSpread, setUnisonPhaseSpread] = useState(180);
  const [octaveShift, setOctaveShift] = useState(0);
  const [attack, setAttack] = useState(12);
  const [decay, setDecay] = useState(180);
  const [sustain, setSustain] = useState(72);
  const [release, setRelease] = useState(160);
  const [pitchEnvAmount, setPitchEnvAmount] = useState(0);
  const [pitchEnvAttack, setPitchEnvAttack] = useState(5);
  const [pitchEnvDecay, setPitchEnvDecay] = useState(120);
  const [pitchEnvSustain, setPitchEnvSustain] = useState(0);
  const [pitchEnvRelease, setPitchEnvRelease] = useState(100);
  const [cutoff, setCutoff] = useState(4000);
  const [resonance, setResonance] = useState(18);
  const [filterMode, setFilterMode] = useState<FilterMode>("lowpass");
  const [filterAttack, setFilterAttack] = useState(5);
  const [filterDecay, setFilterDecay] = useState(350);
  const [filterSustain, setFilterSustain] = useState(0);
  const [filterRelease, setFilterRelease] = useState(180);
  const [filterAmount, setFilterAmount] = useState(24);
  const [oscillatorEnabled, setOscillatorEnabled] = useState(true);
  const [audioStatus, setAudioStatus] = useState<"offline" | "starting" | "ready" | "error">("offline");
  const [masterVolume, setMasterVolume] = useState(75);
  const [muted, setMuted] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [savedPatchNames, setSavedPatchNames] = useState<string[]>([]);
  const [canUndoPreset, setCanUndoPreset] = useState(false);
  const [midiEnabled, setMidiEnabled] = useState(false);
  const [midiMessage, setMidiMessage] = useState("MIDI NOT CONNECTED");
  const midiAccessRef = useRef<MidiAccessLike | null>(null);
  const patchFileInputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<AudioEngine | null>(null);
  const settingsRef = useRef({ waveform, level, tune, fineTune, pitchBend, pan, distortion, glideTime, legatoOnly, delayTime, delayFeedback, delayMix, reverbMix, lfoRate, lfoDepth, unisonVoices, unisonDetune, unisonWidth, phaseMode, unisonPhaseSpread, enabled: oscillatorEnabled, waveformB, levelB, tuneB, fineTuneB, oscillatorBEnabled, hardSyncEnabled, hardSyncRatio, subEnabled, subLevel, noiseEnabled, noiseLevel, attack, decay, sustain, release, pitchEnvAmount, pitchEnvAttack, pitchEnvDecay, pitchEnvSustain, pitchEnvRelease, cutoff, resonance, filterMode, filterAttack, filterDecay, filterSustain, filterRelease, filterAmount });
  const pressedKeyboardRef = useRef(new Set<string>());
  const heldPianoPointersRef = useRef(new Set<number>());
  const activeNoteIdsRef = useRef(new Map<string, number>());
  const [pressedMidiNotes, setPressedMidiNotes] = useState<number[]>([]);
  settingsRef.current = { waveform, level, tune, fineTune, pitchBend, pan, distortion, glideTime, legatoOnly, delayTime, delayFeedback, delayMix, reverbMix, lfoRate, lfoDepth, unisonVoices, unisonDetune, unisonWidth, phaseMode, unisonPhaseSpread, enabled: oscillatorEnabled, waveformB, levelB, tuneB, fineTuneB, oscillatorBEnabled, hardSyncEnabled, hardSyncRatio, subEnabled, subLevel, noiseEnabled, noiseLevel, attack, decay, sustain, release, pitchEnvAmount, pitchEnvAttack, pitchEnvDecay, pitchEnvSustain, pitchEnvRelease, cutoff, resonance, filterMode, filterAttack, filterDecay, filterSustain, filterRelease, filterAmount };

  const applyPatchSettings = (incoming: typeof settingsRef.current, nextPreset = "custom") => {
    const next = { ...settingsRef.current, ...incoming };
    settingsRef.current = next;
    setPreset(nextPreset);
    setWaveform(next.waveform); setLevel(next.level); setTune(next.tune); setFineTune(next.fineTune);
    setPitchBend(next.pitchBend); setPan(next.pan); setDistortion(next.distortion);
    setGlideTime(next.glideTime); setLegatoOnly(next.legatoOnly);
    setDelayTime(next.delayTime); setDelayFeedback(next.delayFeedback); setDelayMix(next.delayMix);
    setReverbMix(next.reverbMix); setLfoRate(next.lfoRate); setLfoDepth(next.lfoDepth);
    setUnisonVoices(next.unisonVoices); setUnisonDetune(next.unisonDetune); setUnisonWidth(next.unisonWidth);
    setPhaseMode(next.phaseMode ?? "reset"); setUnisonPhaseSpread(next.unisonPhaseSpread ?? 180);
    setOscillatorEnabled(next.enabled); setWaveformB(next.waveformB); setLevelB(next.levelB);
    setTuneB(next.tuneB); setFineTuneB(next.fineTuneB); setOscillatorBEnabled(next.oscillatorBEnabled);
    setHardSyncEnabled(next.hardSyncEnabled ?? false); setHardSyncRatio(next.hardSyncRatio ?? 2);
    setSubEnabled(next.subEnabled); setSubLevel(next.subLevel); setNoiseEnabled(next.noiseEnabled); setNoiseLevel(next.noiseLevel);
    setAttack(next.attack); setDecay(next.decay); setSustain(next.sustain); setRelease(next.release);
    setPitchEnvAmount(next.pitchEnvAmount); setPitchEnvAttack(next.pitchEnvAttack); setPitchEnvDecay(next.pitchEnvDecay);
    setPitchEnvSustain(next.pitchEnvSustain); setPitchEnvRelease(next.pitchEnvRelease);
    setCutoff(next.cutoff); setResonance(next.resonance); setFilterMode(next.filterMode);
    setFilterAttack(next.filterAttack); setFilterDecay(next.filterDecay); setFilterSustain(next.filterSustain);
    setFilterRelease(next.filterRelease); setFilterAmount(next.filterAmount);

    const engine = engineRef.current;
    engine?.setOscillatorSettings({ waveform: next.waveform === "saw" ? "sawtooth" : next.waveform, level: next.level / 100, tuneSemitones: next.tune, fineTuneCents: next.fineTune, enabled: next.enabled });
    engine?.setOscillatorBSettings({ waveform: next.waveformB === "saw" ? "sawtooth" : next.waveformB, level: next.levelB / 100, tuneSemitones: next.tuneB, fineTuneCents: next.fineTuneB, enabled: next.oscillatorBEnabled });
    engine?.setHardSyncSettings({ enabled: next.hardSyncEnabled ?? false, ratio: next.hardSyncRatio ?? 2 });
    engine?.setSubOscillatorSettings({ level: next.subLevel / 100, enabled: next.subEnabled });
    engine?.setNoiseSettings({ level: next.noiseLevel / 100, enabled: next.noiseEnabled });
    engine?.setPitchBend(next.pitchBend); engine?.setPan(next.pan); engine?.setDistortion(next.distortion);
    engine?.setGlideSettings({ time: next.glideTime / 1000, legatoOnly: next.legatoOnly });
    engine?.setDelaySettings({ time: next.delayTime / 1000, feedback: next.delayFeedback / 100, mix: next.delayMix / 100 });
    engine?.setReverbMix(next.reverbMix / 100); engine?.setLfoSettings({ rate: next.lfoRate, depth: next.lfoDepth });
    engine?.setUnisonSettings({ voices: next.unisonVoices, detuneCents: next.unisonDetune, width: next.unisonWidth });
    engine?.setPhaseSettings({ mode: next.phaseMode ?? "reset", unisonSpreadDegrees: next.unisonPhaseSpread ?? 180 });
    engine?.setAmpEnvelope({ attack: next.attack / 1000, decay: next.decay / 1000, sustain: next.sustain / 100, release: next.release / 1000 });
    engine?.setPitchEnvelope({ amount: next.pitchEnvAmount, attack: next.pitchEnvAttack / 1000, decay: next.pitchEnvDecay / 1000, sustain: next.pitchEnvSustain / 100, release: next.pitchEnvRelease / 1000 });
    engine?.setFilterSettings({ cutoff: next.cutoff, resonance: next.resonance, mode: next.filterMode, envelope: { attack: next.filterAttack / 1000, decay: next.filterDecay / 1000, sustain: next.filterSustain / 100, release: next.filterRelease / 1000 }, envelopeAmount: next.filterAmount });
  };

  const isValidPatch = (value: unknown): value is typeof settingsRef.current =>
    isPatchSettings<typeof settingsRef.current>(value);

  const startNote = (id: string, midi: number, velocity = 0.85) => {
    try {
      const engine = engineRef.current;
      if (!engine || engine.status !== "running") return;
      const current = settingsRef.current;
      const hasPlayableSource = (current.enabled && current.level > 0)
        || (current.oscillatorBEnabled && current.levelB > 0)
        || (current.subEnabled && current.subLevel > 0)
        || (current.noiseEnabled && current.noiseLevel > 0);
      if (!hasPlayableSource) return;
      engine.setOscillatorSettings({ waveform: current.waveform === "saw" ? "sawtooth" : current.waveform, level: current.level / 100, tuneSemitones: current.tune, fineTuneCents: current.fineTune, enabled: current.enabled });
      engine.setOscillatorBSettings({ waveform: current.waveformB === "saw" ? "sawtooth" : current.waveformB, level: current.levelB / 100, tuneSemitones: current.tuneB, fineTuneCents: current.fineTuneB, enabled: current.oscillatorBEnabled });
      engine.setHardSyncSettings({ enabled: current.hardSyncEnabled ?? false, ratio: current.hardSyncRatio ?? 2 });
      engine.setSubOscillatorSettings({ level: current.subLevel / 100, enabled: current.subEnabled });
      engine.setNoiseSettings({ level: current.noiseLevel / 100, enabled: current.noiseEnabled });
      engine.setPitchBend(current.pitchBend);
      engine.setPan(current.pan);
      engine.setDistortion(current.distortion);
      engine.setGlideSettings({ time: current.glideTime / 1000, legatoOnly: current.legatoOnly });
      engine.setDelaySettings({ time: current.delayTime / 1000, feedback: current.delayFeedback / 100, mix: current.delayMix / 100 });
      engine.setReverbMix(current.reverbMix / 100);
      engine.setLfoSettings({ rate: current.lfoRate, depth: current.lfoDepth });
      engine.setUnisonSettings({ voices: current.unisonVoices, detuneCents: current.unisonDetune, width: current.unisonWidth });
      engine.setPhaseSettings({ mode: current.phaseMode ?? "reset", unisonSpreadDegrees: current.unisonPhaseSpread ?? 180 });
      engine.setAmpEnvelope({ attack: current.attack / 1000, decay: current.decay / 1000, sustain: current.sustain / 100, release: current.release / 1000 });
      engine.setPitchEnvelope({ amount: current.pitchEnvAmount, attack: current.pitchEnvAttack / 1000, decay: current.pitchEnvDecay / 1000, sustain: current.pitchEnvSustain / 100, release: current.pitchEnvRelease / 1000 });
      engine.setFilterSettings({ cutoff: current.cutoff, resonance: current.resonance, mode: current.filterMode, envelope: { attack: current.filterAttack / 1000, decay: current.filterDecay / 1000, sustain: current.filterSustain / 100, release: current.filterRelease / 1000 }, envelopeAmount: current.filterAmount });
      engine.noteOn(id, midi, velocity);
      activeNoteIdsRef.current.set(id, midi);
      setPressedMidiNotes([...new Set(activeNoteIdsRef.current.values())]);
      setAudioError("");
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : "Could not start oscillator voice.");
    }
  };

  const endNote = (id: string) => {
    engineRef.current?.noteOff(id);
    activeNoteIdsRef.current.delete(id);
    setPressedMidiNotes([...new Set(activeNoteIdsRef.current.values())]);
  };

  const getEngine = () => {
    if (!engineRef.current) engineRef.current = new AudioEngine();
    return engineRef.current;
  };

  const handleUndoPreset = () => {
    try {
      const previous = window.localStorage.getItem("daxler-synth-preset-undo-v1");
      if (!previous) return;
      const parsed: unknown = JSON.parse(previous);
      if (!isValidPatch(parsed)) throw new Error("The undo snapshot is invalid.");
      applyPatchSettings(parsed);
      window.localStorage.setItem("daxler-synth-current-patch-v1", JSON.stringify(parsed));
      window.localStorage.removeItem("daxler-synth-preset-undo-v1");
      setCanUndoPreset(false);
    } catch {
      setAudioError("Could not restore the previous patch.");
    }
  };

  const handleSavePatch = () => {
    const name = window.prompt("Name this patch", "My Patch")?.trim();
    if (!name) return;
    try {
      const stored = JSON.parse(window.localStorage.getItem("daxler-synth-user-patches-v1") || "{}") as Record<string, unknown>;
      stored[name] = settingsRef.current;
      window.localStorage.setItem("daxler-synth-user-patches-v1", JSON.stringify(stored));
      setSavedPatchNames(Object.keys(stored).sort((a, b) => a.localeCompare(b)));
      setAudioError("");
    } catch {
      setAudioError("Could not save this named patch in the browser.");
    }
  };

  const handleLoadSavedPatch = (name: string) => {
    if (!name) return;
    if (preset === "custom" && !window.confirm("Replace your current edits with this saved patch?")) return;
    try {
      const stored = JSON.parse(window.localStorage.getItem("daxler-synth-user-patches-v1") || "{}") as Record<string, unknown>;
      const settings = stored[name];
      if (!isValidPatch(settings)) throw new Error("Saved patch is invalid or no longer compatible.");
      applyPatchSettings(settings);
      window.localStorage.setItem("daxler-synth-current-patch-v1", JSON.stringify(settings));
      setAudioError("");
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : "Could not load the saved patch.");
    }
  };

  const handleExportPatch = () => {
    const payload = { format: "daxler-synth-patch", version: 1, settings: settingsRef.current };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "daxler-synth-patch.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPatch = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(String(reader.result)) as { format?: string; version?: number; settings?: Record<string, unknown> };
        const settings = payload.settings;
        if (payload.format !== "daxler-synth-patch" || payload.version !== 1 || !isValidPatch(settings)) {
          throw new Error("This file is not a valid DAXLER SYNTH patch.");
        }
        applyPatchSettings(settings);
        window.localStorage.setItem("daxler-synth-current-patch-v1", JSON.stringify(settings));
        setAudioError("");
      } catch (error) {
        setAudioError(error instanceof Error ? error.message : "Could not import this patch.");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const handleAudioPower = async () => {
    if (audioStatus === "ready") {
      try {
        if (midiAccessRef.current) {
          for (const input of midiAccessRef.current.inputs.values()) input.onmidimessage = null;
          midiAccessRef.current.onstatechange = null;
          midiAccessRef.current = null;
          setMidiEnabled(false);
          setMidiMessage("MIDI DISCONNECTED");
        }
        await engineRef.current?.stop();
        pressedKeyboardRef.current.clear();
        activeNoteIdsRef.current.clear();
        setPressedMidiNotes([]);
        setAudioStatus("offline");
        setAudioError("");
      } catch {
        setAudioStatus("error");
        setAudioError("Could not close the audio engine cleanly.");
      }
      return;
    }
    setAudioStatus("starting");
    setAudioError("");
    try {
      const engine = getEngine();
      await engine.start();
      engine.setMasterVolume(masterVolume / 100);
      engine.setMuted(muted);
      engine.setDistortion(settingsRef.current.distortion);
      engine.setDelaySettings({ time: settingsRef.current.delayTime / 1000, feedback: settingsRef.current.delayFeedback / 100, mix: settingsRef.current.delayMix / 100 });
      engine.setReverbMix(settingsRef.current.reverbMix / 100);
      engine.setLfoSettings({ rate: settingsRef.current.lfoRate, depth: settingsRef.current.lfoDepth });
      setAudioStatus("ready");
    } catch (error) {
      setAudioStatus("error");
      setAudioError(error instanceof Error ? error.message : "Audio engine failed to start.");
    }
  };

  const handleMidiToggle = async () => {
    if (midiEnabled && midiAccessRef.current) {
      for (const input of midiAccessRef.current.inputs.values()) input.onmidimessage = null;
      midiAccessRef.current.onstatechange = null;
      midiAccessRef.current = null;
      setMidiEnabled(false);
      setMidiMessage("MIDI DISCONNECTED");
      for (const [id] of activeNoteIdsRef.current) {
        if (id.startsWith("midi:")) endNote(id);
      }
      return;
    }
    const requestMIDIAccess = (navigator as Navigator & { requestMIDIAccess?: () => Promise<MidiAccessLike> }).requestMIDIAccess;
    if (!requestMIDIAccess) {
      setMidiMessage("WEB MIDI IS NOT SUPPORTED IN THIS BROWSER");
      return;
    }
    try {
      const access = await requestMIDIAccess.call(navigator);
      const attachInputs = () => {
        for (const input of access.inputs.values()) {
          input.onmidimessage = (event) => {
            const [status, note, velocityByte] = event.data;
            if (status === undefined || note === undefined || velocityByte === undefined) return;
            const command = status & 0xf0;
            const channel = status & 0x0f;
            const id = `midi:${input.id}:${channel}:${note}`;
            if (command === 0x90 && velocityByte > 0) startNote(id, note, velocityByte / 127);
            else if (command === 0x80 || (command === 0x90 && velocityByte === 0)) endNote(id);
          };
        }
      };
      midiAccessRef.current = access;
      attachInputs();
      access.onstatechange = () => {
        // A disconnected controller may never send note-off; release MIDI voices before rebinding.
        for (const [id] of activeNoteIdsRef.current) {
          if (id.startsWith("midi:")) endNote(id);
        }
        attachInputs();
        setMidiMessage("MIDI INPUTS UPDATED");
      };
      setMidiEnabled(true);
      setMidiMessage("MIDI INPUT READY");
    } catch {
      setMidiMessage("MIDI ACCESS WAS DENIED");
    }
  };

  const handleTestTone = () => {
    if (engineRef.current?.status !== "running") return;
    const id = `patch-test:${Date.now()}`;
    startNote(id, 69);
    window.setTimeout(() => endNote(id), 420);
  };

  const handlePianoPointerDown = async (pointerId: number, midi: number, velocity: number) => {
    heldPianoPointersRef.current.add(pointerId);
    try {
      let engine = getEngine();
      if (engine.status !== "running") {
        setAudioStatus("starting");
        setAudioError("");
        await engine.start();
        engine.setMasterVolume(masterVolume / 100);
        engine.setMuted(muted);
        engine.setDistortion(settingsRef.current.distortion);
        engine.setDelaySettings({ time: settingsRef.current.delayTime / 1000, feedback: settingsRef.current.delayFeedback / 100, mix: settingsRef.current.delayMix / 100 });
        engine.setReverbMix(settingsRef.current.reverbMix / 100);
        engine.setLfoSettings({ rate: settingsRef.current.lfoRate, depth: settingsRef.current.lfoDepth });
        setAudioStatus("ready");
      }
      // The pointer may have been released while the browser resumed AudioContext.
      if (heldPianoPointersRef.current.has(pointerId)) startNote(`pointer:${pointerId}:${midi}`, midi, velocity);
    } catch (error) {
      heldPianoPointersRef.current.delete(pointerId);
      setAudioStatus("error");
      setAudioError(error instanceof Error ? error.message : "Could not start audio from the piano key.");
    }
  };

  const handlePianoPointerUp = (pointerId: number, midi: number) => {
    heldPianoPointersRef.current.delete(pointerId);
    endNote(`pointer:${pointerId}:${midi}`);
  };

  useEffect(() => {
    if (audioStatus !== "ready") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable)) return;
      const key = event.key.toLowerCase();
      const offset = computerKeys[key];
      if (offset === undefined) return;
      event.preventDefault();
      const midi = 48 + octaveShift * 12 + offset;
      const id = `kbd:${key}:${midi}`;
      if (pressedKeyboardRef.current.has(id)) return;
      pressedKeyboardRef.current.add(id);
      startNote(id, midi);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const offset = computerKeys[key];
      if (offset === undefined) return;
      const matchingId = [...pressedKeyboardRef.current].find((id) => id.startsWith(`kbd:${key}:`));
      if (!matchingId) return;
      pressedKeyboardRef.current.delete(matchingId);
      endNote(matchingId);
    };
    const releaseAll = () => {
      for (const id of pressedKeyboardRef.current) engineRef.current?.noteOff(id);
      pressedKeyboardRef.current.clear();
      activeNoteIdsRef.current.clear();
      setPressedMidiNotes([]);
      engineRef.current?.releaseAllNotes();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseAll);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseAll);
      releaseAll();
    };
  }, [audioStatus, octaveShift]);

  const syncEnvelopeSettings = (next: { attack?: number; decay?: number; sustain?: number; release?: number }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    engineRef.current?.setAmpEnvelope({ attack: current.attack / 1000, decay: current.decay / 1000, sustain: current.sustain / 100, release: current.release / 1000 });
  };

  const syncPitchEnvelopeSettings = (next: { pitchEnvAmount?: number; pitchEnvAttack?: number; pitchEnvDecay?: number; pitchEnvSustain?: number; pitchEnvRelease?: number }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    if (next.pitchEnvAmount !== undefined) setPitchEnvAmount(next.pitchEnvAmount);
    if (next.pitchEnvAttack !== undefined) setPitchEnvAttack(next.pitchEnvAttack);
    if (next.pitchEnvDecay !== undefined) setPitchEnvDecay(next.pitchEnvDecay);
    if (next.pitchEnvSustain !== undefined) setPitchEnvSustain(next.pitchEnvSustain);
    if (next.pitchEnvRelease !== undefined) setPitchEnvRelease(next.pitchEnvRelease);
    engineRef.current?.setPitchEnvelope({ amount: current.pitchEnvAmount, attack: current.pitchEnvAttack / 1000, decay: current.pitchEnvDecay / 1000, sustain: current.pitchEnvSustain / 100, release: current.pitchEnvRelease / 1000 });
  };

  const syncFilterSettings = (next: { cutoff?: number; resonance?: number; mode?: FilterMode; filterAttack?: number; filterDecay?: number; filterSustain?: number; filterRelease?: number; filterAmount?: number }) => {
    const current = { ...settingsRef.current, ...next };
    const mode = next.mode ?? current.filterMode;
    current.filterMode = mode;
    settingsRef.current = current;
    setPreset("custom");
    engineRef.current?.setFilterSettings({ cutoff: current.cutoff, resonance: current.resonance, mode, envelope: { attack: current.filterAttack / 1000, decay: current.filterDecay / 1000, sustain: current.filterSustain / 100, release: current.filterRelease / 1000 }, envelopeAmount: current.filterAmount });
  };

  const syncOscillatorSettings = (next: { waveform?: WaveformType; level?: number; tune?: number; fineTune?: number; enabled?: boolean }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    engineRef.current?.setOscillatorSettings({ waveform: current.waveform === "saw" ? "sawtooth" : current.waveform, level: current.level / 100, tuneSemitones: current.tune, fineTuneCents: current.fineTune, enabled: current.enabled });
  };

  const syncOscillatorBSettings = (next: { waveformB?: WaveformType; levelB?: number; tuneB?: number; fineTuneB?: number; oscillatorBEnabled?: boolean }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    engineRef.current?.setOscillatorBSettings({ waveform: current.waveformB === "saw" ? "sawtooth" : current.waveformB, level: current.levelB / 100, tuneSemitones: current.tuneB, fineTuneCents: current.fineTuneB, enabled: current.oscillatorBEnabled });
    engineRef.current?.setHardSyncSettings({ enabled: current.hardSyncEnabled ?? false, ratio: current.hardSyncRatio ?? 2 });
  };

  const syncSubSettings = (next: { subLevel?: number; subEnabled?: boolean }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    engineRef.current?.setSubOscillatorSettings({ level: current.subLevel / 100, enabled: current.subEnabled });
  };

  const syncNoiseSettings = (next: { noiseLevel?: number; noiseEnabled?: boolean }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    engineRef.current?.setNoiseSettings({ level: current.noiseLevel / 100, enabled: current.noiseEnabled });
  };

  const syncUnisonSettings = (next: { unisonVoices?: number; unisonDetune?: number; unisonWidth?: number; unisonPhaseSpread?: number }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    engineRef.current?.setUnisonSettings({ voices: current.unisonVoices, detuneCents: current.unisonDetune, width: current.unisonWidth });
    if (next.unisonPhaseSpread !== undefined) engineRef.current?.setPhaseSettings({ unisonSpreadDegrees: current.unisonPhaseSpread });
  };

  const syncPhaseSettings = (next: { mode?: "reset" | "random" }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    if (next.mode !== undefined) setPhaseMode(next.mode);
    engineRef.current?.setPhaseSettings({ mode: current.phaseMode, unisonSpreadDegrees: current.unisonPhaseSpread });
  };

  const syncDelaySettings = (next: { time?: number; feedback?: number; mix?: number }) => {
    const current = { ...settingsRef.current, delayTime: next.time ?? settingsRef.current.delayTime, delayFeedback: next.feedback ?? settingsRef.current.delayFeedback, delayMix: next.mix ?? settingsRef.current.delayMix };
    settingsRef.current = current;
    setPreset("custom");
    if (next.time !== undefined) setDelayTime(next.time);
    if (next.feedback !== undefined) setDelayFeedback(next.feedback);
    if (next.mix !== undefined) setDelayMix(next.mix);
    engineRef.current?.setDelaySettings({ time: current.delayTime / 1000, feedback: current.delayFeedback / 100, mix: current.delayMix / 100 });
  };

  const syncLfoSettings = (next: { rate?: number; depth?: number }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    if (next.rate !== undefined) setLfoRate(next.rate);
    if (next.depth !== undefined) setLfoDepth(next.depth);
    engineRef.current?.setLfoSettings({ rate: current.lfoRate, depth: current.lfoDepth });
  };

  const syncReverbMix = (value: number) => {
    setReverbMix(value);
    settingsRef.current = { ...settingsRef.current, reverbMix: value };
    setPreset("custom");
    engineRef.current?.setReverbMix(value / 100);
  };

  const syncGlideSettings = (next: { time?: number; legatoOnly?: boolean }) => {
    const current = { ...settingsRef.current, ...next };
    settingsRef.current = current;
    setPreset("custom");
    if (next.time !== undefined) setGlideTime(next.time);
    if (next.legatoOnly !== undefined) setLegatoOnly(next.legatoOnly);
    engineRef.current?.setGlideSettings({ time: current.glideTime / 1000, legatoOnly: current.legatoOnly });
  };

  const syncDistortion = (value: number) => {
    setDistortion(value);
    settingsRef.current = { ...settingsRef.current, distortion: value };
    setPreset("custom");
    engineRef.current?.setDistortion(value);
  };

  const syncPan = (value: number) => {
    setPan(value);
    settingsRef.current = { ...settingsRef.current, pan: value };
    setPreset("custom");
    engineRef.current?.setPan(value);
  };

  const syncPitchBend = (value: number) => {
    setPitchBend(value);
    settingsRef.current = { ...settingsRef.current, pitchBend: value };
    setPreset("custom");
    engineRef.current?.setPitchBend(value);
  };

  const changeOctave = (direction: number) => {
    setOctaveShift((current) => Math.min(2, Math.max(-2, current + direction)));
    for (const id of pressedKeyboardRef.current) engineRef.current?.noteOff(id);
    pressedKeyboardRef.current.clear();
    engineRef.current?.releaseAllNotes();
    activeNoteIdsRef.current.clear();
    setPressedMidiNotes([]);
  };

  const handleMasterVolume = (value: number) => {
    setMasterVolume(value);
    engineRef.current?.setMasterVolume(value / 100);
  };

  const handleMute = (value: boolean) => {
    setMuted(value);
    engineRef.current?.setMuted(value);
  };

  const selectedPreset = preset === "custom" ? "Custom Patch" : presetOptions.find((option) => option.value === preset)?.label ?? "Init — Basic";

  const applyPreset = (id: string) => {
    if (preset === "custom" && !window.confirm("Replace your current edits with this factory preset?")) return;
    try {
      window.localStorage.setItem("daxler-synth-preset-undo-v1", JSON.stringify(settingsRef.current));
      setCanUndoPreset(true);
    } catch {
      setAudioError("Could not create a preset undo snapshot.");
    }
    const patches = {
      init: { waveform: "saw" as WaveformType, level: 75, oscillatorBEnabled: false, waveformB: "sine" as WaveformType, levelB: 50, tuneB: 0, fineTuneB: 0, subEnabled: false, subLevel: 35, noiseEnabled: false, noiseLevel: 20, tune: 0, fineTune: 0, pitchBend: 0, unisonVoices: 1, unisonDetune: 18, unisonWidth: 65, attack: 12, decay: 180, sustain: 72, release: 160, cutoff: 4000, resonance: 18, filterMode: "lowpass" as FilterMode, filterAttack: 5, filterDecay: 350, filterSustain: 0, filterRelease: 180, filterAmount: 24, oscillatorEnabled: true, pan: 0, distortion: 0, glideTime: 0, legatoOnly: true, delayTime: 320, delayFeedback: 28, delayMix: 0, reverbMix: 0, lfoRate: 2, lfoDepth: 0 },
      donk: { waveform: "square" as WaveformType, level: 72, oscillatorBEnabled: true, waveformB: "sine" as WaveformType, levelB: 58, tuneB: 7, fineTuneB: 0, subEnabled: true, subLevel: 28, noiseEnabled: false, noiseLevel: 12, tune: 0, fineTune: 0, pitchBend: 0, unisonVoices: 1, unisonDetune: 12, unisonWidth: 35, attack: 2, decay: 110, sustain: 48, release: 90, cutoff: 7200, resonance: 22, filterMode: "lowpass" as FilterMode, filterAttack: 2, filterDecay: 180, filterSustain: 12, filterRelease: 120, filterAmount: 18, oscillatorEnabled: true, pan: 0, distortion: 0, glideTime: 0, legatoOnly: true, delayTime: 320, delayFeedback: 28, delayMix: 0, reverbMix: 0, lfoRate: 2, lfoDepth: 0 },
      "hard-house": { waveform: "saw" as WaveformType, level: 68, oscillatorBEnabled: true, waveformB: "saw" as WaveformType, levelB: 42, tuneB: 0, fineTuneB: 8, subEnabled: true, subLevel: 22, noiseEnabled: false, noiseLevel: 10, tune: 0, fineTune: 0, pitchBend: 0, unisonVoices: 5, unisonDetune: 24, unisonWidth: 80, attack: 8, decay: 260, sustain: 78, release: 220, cutoff: 11000, resonance: 14, filterMode: "lowpass" as FilterMode, filterAttack: 4, filterDecay: 300, filterSustain: 65, filterRelease: 200, filterAmount: 8, oscillatorEnabled: true, pan: 0, distortion: 0, glideTime: 0, legatoOnly: true, delayTime: 320, delayFeedback: 28, delayMix: 0, reverbMix: 0, lfoRate: 2, lfoDepth: 0 },
      "ukg-sub": { waveform: "sine" as WaveformType, level: 35, oscillatorBEnabled: true, waveformB: "square" as WaveformType, levelB: 24, tuneB: 12, fineTuneB: 0, subEnabled: true, subLevel: 62, noiseEnabled: false, noiseLevel: 8, tune: 0, fineTune: 0, pitchBend: 0, unisonVoices: 1, unisonDetune: 10, unisonWidth: 45, attack: 4, decay: 190, sustain: 64, release: 140, cutoff: 4800, resonance: 12, filterMode: "lowpass" as FilterMode, filterAttack: 3, filterDecay: 240, filterSustain: 35, filterRelease: 160, filterAmount: 12, oscillatorEnabled: true, pan: 0, distortion: 0, glideTime: 0, legatoOnly: true, delayTime: 320, delayFeedback: 28, delayMix: 0, reverbMix: 0, lfoRate: 2, lfoDepth: 0 },
    };
    const patch = patches[id as keyof typeof patches] ?? patches.init;
    const nextSettings = { ...settingsRef.current, ...patch, enabled: patch.oscillatorEnabled, hardSyncEnabled: false, hardSyncRatio: 2, phaseMode: "reset" as const, unisonPhaseSpread: 180 };
    applyPatchSettings(nextSettings, id in patches ? id : "init");
  };

  useEffect(() => {
    setCanUndoPreset(Boolean(window.localStorage.getItem("daxler-synth-preset-undo-v1")));
  }, []);

  useEffect(() => {
    const syncFoldouts = () => {
      document.querySelectorAll<HTMLDetailsElement>(".mobile-foldout").forEach((item) => {
        item.open = window.matchMedia("(min-width: 621px)").matches;
      });
    };
    syncFoldouts();
    window.addEventListener("resize", syncFoldouts);
    return () => window.removeEventListener("resize", syncFoldouts);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("daxler-synth-user-patches-v1") || "{}") as Record<string, unknown>;
      setSavedPatchNames(Object.keys(saved).sort((a, b) => a.localeCompare(b)));
    } catch {
      window.localStorage.removeItem("daxler-synth-user-patches-v1");
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("daxler-synth-current-patch-v1");
      if (raw) {
        const saved = JSON.parse(raw) as Partial<typeof settingsRef.current>;
        const current = { ...settingsRef.current, ...saved };
        if (["sine", "saw", "square", "triangle"].includes(current.waveform)
          && ["sine", "saw", "square", "triangle"].includes(current.waveformB)
          && ["lowpass", "highpass", "bandpass"].includes(current.filterMode)) {
          settingsRef.current = current;
          setPreset("custom");
          setWaveform(current.waveform); setLevel(current.level); setTune(current.tune); setFineTune(current.fineTune);
          setPitchBend(current.pitchBend); setPan(current.pan ?? 0); setDistortion(current.distortion ?? 0);
          setGlideTime(current.glideTime ?? 0); setLegatoOnly(current.legatoOnly ?? true);
          setDelayTime(current.delayTime ?? 320); setDelayFeedback(current.delayFeedback ?? 28);
          setDelayMix(current.delayMix ?? 0); setReverbMix(current.reverbMix ?? 0);
          setLfoRate(current.lfoRate ?? 2); setLfoDepth(current.lfoDepth ?? 0); setUnisonVoices(current.unisonVoices); setUnisonDetune(current.unisonDetune);
          setUnisonWidth(current.unisonWidth); setPhaseMode(current.phaseMode ?? "reset"); setUnisonPhaseSpread(current.unisonPhaseSpread ?? 180); setOscillatorEnabled(current.enabled);
          setWaveformB(current.waveformB); setLevelB(current.levelB); setTuneB(current.tuneB); setFineTuneB(current.fineTuneB);
          setOscillatorBEnabled(current.oscillatorBEnabled); setSubEnabled(current.subEnabled); setSubLevel(current.subLevel);
          setNoiseEnabled(current.noiseEnabled); setNoiseLevel(current.noiseLevel);
          setAttack(current.attack); setDecay(current.decay); setSustain(current.sustain); setRelease(current.release);
          setPitchEnvAmount(current.pitchEnvAmount); setPitchEnvAttack(current.pitchEnvAttack); setPitchEnvDecay(current.pitchEnvDecay);
          setPitchEnvSustain(current.pitchEnvSustain); setPitchEnvRelease(current.pitchEnvRelease);
          setCutoff(current.cutoff); setResonance(current.resonance); setFilterMode(current.filterMode);
          setFilterAttack(current.filterAttack); setFilterDecay(current.filterDecay); setFilterSustain(current.filterSustain);
          setFilterRelease(current.filterRelease); setFilterAmount(current.filterAmount);
        }
      }
    } catch {
      window.localStorage.removeItem("daxler-synth-current-patch-v1");
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem("daxler-synth-current-patch-v1", JSON.stringify(settingsRef.current));
    } catch {
      setAudioError("Could not save the current patch in this browser.");
    }
  }, [waveform, level, pan, distortion, glideTime, legatoOnly, delayTime, delayFeedback, delayMix, reverbMix, lfoRate, lfoDepth, phaseMode, unisonPhaseSpread, oscillatorBEnabled, waveformB, levelB, tuneB, fineTuneB, subEnabled, subLevel, noiseEnabled, noiseLevel, tune, fineTune, pitchBend, unisonVoices, unisonDetune, unisonWidth, attack, decay, sustain, release, cutoff, resonance, filterMode, filterAttack, filterDecay, filterSustain, filterRelease, filterAmount, pitchEnvAmount, pitchEnvAttack, pitchEnvDecay, pitchEnvSustain, pitchEnvRelease, oscillatorEnabled, hardSyncEnabled, hardSyncRatio]);

  return (
    <main className="app-shell">
      <header className="topbar synth-topbar">
        <a className="brand" href="/" aria-label="DAXLER SYNTH home">
          <span className="brand-mark">D</span>
          <span>DAXLER <b>SYNTH</b></span>
        </a>
        <div className="header-right">
          <span className="build-label">DEV BUILD · 0.1.0</span>
          <div className="audio-header-controls">
            <span className={`engine-pill ${audioStatus}`}><i /> {audioStatus === "ready" ? "ENGINE READY" : audioStatus === "starting" ? "STARTING AUDIO" : audioStatus === "error" ? "AUDIO ERROR" : "AUDIO OFFLINE"}</span>
            <button className="audio-power-button" type="button" onClick={handleAudioPower} disabled={audioStatus === "starting"}>{audioStatus === "ready" ? "POWER OFF" : audioStatus === "starting" ? "STARTING..." : "POWER ON"}</button>
          </div>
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
            <Select label="PRESET" value={preset} options={presetOptions} onChange={applyPreset} />
            <button className="audio-power-button" type="button" onClick={handleUndoPreset} disabled={!canUndoPreset}>UNDO PRESET</button>
            <button className="audio-power-button" type="button" onClick={handleSavePatch}>SAVE PATCH</button>
            <Select label="SAVED PATCHES" value="" options={[{ label: "Load saved patch…", value: "" }, ...savedPatchNames.map((name) => ({ label: name, value: name }))]} onChange={handleLoadSavedPatch} />
            <button className="audio-power-button" type="button" onClick={handleExportPatch}>EXPORT PATCH</button>
            <button className="audio-power-button" type="button" onClick={() => patchFileInputRef.current?.click()}>IMPORT PATCH</button>
            <input ref={patchFileInputRef} type="file" accept="application/json,.json" hidden onChange={handleImportPatch} />
            <span className="save-state">{audioStatus === "ready" ? "WEB AUDIO ACTIVE" : "PATCH AUTO-SAVED"}</span>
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
            <section className="master-output-panel" aria-label="Master output controls">
              <div className="master-output-title"><span className="panel-index">MASTER / OUT</span><strong>OUTPUT STAGE</strong></div>
              <div className="master-output-controls">
                <Slider label="MASTER LEVEL" value={masterVolume} min={0} max={100} unit="%" onChange={handleMasterVolume} />
                <Toggle label="Mute" checked={muted} onChange={handleMute} />
                <button className="test-tone-button" type="button" onClick={handleTestTone} disabled={audioStatus !== "ready"}>PATCH TEST · A4</button>
              </div>
            </section>
            {audioError && <p className="audio-error" role="alert">{audioError}</p>}
            <details className="mobile-foldout" open>
              <summary><span>PERFORMANCE</span><small>Pitch · Glide · Pan</small></summary>
            <section className="pitch-control-panel" aria-label="Pitch bend controls">
              <div className="pitch-control-heading">
                <div><span className="panel-index">PERFORMANCE / PITCH</span><strong>PITCH BEND</strong></div>
                <button className="pitch-reset-button" type="button" onClick={() => syncPitchBend(0)}>CENTRE</button>
              </div>
              <Slider label="GLOBAL PITCH BEND" value={pitchBend} min={-2} max={2} step={0.01} unit=" st" onChange={syncPitchBend} disabled={audioStatus !== "ready"} />
            <Slider label="VOICE PAN" value={pan} min={-1} max={1} step={0.01} onChange={syncPan} />
            <Slider label="GLIDE TIME" value={glideTime} min={0} max={2000} step={10} unit=" ms" onChange={(value) => syncGlideSettings({ time: value })} />
            <Toggle label="LEGATO ONLY" checked={legatoOnly} onChange={(value) => syncGlideSettings({ legatoOnly: value })} />
              <p className="panel-note">A ±2-semitone bend affects Oscillator A, B and Sub in real time. Fine tuning is measured in cents.</p>
            </details>

            </section>

            <details className="mobile-foldout" open>
              <summary><span>UNISON & WIDTH</span><small>Voice count · Stereo · Phase</small></summary>
            <section className="unison-panel" aria-label="Unison and detune controls">
              <div className="unison-heading"><div><span className="panel-index">OSCILLATOR A / WIDTH</span><h2>UNISON &amp; DETUNE</h2></div><span className="module-status">LIVE · NEW NOTES FOR VOICE COUNT</span></div>
              <div className="unison-controls">
                <Slider label="UNISON VOICES" value={unisonVoices} min={1} max={7} step={2} unit=" voices" onChange={(value) => { setUnisonVoices(value); syncUnisonSettings({ unisonVoices: value }); }} />
                <Knob label="DETUNE" value={unisonDetune} min={0} max={50} unit=" ct" size={68} onChange={(value) => { setUnisonDetune(value); syncUnisonSettings({ unisonDetune: value }); }} />
                <Knob label="STEREO WIDTH" value={unisonWidth} min={0} max={100} unit="%" size={68} onChange={(value) => { setUnisonWidth(value); syncUnisonSettings({ unisonWidth: value }); }} />
                <Slider label="UNISON PHASE SPREAD" value={unisonPhaseSpread} min={0} max={360} step={1} unit="°" onChange={(value) => { setUnisonPhaseSpread(value); syncUnisonSettings({ unisonPhaseSpread: value }); }} />
                <Select label="OSCILLATOR PHASE" value={phaseMode} options={phaseModeOptions} onChange={(value) => syncPhaseSettings({ mode: value as "reset" | "random" })} />
              </div>
              <p className="panel-note">Up to 7 detuned A oscillators per note, spread across the stereo field. Phase mode controls each note’s starting phase; unison phase spread offsets the added layers. Phase changes apply to new notes. Gain is compensated by 1/√N.</p>
            </details>

            </section>

            <div className="panel-heading workspace-panel-heading">
              <div><span className="panel-index">A / 01</span><h2>OSCILLATOR A</h2></div>
              <Toggle label="Enabled" checked={oscillatorEnabled} onChange={(enabled) => { setOscillatorEnabled(enabled); syncOscillatorSettings({ enabled }); }} />
            </div>
            <div className="workspace-grid">
              <section className="instrument-panel oscillator-panel">
                <WaveformDisplay type={waveform} />
                <div className="selector-row">
                  <Select label="WAVEFORM" value={waveform} options={waveformOptions}
                    onChange={(value) => { const next = value as WaveformType; setWaveform(next); syncOscillatorSettings({ waveform: next }); }} />
                  <div className="knob-row">
                    <Knob label="LEVEL" value={level} min={0} max={100} unit="%" onChange={(value) => { setLevel(value); syncOscillatorSettings({ level: value }); }} />
                    <Knob label="COARSE" value={tune} min={-24} max={24} unit=" st" onChange={(value) => { setTune(value); syncOscillatorSettings({ tune: value }); }} />
                    <Knob label="FINE" value={fineTune} min={-100} max={100} unit=" ct" onChange={(value) => { setFineTune(value); syncOscillatorSettings({ fineTune: value }); }} />
                  </div>
                </div>
              </section>
              <details className="mobile-foldout source-foldout" open>
                <summary><span>OSCILLATOR B · SUB · NOISE</span><small>Additional sound sources</small></summary>
              <section className="instrument-panel oscillator-b-panel">
                <div className="panel-heading">
                  <div><span className="panel-index">C / 03</span><h2>OSCILLATOR B</h2></div>
                  <Toggle label="Enabled" checked={oscillatorBEnabled} onChange={(enabled) => { setOscillatorBEnabled(enabled); syncOscillatorBSettings({ oscillatorBEnabled: enabled }); }} />
                </div>
                <p className="panel-note">{hardSyncEnabled ? "Hard sync: B waveform resets every A cycle. B follows A pitch; the ratio controls its sync harmonics." : "A second independent source mixed into the same voice envelope and filter."}</p>
                <Toggle label="HARD SYNC" checked={hardSyncEnabled} onChange={(enabled) => { setHardSyncEnabled(enabled); const current = { ...settingsRef.current, hardSyncEnabled: enabled }; settingsRef.current = current; setPreset("custom"); engineRef.current?.setHardSyncSettings({ enabled, ratio: current.hardSyncRatio ?? 2 }); }} />
                {hardSyncEnabled && <Slider label="SYNC RATIO" value={hardSyncRatio} min={1.01} max={8} step={0.01} unit="×" onChange={(value) => { setHardSyncRatio(value); const current = { ...settingsRef.current, hardSyncRatio: value }; settingsRef.current = current; setPreset("custom"); engineRef.current?.setHardSyncSettings({ enabled: true, ratio: value }); }} />}
                <Select label="WAVEFORM B" value={waveformB} options={waveformOptions} onChange={(value) => { const next = value as WaveformType; setWaveformB(next); syncOscillatorBSettings({ waveformB: next }); }} />
                <div className="filter-controls">
                  <Knob label="LEVEL B" value={levelB} min={0} max={100} unit="%" size={68} onChange={(value) => { setLevelB(value); syncOscillatorBSettings({ levelB: value }); }} />
                  <Knob label="COARSE B" value={tuneB} min={-24} max={24} unit=" st" size={68} onChange={(value) => { setTuneB(value); syncOscillatorBSettings({ tuneB: value }); }} />
                  <Knob label="FINE B" value={fineTuneB} min={-100} max={100} unit=" ct" size={68} onChange={(value) => { setFineTuneB(value); syncOscillatorBSettings({ fineTuneB: value }); }} />
                </div>
                <span className="module-status">{oscillatorBEnabled ? "LIVE · MIXED INTO VOICE" : "DISABLED · ZERO LEVEL"}</span>
              </section>
              <section className="instrument-panel sub-oscillator-panel">
                <div className="panel-heading">
                  <div><span className="panel-index">D / 04</span><h2>SUB OSCILLATOR</h2></div>
                  <Toggle label="Enabled" checked={subEnabled} onChange={(enabled) => { setSubEnabled(enabled); syncSubSettings({ subEnabled: enabled }); }} />
                </div>
                <p className="panel-note">A dedicated sine source one octave below Oscillator A, mixed before the shared amp envelope and filter.</p>
                <div className="sub-controls">
                  <Knob label="SUB LEVEL" value={subLevel} min={0} max={100} unit="%" size={76} onChange={(value) => { setSubLevel(value); syncSubSettings({ subLevel: value }); }} />
                  <div className="sub-octave-readout"><strong>−12 ST</strong><span>FIXED OCTAVE</span></div>
                </div>
                <span className="module-status">{subEnabled ? "LIVE · LOW-END SOURCE" : "DISABLED · ZERO LEVEL"}</span>
              </section>
              <section className="instrument-panel noise-panel">
                <div className="panel-heading">
                  <div><span className="panel-index">E / 05</span><h2>NOISE SOURCE</h2></div>
                  <Toggle label="Enabled" checked={noiseEnabled} onChange={(enabled) => { setNoiseEnabled(enabled); syncNoiseSettings({ noiseEnabled: enabled }); }} />
                </div>
                <p className="panel-note">Looped white noise for attack, grit and percussion-like texture. It follows each note's amp envelope and filter.</p>
                <div className="noise-controls">
                  <Knob label="NOISE LEVEL" value={noiseLevel} min={0} max={100} unit="%" size={76} onChange={(value) => { setNoiseLevel(value); syncNoiseSettings({ noiseLevel: value }); }} />
                  <div className="noise-readout"><strong>WHITE</strong><span>MONO · LOOPED</span></div>
                </div>
                <span className="module-status">{noiseEnabled ? "LIVE · TEXTURE SOURCE" : "DISABLED · ZERO LEVEL"}</span>
              </section>
              </details>
              <section className="instrument-panel filter-panel">
                <div className="panel-heading">
                  <div><span className="panel-index">B / 02</span><h2>FILTER</h2></div>
                  <span className="module-status">LIVE · PER VOICE</span>
                </div>
                <Select label="FILTER MODE" value={filterMode} options={filterModeOptions} onChange={(value) => { const next = value as FilterMode; setFilterMode(next); syncFilterSettings({ mode: next }); }} />
                <div className="filter-controls">
                  <Knob label="CUTOFF" value={cutoff} min={20} max={20000} step={10} unit=" Hz" size={68} onChange={(value) => { setCutoff(value); syncFilterSettings({ cutoff: value }); }} />
                  <Knob label="RESONANCE" value={resonance} min={0} max={100} unit="%" size={68} onChange={(value) => { setResonance(value); syncFilterSettings({ resonance: value }); }} />
                </div>
                <Slider label="CUTOFF RANGE" value={cutoff} min={20} max={20000} step={10} unit=" Hz" onChange={(value) => { setCutoff(value); syncFilterSettings({ cutoff: value }); }} />
                <p className="panel-note">Cutoff and resonance are smoothed on every active voice. Resonance controls filter Q.</p>
              </section>

            </div>
            <details className="mobile-foldout envelope-foldout" open>
              <summary><span>ENVELOPES</span><small>Amp · Pitch · Filter ADSR</small></summary>
            <section className="envelope-panel" aria-label="Amplitude envelope">
              <div className="envelope-heading"><div><span className="panel-index">VOICE / ENV</span><h2>AMP ENVELOPE · ADSR</h2></div><span className="module-status">LIVE · NEXT NOTE</span></div>
              <div className="envelope-controls">
                <Knob label="ATTACK" value={attack} min={0} max={2000} step={5} unit=" ms" size={62} onChange={(value) => { setAttack(value); syncEnvelopeSettings({ attack: value }); }} />
                <Knob label="DECAY" value={decay} min={0} max={3000} step={5} unit=" ms" size={62} onChange={(value) => { setDecay(value); syncEnvelopeSettings({ decay: value }); }} />
                <Knob label="SUSTAIN" value={sustain} min={0} max={100} unit="%" size={62} onChange={(value) => { setSustain(value); syncEnvelopeSettings({ sustain: value }); }} />
                <Knob label="RELEASE" value={release} min={5} max={4000} step={5} unit=" ms" size={62} onChange={(value) => { setRelease(value); syncEnvelopeSettings({ release: value }); }} />
              </div>
              <p className="panel-note">ADSR shapes each note independently. Changes apply to notes triggered after the adjustment.</p>
            </section>
            <section className="envelope-panel pitch-envelope-panel" aria-label="Pitch envelope">
              <div className="envelope-heading"><div><span className="panel-index">PITCH / ENV</span><h2>PITCH ENVELOPE · ADSR</h2></div><span className="module-status">{pitchEnvAmount === 0 ? "BYPASSED · ZERO AMOUNT" : "ACTIVE · NEXT NOTE"}</span></div>
              <div className="filter-envelope-amount">
                <Slider label="PITCH AMOUNT" value={pitchEnvAmount} min={-24} max={24} step={0.5} unit=" st" onChange={(value) => syncPitchEnvelopeSettings({ pitchEnvAmount: value })} />
                <span className="panel-note">Positive values start sharp and fall; negative values start flat and rise. All oscillators follow the same pitch contour.</span>
              </div>
              <div className="envelope-controls pitch-envelope-controls">
                <Knob label="ATTACK" value={pitchEnvAttack} min={0} max={1000} step={5} unit=" ms" size={62} onChange={(value) => syncPitchEnvelopeSettings({ pitchEnvAttack: value })} />
                <Knob label="DECAY" value={pitchEnvDecay} min={0} max={2000} step={5} unit=" ms" size={62} onChange={(value) => syncPitchEnvelopeSettings({ pitchEnvDecay: value })} />
                <Knob label="SUSTAIN" value={pitchEnvSustain} min={0} max={100} unit="%" size={62} onChange={(value) => syncPitchEnvelopeSettings({ pitchEnvSustain: value })} />
                <Knob label="RELEASE" value={pitchEnvRelease} min={5} max={2000} step={5} unit=" ms" size={62} onChange={(value) => syncPitchEnvelopeSettings({ pitchEnvRelease: value })} />
              </div>
              <p className="panel-note">Pitch modulation is measured in semitones and applied per voice. Changes affect newly triggered notes; note-off returns the pitch modulation to zero.</p>
            </section>
            <section className="envelope-panel filter-envelope-panel" aria-label="Filter envelope">
              <div className="envelope-heading"><div><span className="panel-index">FILTER / ENV</span><h2>FILTER ENVELOPE · ADSR</h2></div><span className="module-status">LIVE · NEXT NOTE</span></div>
              <div className="filter-envelope-amount">
                <Slider label="ENVELOPE AMOUNT" value={filterAmount} min={-48} max={48} step={1} unit=" st" onChange={(value) => { setFilterAmount(value); syncFilterSettings({ filterAmount: value }); }} />
                <span className="panel-note">Negative values close the filter; positive values open it.</span>
              </div>
              <div className="envelope-controls">
                <Knob label="ATTACK" value={filterAttack} min={0} max={2000} step={5} unit=" ms" size={62} onChange={(value) => { setFilterAttack(value); syncFilterSettings({ filterAttack: value }); }} />
                <Knob label="DECAY" value={filterDecay} min={0} max={3000} step={5} unit=" ms" size={62} onChange={(value) => { setFilterDecay(value); syncFilterSettings({ filterDecay: value }); }} />
                <Knob label="SUSTAIN" value={filterSustain} min={0} max={100} unit="%" size={62} onChange={(value) => { setFilterSustain(value); syncFilterSettings({ filterSustain: value }); }} />
                <Knob label="RELEASE" value={filterRelease} min={5} max={4000} step={5} unit=" ms" size={62} onChange={(value) => { setFilterRelease(value); syncFilterSettings({ filterRelease: value }); }} />
              </div>
              <p className="panel-note">Each note gets its own filter movement. Amount is measured in semitones relative to the cutoff.</p>
            </section>
            </details>
            <section className="keyboard-panel" aria-label="Playable keyboard">
              <div className="keyboard-heading"><div><span className="panel-index">INPUT / 01</span><strong>PLAYABLE KEYBOARD · 5 OCTAVES</strong></div><span>COMPUTER KEYS · A W S E D F T G Y H U J K</span></div>
              <div className="keyboard-toolbar"><div className="octave-controls">
                <button type="button" onClick={handleMidiToggle} disabled={audioStatus !== "ready"}>{midiEnabled ? "DISCONNECT MIDI" : "ENABLE MIDI"}</button>
                <span>{midiMessage}</span>
              </div><div className="octave-controls"><button type="button" onClick={() => changeOctave(-1)} disabled={octaveShift <= -2}>− OCTAVE</button><span>OCTAVE SHIFT {octaveShift > 0 ? `+${octaveShift}` : octaveShift}</span><button type="button" onClick={() => changeOctave(1)} disabled={octaveShift >= 2}>+ OCTAVE</button></div><span className="active-voice-count">{pressedMidiNotes.length} ACTIVE {pressedMidiNotes.length === 1 ? "NOTE" : "NOTES"}</span></div>
              <div className="piano-scroll"><div className="piano-keys">{pianoOffsets.map((offset) => {
                const midi = 36 + octaveShift * 12 + offset;
                const black = [1, 3, 6, 8, 10].includes(offset % 12);
                const name = makeNoteName(midi);
                const active = pressedMidiNotes.includes(midi);
                return <button key={midi} type="button" className={`piano-key ${black ? "black" : "white"} ${active ? "pressed" : ""}`} aria-label={`Play ${name}`} aria-pressed={active} disabled={!((oscillatorEnabled && level > 0) || (oscillatorBEnabled && levelB > 0) || (subEnabled && subLevel > 0) || (noiseEnabled && noiseLevel > 0))} onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); void handlePianoPointerDown(event.pointerId, midi, event.pointerType === "mouse" ? 0.85 : Math.max(0.15, event.pressure)); }} onPointerUp={(event) => handlePianoPointerUp(event.pointerId, midi)} onPointerCancel={(event) => handlePianoPointerUp(event.pointerId, midi)} onLostPointerCapture={(event) => handlePianoPointerUp(event.pointerId, midi)}>{name}</button>;
              })}</div></div>
              <p className="keyboard-hint">{audioStatus === "ready" ? "Hold a key to sustain a note. Release, cancel or move focus away to stop it. Scroll horizontally to reach all five octaves." : "Tap any key to start audio and play. Hold to sustain; release to stop."}</p>
            </section>
          </div>
        )}

        {activeTab === "mod" && (
          <div className="workspace-content tab-placeholder">
            <p className="eyebrow">MODULATION MATRIX</p>
            <h2>Give movement to your sound.</h2>
            <p>A sine LFO now modulates filter detune. Additional shapes, destinations and a user-assignable modulation matrix are still planned.</p>
            <div className="placeholder-grid">
              <article className="fx-module"><span className="panel-index">MOD 01 · FILTER DETUNE</span><strong>LFO 1 · SINE</strong><Slider label="RATE" value={lfoRate} min={0.05} max={20} step={0.05} unit=" Hz" onChange={(value) => syncLfoSettings({ rate: value })} /><Slider label="DEPTH" value={lfoDepth} min={0} max={100} unit="%" onChange={(value) => syncLfoSettings({ depth: value })} /><span className="module-status">{lfoDepth > 0 ? "ACTIVE · FILTER MODULATION" : "READY · ZERO DEPTH"}</span></article>
              <article><span className="panel-index">MOD 02</span><strong>AMP ENVELOPE</strong><small>ATTACK · DECAY · SUSTAIN · RELEASE</small><span className="module-status">PLANNED</span></article>
              <article><span className="panel-index">MOD 03</span><strong>ROUTING</strong><small>SOURCE → DESTINATION</small><span className="module-status">PLANNED</span></article>
            </div>
          </div>
        )}

        {activeTab === "fx" && (
          <div className="workspace-content tab-placeholder">
            <p className="eyebrow">AUDIO PROCESSING</p>
            <h2>Build the weight. Add the space.</h2>
            <p>Master-bus saturation, delay and convolution reverb are active. Keep the master level conservative when stacking drive and feedback.</p>
            <div className="placeholder-grid">
              <article className="fx-module"><span className="panel-index">FX 01 · MASTER BUS</span><strong>DISTORTION / SOFT CLIP</strong><small>DRIVE · OVERSAMPLED 4×</small><Slider label="DRIVE" value={distortion} min={0} max={100} unit="%" onChange={syncDistortion} /><span className="module-status">{distortion > 0 ? "ACTIVE · MASTER SATURATION" : "BYPASSED"}</span></article>
              <article className="fx-module"><span className="panel-index">FX 02 · STEREO ECHO</span><strong>DELAY</strong><Slider label="TIME" value={delayTime} min={10} max={1500} step={10} unit=" ms" onChange={(value) => syncDelaySettings({ time: value })} /><Slider label="FEEDBACK" value={delayFeedback} min={0} max={85} unit="%" onChange={(value) => syncDelaySettings({ feedback: value })} /><Slider label="MIX" value={delayMix} min={0} max={100} unit="%" onChange={(value) => syncDelaySettings({ mix: value })} /><span className="module-status">{delayMix > 0 ? "ACTIVE · DELAY" : "BYPASSED"}</span></article>
              <article className="fx-module"><span className="panel-index">FX 03 · CONVOLUTION</span><strong>REVERB</strong><small>GENERATED 1.8 S ROOM IMPULSE</small><Slider label="WET MIX" value={reverbMix} min={0} max={100} unit="%" onChange={syncReverbMix} /><span className="module-status">{reverbMix > 0 ? "ACTIVE · REVERB" : "BYPASSED"}</span></article>
            </div>
          </div>
        )}
      </section>

      <footer className="footer">
        <span>DAXLER SYNTH</span>
        <span>STAGE 2 · PLAYABLE OSCILLATOR</span>
      </footer>
    </main>
  );
}
