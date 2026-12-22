// Renders sound samples off the main thread so battles never stutter while the bank fills up.
import {bakeSamples} from './snd_dsp.js';
onmessage = e => { const {key, sr, variant} = e.data; try { const r = bakeSamples(key, sr, variant); postMessage({key, variant, ...r}, [r.data.buffer]); } catch (err) { postMessage({key, variant, error: String(err)}); } };
